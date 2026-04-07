'use client';

import { removeMember } from '@/lib/actions/organizations';
import { Button } from '@/components/ui/button';
import { UserMinus } from 'lucide-react';

export default function MemberActions({ organizationId, userId, role }: {
    organizationId: string;
    userId: string;
    role: string;
}) {
    if (role === 'owner') return null;

    async function handleRemove() {
        if (!confirm('Remove this member from the organization?')) return;
        await removeMember(organizationId, userId);
    }

    return (
        <Button variant="ghost" size="sm" onClick={handleRemove}
            className="text-destructive hover:text-destructive hover:bg-destructive/10">
            <UserMinus className="h-4 w-4" />
        </Button>
    );
}
