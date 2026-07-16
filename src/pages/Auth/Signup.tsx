import React, { useState } from 'react';
import { Link, useNavigate } from 'react-router-dom';
import { MailCheck } from 'lucide-react';
import { supabase, isSupabaseConfigured } from '../../lib/supabase';
import { friendlyAuthError } from '../../lib/authErrors';
import { Button } from '../../components/ui/Button';
import { Input } from '../../components/ui/Input';
import { Layout } from '../../components/Layout';

export const Signup: React.FC = () => {
    const [fullName, setFullName] = useState('');
    const [email, setEmail] = useState('');
    const [password, setPassword] = useState('');
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    // Set when signup succeeded but Supabase requires email confirmation
    // before a session exists (the default for new Supabase projects).
    const [awaitingConfirmation, setAwaitingConfirmation] = useState(false);
    const navigate = useNavigate();

    const demoControlsHidden =
        import.meta.env.VITE_HIDE_DEMO_CONTROLS === 'true' ||
        import.meta.env.VITE_FORCE_DEMO_MODE === 'true';

    const handleSignup = async (e: React.FormEvent) => {
        e.preventDefault();
        setLoading(true);
        setError(null);

        // Demo shortcut credentials — disabled on hardened deployments that
        // hide the demo controls, so users can't get trapped in demo mode.
        if (!demoControlsHidden && email === 'demo@mica.ai' && password === 'demo123') {
            localStorage.setItem('mica_demo_mode', 'true');
            window.location.href = '/create-campaign';
            return;
        }

        if (password.length < 6) {
            setError('Password must be at least 6 characters');
            setLoading(false);
            return;
        }

        try {
            const { error } = await supabase.auth.signUp({
                email,
                password,
                options: {
                    data: {
                        full_name: fullName,
                    },
                },
            });

            if (error) throw error;

            // With email confirmation ON (the Supabase default), signUp succeeds
            // but no session exists until the user clicks the emailed link.
            const { data: { session } } = await supabase.auth.getSession();
            if (session) {
                navigate('/create-campaign');
            } else {
                setAwaitingConfirmation(true);
            }
        } catch (err: unknown) {
            setError(friendlyAuthError(err));
        } finally {
            setLoading(false);
        }
    };

    if (awaitingConfirmation) {
        return (
            <Layout>
                <div className="flex items-center justify-center min-h-[calc(100vh-12rem)] px-4">
                    <div className="w-full max-w-md bg-gray-900 border border-gray-800 rounded-xl p-8 shadow-2xl text-center">
                        <div className="w-14 h-14 rounded-full bg-green-500/10 border border-green-500/30 flex items-center justify-center mx-auto mb-5">
                            <MailCheck className="w-7 h-7 text-green-400" />
                        </div>
                        <h2 className="text-2xl font-bold mb-3">Check your email</h2>
                        <p className="text-gray-400 text-sm leading-relaxed mb-6">
                            We sent a confirmation link to <strong className="text-gray-200">{email}</strong>.
                            Click the link in that email, then come back and log in.
                            If you don't see it within a few minutes, check your spam folder.
                        </p>
                        <Link to="/login">
                            <Button className="w-full">Go to Log In</Button>
                        </Link>
                    </div>
                </div>
            </Layout>
        );
    }

    return (
        <Layout>
            <div className="flex items-center justify-center min-h-[calc(100vh-12rem)] px-4">
                <div className="w-full max-w-md bg-gray-900 border border-gray-800 rounded-xl p-8 shadow-2xl">
                    <h2 className="text-2xl font-bold text-center mb-6">Create Your Account</h2>

                    {!isSupabaseConfigured && (
                        <div className="p-3 mb-6 rounded-lg bg-amber-900/30 border border-amber-800 text-amber-200 text-sm">
                            <strong>MiCA isn't connected to a database yet</strong>, so creating an account won't work.
                            If you're setting MiCA up: copy <code className="font-mono text-xs">.env.example</code> to{' '}
                            <code className="font-mono text-xs">.env</code>, fill in your Supabase URL and key
                            (README step 1–2), and restart the app. To just explore, use the Demo Mode toggle in the
                            bottom-left corner instead.
                        </div>
                    )}

                    <form onSubmit={handleSignup} className="space-y-6">
                        <Input
                            label="Full Name"
                            type="text"
                            value={fullName}
                            onChange={(e) => setFullName(e.target.value)}
                            required
                            placeholder="Jane Doe"
                        />

                        <Input
                            label="Email"
                            type="email"
                            value={email}
                            onChange={(e) => setEmail(e.target.value)}
                            required
                            placeholder="you@example.com"
                        />

                        <Input
                            label="Password"
                            type="password"
                            value={password}
                            onChange={(e) => setPassword(e.target.value)}
                            required
                            placeholder="Min 6 characters"
                            minLength={6}
                        />

                        {error && (
                            <div className="p-3 rounded-lg bg-red-900/30 border border-red-800 text-red-200 text-sm text-center">
                                {error}
                            </div>
                        )}

                        <Button
                            type="submit"
                            className="w-full"
                            isLoading={loading}
                            disabled={loading || !isSupabaseConfigured}
                        >
                            Sign Up
                        </Button>
                    </form>

                    <div className="mt-6 text-center text-sm text-gray-400">
                        Already have an account?{' '}
                        <Link to="/login" className="text-indigo-400 hover:text-indigo-300 font-medium">
                            Log In
                        </Link>
                    </div>
                </div>
            </div>
        </Layout>
    );
};
