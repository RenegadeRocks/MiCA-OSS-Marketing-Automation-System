/**
 * Translate raw Supabase/browser errors into something a non-technical user
 * can act on. Falls back to the original message for anything unrecognized.
 */
export function friendlyAuthError(err: unknown): string {
    const message = err instanceof Error ? err.message : String(err);
    if (message.includes('Failed to fetch') || message.includes('NetworkError')) {
        return "Couldn't reach the database. If you set up MiCA yourself, check the Supabase URL and key in your .env file (README step 2) and make sure your Supabase project isn't paused. Otherwise, check your internet connection.";
    }
    if (message.includes('Email not confirmed')) {
        return "Your email isn't confirmed yet. Look for a confirmation email in your inbox (check spam too) and click its link, then log in again.";
    }
    if (message.includes('Invalid login credentials')) {
        return "That email and password don't match an account here. Double-check them, or create an account with Sign Up.";
    }
    return message;
}
