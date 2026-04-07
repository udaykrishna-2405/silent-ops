'use client';

import { useState, useMemo } from 'react';
import { useRouter } from 'next/navigation';
import Link from 'next/link';
import { createClient } from '@/lib/supabase/client';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Eye, EyeOff, Loader2, Mail, Lock, User, AlertCircle, Check } from 'lucide-react';

export default function SignupPage() {
    const router = useRouter();
    const supabase = createClient();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [showPassword, setShowPassword] = useState(false);
    const [password, setPassword] = useState('');

    // Password strength calculation
    const passwordStrength = useMemo(() => {
        let score = 0;
        if (password.length >= 8) score++;
        if (password.length >= 12) score++;
        if (/[A-Z]/.test(password)) score++;
        if (/[a-z]/.test(password)) score++;
        if (/[0-9]/.test(password)) score++;
        if (/[^A-Za-z0-9]/.test(password)) score++;
        return score;
    }, [password]);

    const strengthLabel = useMemo(() => {
        if (password.length === 0) return { text: '', color: '' };
        if (passwordStrength <= 2) return { text: 'Weak', color: 'bg-red-500' };
        if (passwordStrength <= 4) return { text: 'Medium', color: 'bg-yellow-500' };
        return { text: 'Strong', color: 'bg-green-500' };
    }, [password, passwordStrength]);

    async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
        event.preventDefault();
        setLoading(true);
        setError(null);

        const formData = new FormData(event.currentTarget);
        const email = formData.get('email') as string;
        const password = formData.get('password') as string;
        const fullName = formData.get('fullName') as string;

        const { error } = await supabase.auth.signUp({
            email,
            password,
            options: {
                data: {
                    full_name: fullName,
                },
            },
        });

        if (error) {
            setError(error.message);
            setLoading(false);
        } else {
            // If email confirmation is enabled, session might be null or user might not be confirmed.
            // We should check if we have an active session.
            const { data: { session } } = await supabase.auth.getSession();

            if (!session) {
                // Email confirmation required
                router.push('/auth/verify-email');
            } else {
                router.push('/auth/onboarding');
            }
            router.refresh();
        }
    }

    return (
        <div className="animate-fade-in">
            <Card className="glass-card border-0 shadow-2xl">
                <CardHeader className="space-y-1 pb-6">
                    <CardTitle className="text-2xl font-bold tracking-tight">
                        Create your account
                    </CardTitle>
                    <CardDescription className="text-muted-foreground">
                        Get started with SilentOps in seconds
                    </CardDescription>
                </CardHeader>
                <form onSubmit={handleSubmit}>
                    <CardContent className="space-y-5">
                        {/* Full Name Field */}
                        <div className="space-y-2">
                            <Label htmlFor="fullName" className="text-sm font-medium">
                                Full Name
                            </Label>
                            <div className="relative">
                                <User className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    id="fullName"
                                    name="fullName"
                                    type="text"
                                    placeholder="John Doe"
                                    required
                                    className="pl-10 h-12 bg-background/50 border-border/50 focus:border-primary transition-colors"
                                />
                            </div>
                        </div>

                        {/* Email Field */}
                        <div className="space-y-2">
                            <Label htmlFor="email" className="text-sm font-medium">
                                Email Address
                            </Label>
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

                        {/* Password Field */}
                        <div className="space-y-2">
                            <Label htmlFor="password" className="text-sm font-medium">
                                Password
                            </Label>
                            <div className="relative">
                                <Lock className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                <Input
                                    id="password"
                                    name="password"
                                    type={showPassword ? 'text' : 'password'}
                                    placeholder="Create a strong password"
                                    required
                                    value={password}
                                    onChange={(e) => setPassword(e.target.value)}
                                    className="pl-10 pr-10 h-12 bg-background/50 border-border/50 focus:border-primary transition-colors"
                                />
                                <button
                                    type="button"
                                    onClick={() => setShowPassword(!showPassword)}
                                    className="absolute right-3 top-1/2 -translate-y-1/2 text-muted-foreground hover:text-foreground transition-colors"
                                >
                                    {showPassword ? (
                                        <EyeOff className="h-4 w-4" />
                                    ) : (
                                        <Eye className="h-4 w-4" />
                                    )}
                                </button>
                            </div>

                            {/* Password Strength Indicator */}
                            {password.length > 0 && (
                                <div className="space-y-2 animate-fade-in">
                                    <div className="flex gap-1">
                                        {[1, 2, 3, 4, 5, 6].map((level) => (
                                            <div
                                                key={level}
                                                className={`h-1 flex-1 rounded-full transition-colors ${level <= passwordStrength
                                                    ? strengthLabel.color
                                                    : 'bg-muted'
                                                    }`}
                                            />
                                        ))}
                                    </div>
                                    <p className={`text-xs ${passwordStrength <= 2 ? 'text-red-400' :
                                        passwordStrength <= 4 ? 'text-yellow-400' : 'text-green-400'
                                        }`}>
                                        Password strength: {strengthLabel.text}
                                    </p>
                                </div>
                            )}
                        </div>

                        {/* Password Requirements */}
                        <div className="space-y-1.5 text-xs text-muted-foreground">
                            <div className="flex items-center gap-2">
                                <Check className={`h-3 w-3 ${password.length >= 8 ? 'text-green-400' : ''}`} />
                                <span>At least 8 characters</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Check className={`h-3 w-3 ${/[A-Z]/.test(password) && /[a-z]/.test(password) ? 'text-green-400' : ''}`} />
                                <span>Upper & lowercase letters</span>
                            </div>
                            <div className="flex items-center gap-2">
                                <Check className={`h-3 w-3 ${/[0-9]/.test(password) ? 'text-green-400' : ''}`} />
                                <span>At least one number</span>
                            </div>
                        </div>

                        {/* Error Message */}
                        {error && (
                            <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm animate-fade-in">
                                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                                <span>{error}</span>
                            </div>
                        )}
                    </CardContent>
                    <CardFooter className="flex flex-col gap-4 pt-2">
                        <Button
                            className="w-full h-12 font-semibold text-base glow-sm hover:glow-md transition-all"
                            type="submit"
                            disabled={loading}
                        >
                            {loading ? (
                                <>
                                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                    Creating account...
                                </>
                            ) : (
                                'Create Account'
                            )}
                        </Button>
                        <div className="text-center text-sm text-muted-foreground">
                            Already have an account?{' '}
                            <Link
                                href="/auth/login"
                                className="text-primary hover:text-primary/80 font-medium transition-colors"
                            >
                                Sign in
                            </Link>
                        </div>
                    </CardFooter>
                </form>
            </Card>
        </div>
    );
}
