'use client';

import { useFormState } from 'react-dom';
import { addFindingComment } from '@/lib/actions/findings';
import { Button } from '@/components/ui/button';
import { Textarea } from '@/components/ui/textarea';
import { Send } from 'lucide-react';

export default function AddCommentForm({ findingId }: { findingId: string }) {
    const [state, action] = useFormState(addFindingComment, {});

    return (
        <form action={action} className="space-y-3">
            <input type="hidden" name="finding_id" value={findingId} />
            <Textarea
                name="body"
                placeholder="Add a note, analysis, or update..."
                required
                className="min-h-[80px] bg-background/50 border-border/50 text-sm resize-none"
            />
            {state.message && <p className="text-xs text-destructive">{state.message}</p>}
            <Button type="submit" size="sm" className="glow-sm">
                <Send className="h-3 w-3 mr-2" />
                Add Comment
            </Button>
        </form>
    );
}
