'use client';

import { revokeApiKey } from '@/lib/actions/organizations';
import { Button } from '@/components/ui/button';
import { Trash2 } from 'lucide-react';

export default function RevokeKeyButton({ keyId, organizationId }: { keyId: string; organizationId: string }) {
    async function handleRevoke() {
        if (!confirm('Revoke this API key? This cannot be undone.')) return;
        await revokeApiKey(keyId, organizationId);
    }

    return (
        <Button variant="ghost" size="sm" onClick={handleRevoke}
            className="text-destructive hover:text-destructive hover:bg-destructive/10">
            <Trash2 className="h-4 w-4" />
        </Button>
    );
}
