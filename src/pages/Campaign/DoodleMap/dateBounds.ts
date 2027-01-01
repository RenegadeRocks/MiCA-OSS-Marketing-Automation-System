// Launch-date helpers shared by the date picker and the launch validator.
// Everything is in the user's local calendar: toISOString() and
// new Date('YYYY-MM-DD') are UTC and shift the date by a day in many timezones.

const toLocalDateString = (d: Date) =>
    `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`;

/** Parses a YYYY-MM-DD string (as a native date input gives it) as local midnight. */
export function parseLocalDate(value: string): Date {
    const [y, m, d] = value.split('-').map(Number);
    return new Date(y, m - 1, d);
}

/** Whole calendar days from today to the given YYYY-MM-DD date (tomorrow = 1). */
export function daysFromToday(value: string): number {
    const today = new Date();
    today.setHours(0, 0, 0, 0);
    return Math.round((parseLocalDate(value).getTime() - today.getTime()) / (1000 * 60 * 60 * 24));
}

/** Length used when the product has no fixed launch date. */
export const DEFAULT_CAMPAIGN_DAYS = 28;

/** Campaign length in days: up to the launch date (1-45), or the default without one. */
export function getCampaignDuration(launchDate?: string | null): number {
    if (!launchDate) return DEFAULT_CAMPAIGN_DAYS;
    return Math.min(45, Math.max(1, daysFromToday(launchDate)));
}

/** Campaigns build up to launch over 1-45 days: the picker offers tomorrow through +45 days. */
export function getDateBounds() {
    const now = new Date();
    const tomorrow = new Date(now);
    tomorrow.setDate(tomorrow.getDate() + 1);
    const future = new Date(now);
    future.setDate(future.getDate() + 45);
    return { today: toLocalDateString(tomorrow), maxDate: toLocalDateString(future) };
}
