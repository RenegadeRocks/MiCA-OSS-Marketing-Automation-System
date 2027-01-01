import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, expect, it } from 'vitest';
import { DEMO_CAMPAIGN } from '../../data/demoData';
import { CampaignTimeline } from './CampaignTimeline';

const schedule = DEMO_CAMPAIGN.execution_schedule as { status: string }[];
const original = schedule.map(item => item.status);

beforeEach(() => {
    localStorage.setItem('mica_demo_mode', 'true');
    // One failed, one sent, the rest on hold, so the demo simulation stays idle.
    schedule.forEach((item, i) => { item.status = i === 0 ? 'failed' : i === 1 ? 'completed' : 'paused'; });
});
afterEach(() => {
    localStorage.clear();
    schedule.forEach((item, i) => { item.status = original[i]; });
});

it('counts failed items separately from sent ones and uses the real campaign length', async () => {
    render(<CampaignTimeline campaignId="demo-x" startDate={new Date().toISOString()} durationDays={43} />);

    expect(await screen.findByText(`1 of ${schedule.length} sent`)).toBeInTheDocument();
    expect(screen.getByText('Failed (1)')).toBeInTheDocument();
    expect(screen.getByText('Not sent')).toBeInTheDocument();
    expect(screen.getByText('of 43')).toBeInTheDocument();
    expect(screen.getByText('42 days left')).toBeInTheDocument();
});
