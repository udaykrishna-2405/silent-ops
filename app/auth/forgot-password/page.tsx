'use client';

import { useState } from 'react';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Loader2, Mail, ArrowLeft, CheckCircle2 } from 'lucide-react';

export default function ForgotPasswordPage() {
    const supabase = createClient();
    const [loading, setLoading] = useState(false);
    const [sent, setSent] = useState(false);
    const [error, setError] = useState<string | null>(null);

    async function handleSubmit(e: React.FormEvent<HTMLFormElement>) {
        e.preventDefault();
        setLoading(true);
        setError(null);
        const email = (new FormData(e.currentTarget)).get('email') as string;

        const { error } = await supabase.auth.resetPasswordForEmail(email, {
            redirectTo: `${location.origin}/auth/reset-password`,
        });

        setLoading(false);
        if (error) {
            setError(error.message);
        } else {
            setSent(true);
        }
    }

    return (
        <div className="animate-fade-in">
            <Card className="glass-card border-0 shadow-2xl">
                <CardHeader className="space-y-1 pb-6">
                    <CardTitle className="text-2xl font-bold tracking-tight">
                        {sent ? 'Check your email' : 'Reset your password'}
                    </CardTitle>
                    <CardDescription>
                        {sent
                            ? 'We sent a password reset link to your inbox.'
                            : "Enter your email and we'll send you a reset link."}
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {sent ? (
                        <div className="flex flex-col items-center gap-4 py-6 text-center">
                            <div className="h-16 w-16 rounded-full bg-primary/10 flex items-center justify-center">
                                <CheckCircle2 className="h-8 w-8 text-primary" />
                            </div>
                            <p className="text-sm text-muted-foreground max-w-xs">
                                If an account exists for that email, you'll receive a link within a few minutes.
                                Check your spam folder if you don't see it.
                            </p>
                        </div>
                    ) : (
                        <form onSubmit={handleSubmit} className="space-y-5">
                            <div className="space-y-2">
                                <Label htmlFor="email">Email Address</Label>
                                <div className="relative">
                                    <Mail className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        id="email"
                                        name="email"
                                        type="email"
                                        placeholder="name@company.com"
                                        required
                                        className="pl-10 h-12 bg-background/50 border-border/50 focus:border-primary transition-colors"
                                    />
                                </div>
                            </div>
                            {error && (
                                <p className="text-sm text-destructive">{error}</p>
                            )}
                            <Button className="w-full h-12 font-semibold glow-sm" type="submit" disabled={loading}>
                                {loading ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : null}
                                Send Reset Link
                            </Button>
                        </form>
                    )}
                </CardContent>
                <CardFooter>
                    <Link
                        href="/auth/login"
                        className="flex items-center gap-2 text-sm text-muted-foreground hover:text-primary transition-colors mx-auto"
                    >
                        <ArrowLeft className="h-4 w-4" />
                        Back to sign in
                    </Link>
                </CardFooter>
            </Card>
        </div>
    );
}
