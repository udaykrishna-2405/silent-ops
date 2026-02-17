'use client';

import { useState } from 'react';
import { useRouter } from 'next/navigation';
import { createOrganizationAction, joinOrganizationAction, createPersonalWorkspaceAction } from '@/app/actions/onboarding';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardFooter, CardHeader, CardTitle } from '@/components/ui/card';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Building2, User, Users, ArrowRight, Loader2, KeyRound, Shield, CheckCircle2 } from 'lucide-react';

export default function OnboardingClient() {
    const router = useRouter();
    const [loading, setLoading] = useState(false);
    const [error, setError] = useState<string | null>(null);
    const [successMessage, setSuccessMessage] = useState<string | null>(null);

    // --- Create Personal Workspace ---
    async function handlePersonalWorkspace() {
        setLoading(true);
        setError(null);
        try {
            const result: any = await createPersonalWorkspaceAction();
            if (result?.error) {
                setError(result.error);
                setLoading(false);
            } else if (result?.success) {
                // Client-side redirect
                router.push('/dashboard');
                router.refresh();
            }
        } catch (err: any) {
            setError(err.message || 'An unexpected error occurred.');
            setLoading(false);
        }
    }

    // --- Create Org Logic ---
    async function handleCreateOrg(formData: FormData) {
        setLoading(true);
        setError(null);
        setSuccessMessage(null);

        const orgCode = formData.get('orgCode') as string;

        // Client-side validation
        const codeRegex = /^[A-Z0-9]{6,12}$/i; // Case insensitive input check
        if (!codeRegex.test(orgCode)) {
            setError('Organization code must be 6-12 alphanumeric characters.');
            setLoading(false);
            return;
        }

        try {
            const result: any = await createOrganizationAction(formData);
            if (result?.error) {
                setError(result.error);
                setLoading(false);
            } else if (result?.success) {
                // Client-side redirect
                router.push('/dashboard');
                router.refresh();
            }
        } catch (err: any) {
            console.error('Create Org Client Error:', err);
            setError(err.message || 'An unexpected error occurred.');
            setLoading(false);
        }
    }

    // --- Join Org Logic ---
    async function handleJoinOrg(formData: FormData) {
        setLoading(true);
        setError(null);

        try {
            const result: any = await joinOrganizationAction(formData);
            if (result?.error) {
                setError(result.error);
                setLoading(false);
            } else if (result?.success) {
                // Client-side redirect
                router.push('/dashboard');
                router.refresh();
            }
        } catch (err: any) {
            console.error('Join Org Client Error:', err);
            setError(err.message || 'An unexpected error occurred.');
            setLoading(false);
        }
    }

    return (
        <div className="container max-w-5xl py-10 animate-fade-in flex flex-col items-center">

            <div className="text-center mb-16 space-y-4 max-w-2xl">
                <h1 className="text-4xl md:text-5xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-primary to-primary/60">
                    Get started with SilentOps
                </h1>
                <p className="text-muted-foreground text-lg">
                    Security testing for teams and individuals. Choose your path.
                </p>
            </div>

            <Tabs defaultValue="selection" className="w-full">

                {/* 
                    We use a hidden trigger for the initial selection view to allow 
                    transitions to other tabs based on card clicks.
                    But standard Tabs structure requires triggers to switch content.
                    Here we customize the UI to show cards initially.
                */}

                <TabsList className="hidden">
                    <TabsTrigger value="selection">Selection</TabsTrigger>
                    <TabsTrigger value="create">Create</TabsTrigger>
                    <TabsTrigger value="join">Join</TabsTrigger>
                </TabsList>

                {/* INITIAL SELECTION VIEW */}
                <TabsContent value="selection" className="mt-0">
                    <div className="grid md:grid-cols-3 gap-6 w-full">

                        {/* Option 1: Create Organization */}
                        <TabsList className="h-auto p-0 bg-transparent">
                            {/* Hack: Using TabsList wrapper to switch tab, or just use state? 
                                Actually, standard TabsTrigger inside TabsList switches tabs.
                                Let's reconstruct TabsList correctly to show the 3 cards AS triggers.
                            */}
                        </TabsList>
                    </div>

                    {/* Re-implementing with a cleaner state-based approach for the "Tabs" feel might be better, 
                         but let's stick to Shadcn Tabs for consistency if possible.
                         Actually, let's just use standard Buttons/Cards that switch the Tab value via State 
                         or simply render the content. 
                         For simplicity with the requested UI "Present THREE equal-size options", 
                         I will use a custom state to manage the 'view'.
                     */}
                </TabsContent>
            </Tabs>

            {/* 
                Refactoring to use local state for view management instead of Tabs 
                to allow better control over the "Back" navigation and card layout.
             */}
            <OnboardingContent
                loading={loading}
                error={error}
                handleCreateOrg={handleCreateOrg}
                handleJoinOrg={handleJoinOrg}
                handlePersonalWorkspace={handlePersonalWorkspace}
            />

        </div>
    );
}

function OnboardingContent({
    loading,
    error,
    handleCreateOrg,
    handleJoinOrg,
    handlePersonalWorkspace
}: {
    loading: boolean,
    error: string | null,
    handleCreateOrg: (formData: FormData) => void,
    handleJoinOrg: (formData: FormData) => void,
    handlePersonalWorkspace: () => void
}) {
    const [view, setView] = useState<'selection' | 'create' | 'join'>('selection');

    if (view === 'selection') {
        return (
            <div className="grid md:grid-cols-3 gap-6 w-full animate-slide-in-up">
                {/* CARD 1: CREATE ORG */}
                <Card
                    className="group hover:border-primary/50 transition-all cursor-pointer hover:shadow-lg hover:shadow-primary/5 bg-card/50"
                    onClick={() => setView('create')}
                >
                    <CardHeader className="space-y-4">
                        <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center group-hover:bg-primary/20 transition-colors">
                            <Building2 className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                            <CardTitle className="text-xl">Create Organization</CardTitle>
                            <CardDescription className="mt-2 text-sm">
                                Set up a secure workspace for your team. Invite members and manage projects.
                            </CardDescription>
                        </div>
                    </CardHeader>
                    <CardFooter>
                        <div className="text-sm font-medium text-primary flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
                            Get Started <ArrowRight className="ml-2 h-4 w-4" />
                        </div>
                    </CardFooter>
                </Card>

                {/* CARD 2: JOIN ORG */}
                <Card
                    className="group hover:border-blue-500/50 transition-all cursor-pointer hover:shadow-lg hover:shadow-blue-500/5 bg-card/50"
                    onClick={() => setView('join')}
                >
                    <CardHeader className="space-y-4">
                        <div className="h-12 w-12 rounded-lg bg-blue-500/10 flex items-center justify-center group-hover:bg-blue-500/20 transition-colors">
                            <Users className="h-6 w-6 text-blue-500" />
                        </div>
                        <div>
                            <CardTitle className="text-xl">Join Organization</CardTitle>
                            <CardDescription className="mt-2 text-sm">
                                Enter an invite code to join an existing team workflow.
                            </CardDescription>
                        </div>
                    </CardHeader>
                    <CardFooter>
                        <div className="text-sm font-medium text-blue-500 flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
                            Join Team <ArrowRight className="ml-2 h-4 w-4" />
                        </div>
                    </CardFooter>
                </Card>

                {/* CARD 3: INDIVIDUAL */}
                <Card
                    className="group hover:border-green-500/50 transition-all cursor-pointer hover:shadow-lg hover:shadow-green-500/5 bg-card/50"
                    onClick={handlePersonalWorkspace}
                >
                    <CardHeader className="space-y-4">
                        <div className="h-12 w-12 rounded-lg bg-green-500/10 flex items-center justify-center group-hover:bg-green-500/20 transition-colors">
                            <User className="h-6 w-6 text-green-500" />
                        </div>
                        <div>
                            <CardTitle className="text-xl">Continue as Individual</CardTitle>
                            <CardDescription className="mt-2 text-sm">
                                Create a personal workspace just for you. No team features initially.
                            </CardDescription>
                        </div>
                    </CardHeader>
                    <CardFooter>
                        {loading ? (
                            <div className="text-sm font-medium text-green-500 flex items-center">
                                <Loader2 className="mr-2 h-4 w-4 animate-spin" /> Creating...
                            </div>
                        ) : (
                            <div className="text-sm font-medium text-green-500 flex items-center opacity-0 group-hover:opacity-100 transition-opacity">
                                Create Personal <ArrowRight className="ml-2 h-4 w-4" />
                            </div>
                        )}
                    </CardFooter>
                </Card>
            </div>
        );
    }

    if (view === 'create') {
        return (
            <div className="w-full max-w-md animate-slide-in-left">
                <Button variant="ghost" className="mb-6 pl-0 hover:bg-transparent hover:text-primary" onClick={() => setView('selection')}>
                    ← Back to options
                </Button>

                <Card className="glass-card shadow-2xl border-primary/20">
                    <CardHeader>
                        <CardTitle>Organization Details</CardTitle>
                        <CardDescription>
                            Configure your new security workspace.
                        </CardDescription>
                    </CardHeader>
                    <form action={handleCreateOrg}>
                        <CardContent className="space-y-6">
                            <div className="space-y-2">
                                <Label htmlFor="orgName">Organization Name</Label>
                                <div className="relative">
                                    <Building2 className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        id="orgName"
                                        name="orgName"
                                        placeholder="e.g. Acme Security"
                                        required
                                        className="pl-10 bg-background/50 h-11"
                                    />
                                </div>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="orgCode">Access Code</Label>
                                <div className="relative">
                                    <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        id="orgCode"
                                        name="orgCode"
                                        placeholder="e.g. ACME24"
                                        required
                                        minLength={6}
                                        maxLength={12}
                                        className="pl-10 bg-background/50 h-11 font-mono uppercase"
                                        onChange={(e) => {
                                            e.target.value = e.target.value.toUpperCase();
                                        }}
                                    />
                                </div>
                                <p className="text-xs text-muted-foreground">
                                    6-12 characters. Unique identifier for your team to join.
                                </p>
                            </div>

                            {error && (
                                <div className="p-3 rounded-md bg-destructive/10 border border-destructive/20 text-destructive text-sm flex items-center gap-2">
                                    <Shield className="h-4 w-4" />
                                    {error}
                                </div>
                            )}
                        </CardContent>
                        <CardFooter>
                            <Button className="w-full h-11 text-base glow-sm" type="submit" disabled={loading}>
                                {loading ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Creating...
                                    </>
                                ) : (
                                    <>
                                        Create Organization
                                        <ArrowRight className="ml-2 h-4 w-4" />
                                    </>
                                )}
                            </Button>
                        </CardFooter>
                    </form>
                </Card>
            </div>
        );
    }

    if (view === 'join') {
        return (
            <div className="w-full max-w-md animate-slide-in-right">
                <Button variant="ghost" className="mb-6 pl-0 hover:bg-transparent hover:text-blue-500" onClick={() => setView('selection')}>
                    ← Back to options
                </Button>

                <Card className="glass-card shadow-2xl border-blue-500/20">
                    <CardHeader>
                        <CardTitle>Join Organization</CardTitle>
                        <CardDescription>
                            Enter the access code provided by your admin.
                        </CardDescription>
                    </CardHeader>
                    <form action={handleJoinOrg}>
                        <CardContent className="space-y-6">
                            <div className="space-y-2">
                                <Label htmlFor="orgCode">Organization Code</Label>
                                <div className="relative">
                                    <KeyRound className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                                    <Input
                                        id="orgCode"
                                        name="orgCode"
                                        placeholder="e.g. X9T2B"
                                        required
                                        className="pl-10 bg-background/50 h-11 font-mono uppercase"
                                    />
                                </div>
                            </div>

                            {error && (
                                <div className="p-3 rounded-md bg-destructive/10 border border-destructive/20 text-destructive text-sm flex items-center gap-2">
                                    <Shield className="h-4 w-4" />
                                    {error}
                                </div>
                            )}
                        </CardContent>
                        <CardFooter>
                            <Button className="w-full h-11 text-base glow-sm bg-blue-600 hover:bg-blue-700" type="submit" disabled={loading}>
                                {loading ? (
                                    <>
                                        <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                                        Verifying...
                                    </>
                                ) : (
                                    <>
                                        Join Organization
                                        <ArrowRight className="ml-2 h-4 w-4" />
                                    </>
                                )}
                            </Button>
                        </CardFooter>
                    </form>
                </Card>
            </div>
        );
    }

    return null;
}
