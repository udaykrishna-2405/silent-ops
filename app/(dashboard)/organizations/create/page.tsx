'use client';

import { createOrganization } from '@/lib/actions/organizations';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Building2, Loader2, ChevronLeft, AlertCircle } from 'lucide-react';
import { useFormState, useFormStatus } from 'react-dom';
import Link from 'next/link';

function SubmitButton() {
    const { pending } = useFormStatus();

    return (
        <Button className="w-full" disabled={pending}>
            {pending ? (
                <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating...
                </>
            ) : (
                'Create Organization'
            )}
        </Button>
    );
}

export default function CreateOrganizationPage() {
    const initialState = { message: null, errors: {} };
    const [state, dispatch] = useFormState(createOrganization, initialState);

    return (
        <div className="max-w-2xl mx-auto animate-fade-in space-y-6">
            <Button variant="ghost" asChild className="pl-0 hover:bg-transparent hover:text-primary">
                <Link href="/organizations">
                    <ChevronLeft className="mr-2 h-4 w-4" />
                    Back to Organizations
                </Link>
            </Button>

            <Card className="glass-card border-0 shadow-lg">
                <CardHeader>
                    <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
                        <Building2 className="w-6 h-6 text-primary" />
                    </div>
                    <CardTitle className="text-2xl font-bold">New Organization</CardTitle>
                    <CardDescription>
                        Create a new collaborative workspace for your team.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form action={dispatch} className="space-y-6">
                        <div className="space-y-2">
                            <Label htmlFor="name">Organization Name</Label>
                            <Input
                                id="name"
                                name="name"
                                placeholder="e.g. Acme Security Team"
                                required
                                className="bg-background/50 h-12"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label htmlFor="slug">Workspace URL (Optional)</Label>
                            <div className="flex items-center gap-2">
                                <span className="text-sm text-muted-foreground">silentops.com/</span>
                                <Input
                                    id="slug"
                                    name="slug"
                                    placeholder="acme-sec"
                                    className="bg-background/50 h-12"
                                />
                            </div>
                            <p className="text-xs text-muted-foreground">
                                Friendly URL for your organization. Will be auto-generated if left blank.
                            </p>
                        </div>

                        {state?.message && (
                            <div className="flex items-center gap-2 p-3 rounded-lg bg-destructive/10 border border-destructive/20 text-destructive text-sm animate-fade-in">
                                <AlertCircle className="h-4 w-4 flex-shrink-0" />
                                <span>{state.message}</span>
                            </div>
                        )}

                        <SubmitButton />
                    </form>
                </CardContent>
            </Card>
        </div>
    );
}
