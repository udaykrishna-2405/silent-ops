'use client';

import { useState, useEffect } from 'react';
import { useRouter } from 'next/navigation';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Loader2, Lock, Eye, EyeOff, CheckCircle2 } from 'lucide-react';

export default function ResetPasswordPage() {
    const supabase = createClient();
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [done, setDone] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [showPassword, setShowPassword] = useState(false);

    // Listen for the PASSWORD_RECOVERY event from Supabase
    useEffect(() => {
        const { data: { subscription } } = supabase.auth.onAuthStateChange((event) => {
            if (event === 'PASSWORD_RECOVERY') {
                // User has arrived via reset link — allow form
            }
        });
        return () => subscription.unsubscribe();
    }, [supabase.auth]);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setLoading(true);
        setError(null);
        const fd = new FormData(e.currentTarget);
        const password = fd.get('password') as string;
        const confirm = fd.get('confirm') as string;

        if (password !== confirm) {
            setError('Passwords do not match.');
            setLoading(false);
            return;
        }

        const { error } = await supabase.auth.updateUser({ password });
        setLoading(false);
        if (error) {
            setError(error.message);
        } else {
            setDone(true);
            setTimeout(() => router.push('/'), 2000);
        }
    }

    return (
        <div className="animate-fade-in">
            <Card className="glass-card border-0 shadow-2xl">
                <CardHeader className="pb-6">
                    <CardTitle className="text-2xl font-bold tracking-tight">
                        {done ? 'Password updated!' : 'Set a new password'}
                    </CardTitle>
                    <CardDescription>
                        {done ? 'Redirecting you to your dashboard…' : 'Choose a strong password for your account.'}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {done ? (
                        <div className="flex justify-center py-8">
                            <CheckCircle2 className="h-16 w-16 text-primary" />
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-5">
                            {(['password', 'confirm'] as const).map((field) => (
                                <div className="space-y-2" key={field}>
                                    <Label htmlFor={field}>{field === 'password' ? 'New Password' : 'Confirm Password'}</Label>
                                    <div className="relative">
                                        <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                        <Input
                                            id={field}
                                            name={field}
                                            type={showPassword ? 'text' : 'password'}
                                            placeholder="••••••••"
                                            required
                                            minLength={8}
                                            className="pl-10 pr-10 h-12 bg-background/50 border-border/50"
                                        />
                                        {field === 'password' && (
                                            <button type="button" onClick={() => setShowPassword(p => !p)}
                                                className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground">
                                                {showPassword ? <EyeOff className="h-4 w-4" /> : <Eye className="h-4 w-4" />}
                                            </button>
                                        )}
                                    </div>
                                </div>
                            ))}
                            {error && <p className="text-sm text-destructive">{error}</p>}
                            <Button className="w-full h-12 font-semibold glow-sm" type="submit" disabled={loading}>
                                {loading && <Loader2 className="mr-2 h-4 w-4 animate-spin" />}
                                Update Password
                            </Button>
                        </form>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
