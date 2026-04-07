'use client';

import { Button } from '@/components/ui/button';
import { Download, Loader2 } from 'lucide-react';
import { generateReport } from '@/lib/actions/reports';
import { useFormStatus } from 'react-dom';

function SubmitButton() {
    const { pending } = useFormStatus();
    return (
        <Button variant="outline" size="sm" disabled={pending}>
            {pending ? <Loader2 className="h-4 w-4 animate-spin" /> : <Download className="h-4 w-4" />}
            <span className="ml-2 sr-only">Download</span>
        </Button>
    );
}

export function GenerateReportButton({ type }: { type: string }) {
    async function clientAction(formData: FormData) {
        const result = await generateReport({ message: null }, formData);
        alert(result.message);
    }

    return (
        <form action={clientAction}>
            <input type="hidden" name="type" value={type} />
            <SubmitButton />
        </form>
    );
}
