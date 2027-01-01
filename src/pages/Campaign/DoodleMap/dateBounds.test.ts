import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { daysFromToday, getCampaignDuration, getDateBounds } from './dateBounds';

describe('launch date bounds', () => {
    const originalTZ = process.env.TZ;

    beforeEach(() => {
        vi.useFakeTimers();
    });

    afterEach(() => {
        vi.useRealTimers();
        process.env.TZ = originalTZ;
    });

    it('offers tomorrow as the earliest date in India just after midnight', () => {
        process.env.TZ = 'Asia/Kolkata';
        // 01:30 on 24 Dec in India is still 23 Dec in UTC.
        vi.setSystemTime(new Date('2026-12-23T20:00:00Z'));
        expect(getDateBounds()).toEqual({ today: '2026-12-25', maxDate: '2027-02-07' });
    });

    it('offers tomorrow as the earliest date in California late in the evening', () => {
        process.env.TZ = 'America/Los_Angeles';
        // 21:00 on 23 Dec in California is already 24 Dec in UTC.
        vi.setSystemTime(new Date('2026-12-24T05:00:00Z'));
        expect(getDateBounds().today).toBe('2026-12-24');
    });

    it('measures campaign length in local days, with a default when there is no date', () => {
        process.env.TZ = 'America/Los_Angeles';
        vi.setSystemTime(new Date('2026-12-23T20:00:00Z'));
        expect(getCampaignDuration('2026-12-30')).toBe(7);
        expect(getCampaignDuration('2027-12-30')).toBe(45);
        expect(getCampaignDuration('2026-12-01')).toBe(1);
        expect(getCampaignDuration(null)).toBe(28);
    });

    it('accepts exactly the range the picker offers', () => {
        for (const tz of ['Asia/Kolkata', 'America/Los_Angeles', 'UTC']) {
            process.env.TZ = tz;
            vi.setSystemTime(new Date('2026-12-23T20:00:00Z'));
            const { today, maxDate } = getDateBounds();
            expect(daysFromToday(today)).toBe(1);
            expect(daysFromToday(maxDate)).toBe(45);
        }
    });
});
