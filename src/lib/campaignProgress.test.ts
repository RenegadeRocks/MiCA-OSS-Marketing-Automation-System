import { describe, expect, it } from 'vitest';
import { campaignLength, campaignProgress } from './campaignProgress';

describe('campaignLength', () => {
    it('uses the plan length, not a fixed 28 days', () => {
        expect(campaignLength(43, [1, 5, 40])).toBe(43);
        expect(campaignLength(7, [1, 3])).toBe(7);
    });
    it('covers items scheduled after the plan ends, and older plans with no length', () => {
        expect(campaignLength(10, [1, 12])).toBe(12);
        expect(campaignLength(undefined, [1, 20])).toBe(20);
        expect(campaignLength(undefined, [])).toBe(28);
    });
});

describe('campaignProgress', () => {
    const at = (day: number, hour = 12) => new Date(2027, 0, day, hour);

    it('starts on day 1 at any hour of the start date', () => {
        for (const hour of [0, 23]) {
            expect(campaignProgress('2027-01-01', 43, at(1, hour))).toMatchObject({ currentDay: 1, daysLeft: 42, ended: false });
        }
    });
    it('moves to day 2 at local midnight', () => {
        expect(campaignProgress('2027-01-01', 43, at(2, 0)).currentDay).toBe(2);
    });
    it('ends on the last campaign day', () => {
        const last = campaignProgress('2027-01-01', 7, at(7));
        expect(last).toMatchObject({ currentDay: 7, daysLeft: 0, ended: false });
        expect(last.end).toEqual(new Date(2027, 0, 7));
        expect(campaignProgress('2027-01-01', 7, at(8))).toMatchObject({ currentDay: 7, daysLeft: 0, ended: true });
    });
    it('shows day 1 before the start date', () => {
        expect(campaignProgress('2027-01-10', 7, at(1)).currentDay).toBe(1);
    });
});
