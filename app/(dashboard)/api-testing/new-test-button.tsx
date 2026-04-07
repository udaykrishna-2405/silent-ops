'use client';

import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogFooter, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Plus, Loader2 } from 'lucide-react';
import { useState } from 'react';
import { createApiTest } from '@/lib/actions/api-tests';
import { useFormStatus } from 'react-dom';

function SubmitButton() {
    const { pending } = useFormStatus();
    return (
        <Button type="submit" disabled={pending}>
            {pending ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <Plus className="mr-2 h-4 w-4" />}
            Create Test
        </Button>
    );
}

export function NewApiTestButton({ projects }: { projects: any[] }) {
    const [open, setOpen] = useState(false);

    async function clientAction(formData: FormData) {
        const result = await createApiTest({ message: null }, formData);
        if (!result.message) {
            setOpen(false);
        } else {
            alert(result.message);
        }
    }

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button className="glow-sm">
                    <Plus className="mr-2 h-4 w-4" />
                    New API Test
                </Button>
            </DialogTrigger>
            <DialogContent>
                <DialogHeader>
                    <DialogTitle>Configure API Test</DialogTitle>
                    <DialogDescription>
                        Set up fuzzing or load testing for an endpoint.
                    </DialogDescription>
                </DialogHeader>
                <form action={clientAction} className="space-y-4">
                    <div className="space-y-2">
                        <Label>Project Target</Label>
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
                    <div className="space-y-2">
                        <Label>Test Name</Label>
                        <Input name="name" placeholder="e.g. Auth Fuzzing" required />
                    </div>
                    <div className="grid grid-cols-4 gap-4">
                        <div className="col-span-1 space-y-2">
                            <Label>Method</Label>
                            <Select name="method" defaultValue="GET">
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="GET">GET</SelectItem>
                                    <SelectItem value="POST">POST</SelectItem>
                                    <SelectItem value="PUT">PUT</SelectItem>
                                    <SelectItem value="DELETE">DELETE</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="col-span-3 space-y-2">
                            <Label>Endpoint URL</Label>
                            <Input name="endpointUrl" placeholder="https://api.example.com/v1/user" required />
                        </div>
                    </div>
                    <DialogFooter>
                        <SubmitButton />
                    </DialogFooter>
                </form>
            </DialogContent>
        </Dialog>
    );
}
