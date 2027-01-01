import { callAIStructured } from './aiService';

/**
 * Builds the HeyGen "video agent" director's brief for a campaign.
 *
 * Shared by the generation pipeline (when a HeyGen key is present at campaign
 * creation) and the Dashboard's "Generate video" button (when the user adds a
 * key later and generates the video on demand).
 */

export interface VideoScriptInput {
    creator_name?: string;
    product_name: string;
    strategy_summary?: string;
    recommended_channels?: string[];
}

export async function generateVideoAgentPrompt(input: VideoScriptInput): Promise<string> {
    const creatorName = input.creator_name || 'Business Owner';

    const userPrompt = `CONTEXT:
CREATOR_NAME: ${creatorName}
PRODUCT: ${input.product_name}
STRATEGY SUMMARY: ${input.strategy_summary || 'Not provided'}
CHANNELS: ${(input.recommended_channels || []).join(', ')}

Please write the detailed Video Agent prompt.`;

    const systemPrompt = `You are an expert video director for AI marketing campaigns. Write a comprehensive prompt for the HeyGen Video Agent.

The prompt must follow this EXACT structure:

Create a [Duration]-second vertical (9:16) video with [Avatar Description]. Background: [Background Description].

TONE: [One sentence describing the emotional tone and delivery style — e.g. "Conversational friend explaining over chai, excited FOR the client"]

---

SCRIPT:

[SCENE 1 - Opening (0-12 seconds)]
Avatar speaks with [Emotion/Tone]:
"[Spoken words]"
[Visual: Text overlay or action description]

[SCENE 2 - The Problem (12-25 seconds)]
Avatar speaks:
"[Spoken words]"
[Visual: ...]

[SCENE 3 - The Strategy & Channels (25-50 seconds)]
Avatar gestures:
"[Spoken words]"
[Visual: Split screen or animation description]

[SCENE 4 - Results/Closing (50-65 seconds)]
Avatar speaks:
"[Spoken words]"
[Visual: Final frame description]

---

VISUAL NOTES FOR VIDEO AGENT:
- [Specific note about avatar behavior/gestures]
- [Text overlay timing and font style]
- [Transition style]
- [Background music direction]
- Color scheme: [Specific colors matching the product/brand]

Requirements:
1. Format: Vertical (9:16) aspect ratio for mobile viewing.
2. Avatar: Professional Indian male or female (based on brand tone), 30-38 years, smart casual attire. Confident and approachable.
3. Background: Modern home studio or office, plants, soft warm lighting.
4. Script Content & Tone:
   - Address the Creator: Start with "Namaste ${creatorName}!" or "Hello ${creatorName}!"
   - Acknowledge their specific product (${input.product_name}) and their audience's real challenge
   - Present the campaign as the solution MiCA has built FOR THEM
   - Walk through the specific channel strategy as concrete tools working for them
   - Include timecodes on all scene headings
   - End with a motivating, personal closing line
   - Style: Warm, encouraging — like a knowledgeable friend over chai
5. Duration: 60-75 seconds total.
6. Include ALL: scene timecodes, avatar direction, visual cues, and the full VISUAL NOTES section.

Return the entire formatted text block — including the opening 'Create a...' line, TONE line, all SCRIPT scenes with timecodes and visual directions, and the VISUAL NOTES section. This is NOT just spoken words — it is the full director's brief.`;

    const scriptJson = await callAIStructured<{ video_agent_prompt: string }>({
        systemPrompt,
        userPrompt,
        temperature: 0.7,
        maxTokens: 2000,
        schemaName: "save_video_agent_prompt",
        schemaDescription: "Save the full video agent director's brief.",
        schema: {
            type: "object",
            required: ["video_agent_prompt"],
            properties: {
                video_agent_prompt: { type: "string" }
            }
        }
    });

    return scriptJson.video_agent_prompt;
}
