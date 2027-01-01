import { supabase } from '../lib/supabase';

// Environment variables
const WEBHOOK_LAUNCH_URL = import.meta.env.VITE_N8N_CAMPAIGN_LAUNCH_WEBHOOK;
const WEBHOOK_TEST_EMAIL_URL = import.meta.env.VITE_N8N_SEND_TEST_EMAIL_WEBHOOK;

interface ExecutionScheduleEntry {
    campaign_id: string;
    channel: string;
    asset_type: string;
    asset_id: string;
    scheduled_day: number;
    scheduled_date: string;
    status: string;
    recipients_total: number;
}

/**
 * Generates the 28-day execution schedule for a campaign.
 * Fetches all assets and creates schedule entries in Supabase.
 */
export const generateExecutionSchedule = async (campaignId: string) => {
    // DEMO MODE BYPASS
    if (campaignId === 'demo-campaign-001') {
        console.log('[Demo Mode] Skipping execution schedule generation');
        return { success: true, entryCount: 25 }; // Mock success
    }

    // 1. Fetch campaign details
    const { data: campaign, error: campaignError } = await supabase
        .from('campaigns')
        .select('*')
        .eq('id', campaignId)
        .single();

    if (campaignError) throw new Error(`Failed to fetch campaign: ${campaignError.message}`);

    const startDate = new Date();
    const recommendedChannels: string[] = campaign.recommended_channels || [];

    // Get recipient count
    let recipientCount = 0;
    const { count } = await supabase
        .from('customer_data')
        .select('*', { count: 'exact', head: true })
        .eq('campaign_id', campaignId);

    recipientCount = count || 0;

    // 2. Fetch all assets
    const { data: emails } = await supabase.from('email_templates').select('*').eq('campaign_id', campaignId);
    const { data: whatsapp } = await supabase.from('whatsapp_messages').select('*').eq('campaign_id', campaignId);
    const { data: socialPosts } = await supabase.from('social_posts').select('*').eq('campaign_id', campaignId);

    const scheduleEntries: ExecutionScheduleEntry[] = [];

    const getDateForDay = (dayNum: number) => {
        const date = new Date(startDate);
        date.setDate(date.getDate() + (dayNum - 1));
        return date.toISOString().split('T')[0];
    };

    // 3. Build Schedule Entries

    // EMAILS
    if (emails) {
        emails.forEach(email => {
            scheduleEntries.push({
                campaign_id: campaignId,
                channel: 'email',
                asset_type: 'email_template',
                asset_id: email.id,
                scheduled_day: email.scheduled_day,
                scheduled_date: getDateForDay(email.scheduled_day),
                status: 'scheduled',
                recipients_total: recipientCount
            });
        });
    }

    // WHATSAPP
    if (recommendedChannels.includes('whatsapp') && whatsapp) {
        whatsapp.forEach(msg => {
            scheduleEntries.push({
                campaign_id: campaignId,
                channel: 'whatsapp',
                asset_type: 'whatsapp_message',
                asset_id: msg.id,
                scheduled_day: msg.scheduled_day,
                scheduled_date: getDateForDay(msg.scheduled_day),
                status: 'scheduled',
                recipients_total: recipientCount
            });
        });
    }

    // INSTAGRAM
    if (recommendedChannels.includes('instagram') && socialPosts) {
        socialPosts.forEach(post => {
            scheduleEntries.push({
                campaign_id: campaignId,
                channel: 'instagram',
                asset_type: 'social_post',
                asset_id: post.id,
                scheduled_day: post.scheduled_day,
                scheduled_date: getDateForDay(post.scheduled_day),
                status: 'scheduled',
                recipients_total: 0
            });
        });
    }

    // 4. Insert into Supabase. Clear any previous schedule first so a retried
    // launch can't duplicate entries.
    const { error: clearError } = await supabase
        .from('execution_schedule')
        .delete()
        .eq('campaign_id', campaignId);
    if (clearError) throw new Error(`Failed to reset schedule: ${clearError.message}`);

    if (scheduleEntries.length > 0) {
        const { error: insertError } = await supabase
            .from('execution_schedule')
            .insert(scheduleEntries);

        if (insertError) throw new Error(`Failed to save schedule: ${insertError.message}`);
    }

    // 5. Update Campaign Status
    const campaignEndDate = new Date(startDate);
    campaignEndDate.setDate(campaignEndDate.getDate() + 27);

    const { error: updateError } = await supabase
        .from('campaigns')
        .update({
            status: 'executing',
            launched_at: new Date().toISOString(),
            campaign_start_date: startDate.toISOString().split('T')[0],
            campaign_end_date: campaignEndDate.toISOString().split('T')[0]
        })
        .eq('id', campaignId);

    if (updateError) throw new Error(`Failed to update campaign status: ${updateError.message}`);

    return { success: true, entryCount: scheduleEntries.length };
};

export interface WebhookResult {
    success: boolean;
    /** True when no delivery webhook is configured on this install. */
    notConfigured?: boolean;
    /** True when the result came from the demo-mode simulation, not a real send. */
    simulated?: boolean;
    error?: string;
}

/** True when a delivery integration (n8n) is configured for the given action. */
export const isDeliveryConfigured = (action: 'campaign_launched' | 'send_test'): boolean => {
    const url = action === 'campaign_launched' ? WEBHOOK_LAUNCH_URL : WEBHOOK_TEST_EMAIL_URL;
    return Boolean(url && url !== 'placeholder');
};

/**
 * Triggers a delivery webhook. Honest by design: if no webhook is configured
 * (or the call fails), the caller gets success:false — nothing is simulated
 * for real campaigns. Demo campaigns keep the simulated launch experience.
 */
export const triggerWebhook = async (action: 'campaign_launched' | 'send_test', payload: Record<string, unknown>): Promise<WebhookResult> => {
    let url = '';

    if (action === 'campaign_launched') url = WEBHOOK_LAUNCH_URL;
    if (action === 'send_test') url = WEBHOOK_TEST_EMAIL_URL;

    const campaignId = String(payload.campaign_id ?? '');
    const isDemoCampaign = campaignId.startsWith('demo-');

    // Checked before the URL: demo mode must never reach a real webhook, even on
    // an install that has one configured.
    if (isDemoCampaign) {
        await new Promise(resolve => setTimeout(resolve, 500));
        if (action === 'campaign_launched') {
            simulateDay1Execution(campaignId);
        }
        return { success: true, simulated: true };
    }

    if (!url || url === 'placeholder' || url === '') {
        console.warn(`[executionService] No webhook configured for ${action} — nothing will be sent.`);
        return {
            success: false,
            notConfigured: true,
            error: 'No delivery integration is connected on this install.'
        };
    }

    try {
        const response = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify(payload)
        });

        if (!response.ok) {
            throw new Error(`Webhook failed: HTTP ${response.status} ${response.statusText}`);
        }

        await response.json().catch(() => null); // body is optional
        return { success: true };
    } catch (error) {
        console.error('Webhook trigger error:', error);
        return {
            success: false,
            error: error instanceof Error ? error.message : String(error)
        };
    }
};

/**
 * Demo-only launch simulation. Real campaigns never reach this — triggerWebhook
 * only calls it for demo campaign ids, and it never writes to the database.
 * (The old version wrote fake 'sent' statuses to real campaigns; that path is gone.)
 */
const simulateDay1Execution = async (campaignId: string) => {
    if (!campaignId.startsWith('demo-')) return;
    console.log(`[Demo Simulation] Starting Day 1 execution for ${campaignId}`);
    await new Promise(resolve => setTimeout(resolve, 2000));
    console.log(`[Demo Simulation] Day 1 completed (mock).`);
};

/** Throws if either write fails, so the UI never reports a pause that didn't happen. */
const setCampaignRunState = async (
    campaignId: string,
    campaignStatus: 'paused' | 'executing',
    from: 'scheduled' | 'paused',
    to: 'scheduled' | 'paused'
) => {
    if (campaignId.startsWith('demo-')) return { success: true };

    const { error: campaignError } = await supabase.from('campaigns').update({ status: campaignStatus }).eq('id', campaignId);
    if (campaignError) throw new Error(campaignError.message);

    const { error: scheduleError } = await supabase.from('execution_schedule')
        .update({ status: to })
        .eq('campaign_id', campaignId)
        .eq('status', from);
    if (scheduleError) throw new Error(scheduleError.message);

    return { success: true };
};

export const pauseCampaign = (campaignId: string) => setCampaignRunState(campaignId, 'paused', 'scheduled', 'paused');

export const resumeCampaign = (campaignId: string) => setCampaignRunState(campaignId, 'executing', 'paused', 'scheduled');
