'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { Trash2, Loader2 } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { toast } from 'sonner';

export function DeleteProjectButton({ projectId, disabled }: { projectId: string; disabled?: boolean }) {
    const [confirming, setConfirming] = useState(false);
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    if (!confirming) {
        return (
            <Button
                variant="destructive"
                size="sm"
                disabled={disabled}
                onClick={() => setConfirming(true)}
            >
                <Trash2 className="h-3.5 w-3.5 mr-1.5" /> Delete
            </Button>
        );
    }

    return (
        <div className="flex items-center gap-2">
            <span className="text-xs text-muted-foreground">Are you sure?</span>
            <Button
                variant="ghost"
                size="sm"
                onClick={() => setConfirming(false)}
                className="text-xs"
            >
                Cancel
            </Button>
            <Button
                variant="destructive"
                size="sm"
                disabled={isPending || disabled}
                onClick={() => {
                    startTransition(async () => {
                        try {
                            const { deleteProject } = await import('@/lib/actions/projects');
                            await deleteProject(projectId);
                            toast.success('Project deleted');
                            router.push('/projects');
                        } catch (e: any) {
                            toast.error(e?.message || 'Failed to delete project');
                        }
                    });
                }}
            >
                {isPending ? <Loader2 className="h-3.5 w-3.5 animate-spin mr-1.5" /> : null}
                Confirm Delete
            </Button>
        </div>
    );
}
