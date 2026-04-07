'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Github, Globe, Archive, Plus, Loader2 } from 'lucide-react';
import { connectRepo, addUrlSource } from '@/lib/actions/code-sources';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

interface SourceAddDialogProps {
    projectId: string;
    trigger?: React.ReactNode;
}

export function SourceAddDialog({ projectId, trigger }: SourceAddDialogProps) {
    const [open, setOpen] = useState(false);
    const [isPending, startTransition] = useTransition();
    const [githubRepo, setGithubRepo] = useState('');
    const [branch, setBranch] = useState('main');
    const [targetUrl, setTargetUrl] = useState('');
    const router = useRouter();

    const handleGithub = () => {
        startTransition(async () => {
            try {
                await connectRepo({ projectId, repoFullName: githubRepo, branch, isPrivate: false, starsCount: 0 });
                toast.success('GitHub source connected!');
                setOpen(false);
                router.refresh();
            } catch (e: any) {
                toast.error(e?.message || 'Failed to connect GitHub source');
            }
        });
    };

    const handleUrl = () => {
        startTransition(async () => {
            try {
                const result = await addUrlSource({ projectId, targetUrl });
                toast.success(`URL source added. Verification token: ${result.verificationToken}`);
                setOpen(false);
                router.refresh();
            } catch (e: any) {
                toast.error(e?.message || 'Failed to add URL source');
            }
        });
    };

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                {trigger ?? (
                    <Button size="sm">
                        <Plus className="h-4 w-4 mr-2" /> Add Source
                    </Button>
                )}
            </DialogTrigger>
            <DialogContent className="max-w-md">
                <DialogHeader>
                    <DialogTitle>Connect a Code Source</DialogTitle>
                </DialogHeader>

                <Tabs defaultValue="github" className="mt-2">
                    <TabsList className="grid grid-cols-3 w-full">
                        <TabsTrigger value="github"><Github className="h-3.5 w-3.5 mr-1.5" />GitHub</TabsTrigger>
                        <TabsTrigger value="url"><Globe className="h-3.5 w-3.5 mr-1.5" />URL</TabsTrigger>
                        <TabsTrigger value="zip"><Archive className="h-3.5 w-3.5 mr-1.5" />ZIP</TabsTrigger>
                    </TabsList>

                    <TabsContent value="github" className="space-y-4 pt-4">
                        <div className="space-y-1.5">
                            <Label>Repository (owner/name)</Label>
                            <Input
                                placeholder="acme/my-app"
                                value={githubRepo}
                                onChange={e => setGithubRepo(e.target.value)}
                            />
                        </div>
                        <div className="space-y-1.5">
                            <Label>Default branch</Label>
                            <Input
                                placeholder="main"
                                value={branch}
                                onChange={e => setBranch(e.target.value)}
                            />
                        </div>
                        <Button
                            onClick={handleGithub}
                            disabled={!githubRepo || isPending}
                            className="w-full"
                        >
                            {isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                            Connect Repository
                        </Button>
                    </TabsContent>

                    <TabsContent value="url" className="space-y-4 pt-4">
                        <div className="space-y-1.5">
                            <Label>Target URL</Label>
                            <Input
                                placeholder="https://staging.example.com"
                                value={targetUrl}
                                onChange={e => setTargetUrl(e.target.value)}
                            />
                        </div>
                        <p className="text-xs text-muted-foreground">
                            You'll need to verify domain ownership before scanning.
                        </p>
                        <Button
                            onClick={handleUrl}
                            disabled={!targetUrl || isPending}
                            className="w-full"
                        >
                            {isPending ? <Loader2 className="h-4 w-4 animate-spin mr-2" /> : null}
                            Add URL
                        </Button>
                    </TabsContent>

                    <TabsContent value="zip" className="space-y-4 pt-4">
                        <div className="rounded-lg border-2 border-dashed border-border/50 p-8 text-center">
                            <Archive className="h-8 w-8 mx-auto text-muted-foreground mb-3" />
                            <p className="text-sm text-muted-foreground">
                                ZIP upload requires S3 storage configuration.
                            </p>
                            <p className="text-xs text-muted-foreground mt-1">
                                Set <code className="font-mono bg-muted px-1 rounded">AWS_BUCKET</code> in environment variables.
                            </p>
                        </div>
                    </TabsContent>
                </Tabs>
            </DialogContent>
        </Dialog>
    );
}
