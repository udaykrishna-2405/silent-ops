import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Mail } from 'lucide-react';

export default function VerifyEmailPage() {
    return (
        <div className="animate-fade-in flex items-center justify-center min-h-[50vh]">
            <Card className="glass-card border-0 shadow-2xl max-w-md w-full">
                <CardHeader className="space-y-1 pb-6 text-center">
                    <div className="mx-auto w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
                        <Mail className="w-6 h-6 text-primary" />
                    </div>
                    <CardTitle className="text-2xl font-bold tracking-tight">
                        Check your email
                    </CardTitle>
                    <CardDescription className="text-muted-foreground">
                        We've sent you a verification link. Please check your inbox to confirm your account.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-5 text-center text-sm text-muted-foreground">
                    <p>
                        Once verified, you can sign in to access your dashboard.
                    </p>
                </CardContent>
                <CardFooter className="flex flex-col gap-4 pt-2">
                    <Button asChild className="w-full h-12 font-semibold text-base" variant="outline">
                        <Link href="/auth/login">
                            Return to Sign In
                        </Link>
                    </Button>
                </CardFooter>
            </Card>
        </div>
    );
}
