'use client';

import { createProject } from '@/lib/actions/projects';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Textarea } from '@/components/ui/textarea';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Layers, Loader2, ChevronLeft, AlertCircle } from 'lucide-react';
import { useFormState, useFormStatus } from 'react-dom';
import Link from 'next/link';

function SubmitButton() {
    const { pending } = useFormStatus();

    return (
        <Button className="w-full" disabled={pending}>
            {pending ? (
                <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Creating Project...
                </>
            ) : (
                'Create Project'
            )}
        </Button>
    );
}

export default function CreateProjectPage() {
    const initialState = { message: null };
    const [state, dispatch] = useFormState(createProject, initialState);

    return (
        <div className="max-w-2xl mx-auto animate-fade-in space-y-6">
            <Button variant="ghost" asChild className="pl-0 hover:bg-transparent hover:text-primary">
                <Link href="/projects">
                    <ChevronLeft className="mr-2 h-4 w-4" />
                    Back to Projects
                </Link>
            </Button>

            <Card className="glass-card border-0 shadow-lg">
                <CardHeader>
                    <div className="w-12 h-12 bg-primary/10 rounded-full flex items-center justify-center mb-4">
                        <Layers className="w-6 h-6 text-primary" />
                    </div>
                    <CardTitle className="text-2xl font-bold">New Project</CardTitle>
                    <CardDescription>
                        Set up a new target for security monitoring.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <form action={dispatch} className="space-y-6">
                        <div className="space-y-2">
                            <Label htmlFor="name">Project Name</Label>
                            <Input
                                id="name"
                                name="name"
                                placeholder="e.g. Frontend App"
                                required
                                className="bg-background/50"
                            />
                        </div>

                        <div className="space-y-2">
                            <Label htmlFor="description">Description</Label>
                            <Textarea
                                id="description"
                                name="description"
                                placeholder="Project details..."
                                className="bg-background/50 resize-none h-20"
                            />
                        </div>

                        <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                            <div className="space-y-2">
                                <Label htmlFor="type">Project Type</Label>
                                <Select name="type" defaultValue="web">
                                    <SelectTrigger className="bg-background/50">
                                        <SelectValue placeholder="Select type" />
                                    </SelectTrigger>
                                    <SelectContent>
                                        <SelectItem value="web">Web Application</SelectItem>
                                        <SelectItem value="api">API / Service</SelectItem>
                                        <SelectItem value="mobile">Mobile App</SelectItem>
                                        <SelectItem value="other">Other</SelectItem>
                                    </SelectContent>
                                </Select>
                            </div>

                            <div className="space-y-2">
                                <Label htmlFor="repositoryUrl">Repository URL (Optional)</Label>
                                <Input
                                    id="repositoryUrl"
                                    name="repositoryUrl"
                                    placeholder="https://github.com/..."
                                    className="bg-background/50"
                                />
                            </div>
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
