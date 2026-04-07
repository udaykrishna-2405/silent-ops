'use client';

import { useState, useTransition } from 'react';
import { Button } from '@/components/ui/button';
import { RefreshCw, Loader2 } from 'lucide-react';
import { checkDomainVerification } from '@/lib/actions/code-sources';
import { toast } from 'sonner';
import { useRouter } from 'next/navigation';

export function VerifyDomainButton({ sourceId }: { sourceId: string }) {
    const [isPending, startTransition] = useTransition();
    const router = useRouter();

    const handleVerify = () => {
        startTransition(async () => {
            try {
                const result = await checkDomainVerification(sourceId);
                if (result.verified) {
                    toast.success('Domain verified successfully!');
                    router.refresh();
                } else {
                    toast.error(result.error || 'Verification failed. Ensure the file or DNS record is in place.');
                }
            } catch (e: any) {
                toast.error(e?.message || 'Verification check failed');
            }
        });
    };

    return (
        <Button
            onClick={handleVerify}
            disabled={isPending}
            variant="outline"
            size="sm"
            className="text-xs"
        >
            {isPending ? <Loader2 className="h-3 w-3 animate-spin mr-1.5" /> : <RefreshCw className="h-3 w-3 mr-1.5" />}
            Verify
        </Button>
    );
}
