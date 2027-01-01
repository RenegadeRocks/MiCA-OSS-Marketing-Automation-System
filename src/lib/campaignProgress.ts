import { addDays, differenceInCalendarDays, parseISO } from 'date-fns';

const FALLBACK_DAYS = 28;

/** Campaigns run 1-45 days. Uses the plan's length, extended if anything is scheduled later. */
export function campaignLength(planDays: number | undefined, scheduledDays: number[]): number {
    const longest = Math.max(planDays ?? 0, ...scheduledDays);
    return longest > 0 ? longest : FALLBACK_DAYS;
}

/** Calendar position of a campaign. Date-only strings are read as local dates, not UTC. */
export function campaignProgress(startDate: string, totalDays: number, now = new Date()) {
    const start = parseISO(startDate);
    const elapsed = differenceInCalendarDays(now, start) + 1;
    const currentDay = Math.min(Math.max(elapsed, 1), totalDays);
    return {
        start,
        end: addDays(start, totalDays - 1),
        currentDay,
        daysLeft: totalDays - currentDay,
        ended: elapsed > totalDays,
    };
}
