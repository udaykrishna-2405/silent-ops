'use client';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Label } from '@/components/ui/label';
import { Play, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { startScan } from '@/lib/actions/scans';
import { useFormState, useFormStatus } from 'react-dom';

function ScanSubmitButton() {
    const { pending } = useFormStatus();
    return (
        <Button type="submit" disabled={pending} className="w-full">
            {pending ? (
                <>
                    <Loader2 className="mr-2 h-4 w-4 animate-spin" />
                    Starting...
                </>
            ) : (
                <>
                    <Play className="mr-2 h-4 w-4" />
                    Start Scan
                </>
            )}
        </Button>
    );
}

export function StartScanButton({ projects, type }: { projects: any[], type: 'sast' | 'dast' }) {
    const [open, setOpen] = useState(false);

    // We can't use useFormState easily inside a Dialog that closes on success without extra logic
    // But for MVP simplicity, we'll just wrap the form.

    async function clientAction(formData: FormData) {
        // We call the server action manually to handle close
        const result = await startScan({ message: null }, formData);
        if (!result.message) {
            setOpen(false);
        } else {
            alert(result.message); // Basic error handling
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button className="glow-sm">
                    <Play className="mr-2 h-4 w-4" />
                    New {type.toUpperCase()} Scan
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Start New Scope</DialogTitle>
                    <DialogDescription>
                        Select a project to initiate a {type.toUpperCase()} scan.
                    </DialogDescription>
                </DialogHeader>
                <form action={clientAction} className="space-y-4">
                    <input type="hidden" name="type" value={type} />
                    <div className="space-y-2">
                        <Label>Project</Label>
                        <Select name="projectId" required>
                            <SelectTrigger>
                                <SelectValue placeholder="Select project..." />
                            </SelectTrigger>
                            <SelectContent>
                                {projects.map(p => (
                                    <SelectItem key={p.id} value={p.id}>{p.name}</SelectItem>
                                ))}
                            </SelectContent>
                        </Select>
                    </div>
                    <DialogFooter>
                        <ScanSubmitButton />
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
