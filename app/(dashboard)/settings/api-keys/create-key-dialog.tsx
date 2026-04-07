'use client';

import { useState } from 'react';
import { useFormState } from 'react-dom';
import { createApiKey } from '@/lib/actions/organizations';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Plus, Key, Copy, Check, AlertCircle } from 'lucide-react';

export default function CreateApiKeyDialog({ organizationId }: { organizationId: string }) {
    const [open, setOpen] = useState(false);
    const [state, action] = useFormState(createApiKey, {});
    const [copied, setCopied] = useState(false);

    const newKey = state.success ? (state.data as any)?.key : null;

    async function copyKey() {
        await navigator.clipboard.writeText(newKey);
        setCopied(true);
        setTimeout(() => setCopied(false), 2000);
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button className="glow-sm">
                    <Plus className="h-4 w-4 mr-2" />
                    New API Key
                </Button>
            </DialogTrigger>
            <DialogContent className="glass-card border-border/50 max-w-md">
                <DialogHeader>
                    <DialogTitle>Create API Key</DialogTitle>
                    <DialogDescription>This key will be shown once. Store it securely.</DialogDescription>
                </DialogHeader>

                {newKey ? (
                    <div className="space-y-4">
                        <div className="p-3 rounded-lg bg-primary/5 border border-primary/20">
                            <p className="text-xs text-muted-foreground mb-2">Your new API key:</p>
                            <div className="flex items-center gap-2">
                                <code className="text-xs font-mono text-primary flex-1 break-all">{newKey}</code>
                                <Button variant="ghost" size="sm" onClick={copyKey}>
                                    {copied ? <Check className="h-4 w-4 text-emerald-500" /> : <Copy className="h-4 w-4" />}
                                </Button>
                            </div>
                        </div>
                        <div className="flex items-center gap-2 text-xs text-yellow-500">
                            <AlertCircle className="h-4 w-4 shrink-0" />
                            <span>Copy this key now. You won't be able to see it again.</span>
                        </div>
                        <Button onClick={() => { setOpen(false); }} className="w-full">Done</Button>
                    </div>
                ) : (
                    <form action={action} className="space-y-4">
                        <input type="hidden" name="organization_id" value={organizationId} />
                        <div className="space-y-2">
                            <Label htmlFor="key-name">Key Name</Label>
                            <Input id="key-name" name="name" placeholder="e.g. GitHub Actions — Production" required className="bg-background/50" />
                        </div>
                        <div className="space-y-2">
                            <Label>Scopes</Label>
                            <div className="space-y-2">
                                {['scan:create', 'scan:read', 'findings:read', 'projects:read'].map(scope => (
                                    <label key={scope} className="flex items-center gap-2 text-sm cursor-pointer">
                                        <input type="checkbox" name="scopes" value={scope} defaultChecked={scope.includes('scan')} className="rounded" />
                                        <span className="font-mono text-xs text-muted-foreground">{scope}</span>
                                    </label>
                                ))}
                            </div>
                        </div>
                        {state.message && <p className="text-sm text-destructive">{state.message}</p>}
                        <Button type="submit" className="w-full glow-sm">
                            <Key className="h-4 w-4 mr-2" />
                            Generate Key
                        </Button>
                    </form>
                )}
            </DialogContent>
        </Dialog>
    );
}
