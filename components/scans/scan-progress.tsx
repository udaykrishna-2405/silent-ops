'use client';

import { useEffect, useState } from 'react';
import { createClient } from '@/lib/supabase/client';
import { Badge } from '@/components/ui/badge';
import { CheckCircle, XCircle, Clock, Loader2, AlertTriangle } from 'lucide-react';

interface ScanProgressProps {
    scanId: string;
    initialStatus?: string;
    initialFindingsCount?: number;
    onComplete?: (scan: any) => void;
}

const statusConfig: Record<string, { label: string; color: string; icon: React.ReactNode; animate: boolean }> = {
    queued: {
        label: 'Queued',
        color: 'bg-muted text-muted-foreground border-border',
        icon: <Clock className="h-3.5 w-3.5" />,
        animate: false,
    },
    running: {
        label: 'Running',
        color: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
        icon: <Loader2 className="h-3.5 w-3.5 animate-spin" />,
        animate: true,
    },
    completed: {
        label: 'Completed',
        color: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
        icon: <CheckCircle className="h-3.5 w-3.5" />,
        animate: false,
    },
    failed: {
        label: 'Failed',
        color: 'bg-destructive/10 text-destructive border-destructive/30',
        icon: <XCircle className="h-3.5 w-3.5" />,
        animate: false,
    },
    cancelled: {
        label: 'Cancelled',
        color: 'bg-muted text-muted-foreground border-border',
        icon: <XCircle className="h-3.5 w-3.5" />,
        animate: false,
    },
};

function formatDuration(startedAt: string | null, completedAt: string | null): string {
    if (!startedAt) return '—';
    const start = new Date(startedAt).getTime();
    const end = completedAt ? new Date(completedAt).getTime() : Date.now();
    const seconds = Math.floor((end - start) / 1000);
    if (seconds < 60) return `${seconds}s`;
    const minutes = Math.floor(seconds / 60);
    if (minutes < 60) return `${minutes}m ${seconds % 60}s`;
    return `${Math.floor(minutes / 60)}h ${minutes % 60}m`;
}

export function ScanProgress({
    scanId,
    initialStatus = 'queued',
    initialFindingsCount = 0,
    onComplete,
}: ScanProgressProps) {
    const [status, setStatus] = useState(initialStatus);
    const [findingsCount, setFindingsCount] = useState(initialFindingsCount);
    const [startedAt, setStartedAt] = useState<string | null>(null);
    const [completedAt, setCompletedAt] = useState<string | null>(null);
    const [elapsed, setElapsed] = useState('—');

    const supabase = createClient();

    useEffect(() => {
        // Initial fetch to get accurate state
        supabase
            .from('scans')
            .select('status, findings_count, started_at, completed_at')
            .eq('id', scanId)
            .single()
            .then(({ data }) => {
                if (data) {
                    setStatus(data.status);
                    setFindingsCount(data.findings_count ?? 0);
                    setStartedAt(data.started_at);
                    setCompletedAt(data.completed_at);
                }
            });

        // Subscribe to real-time changes
        const channel = supabase
            .channel(`scan:${scanId}`)
            .on(
                'postgres_changes',
                {
                    event: 'UPDATE',
                    schema: 'public',
                    table: 'scans',
                    filter: `id=eq.${scanId}`,
                },
                (payload) => {
                    const updated = payload.new as any;
                    setStatus(updated.status);
                    setFindingsCount(updated.findings_count ?? 0);
                    setStartedAt(updated.started_at);
                    setCompletedAt(updated.completed_at);

                    if (updated.status === 'completed' || updated.status === 'failed') {
                        onComplete?.(updated);
                    }
                }
            )
            .subscribe();

        return () => {
            supabase.removeChannel(channel);
        };
    }, [scanId]); // eslint-disable-line react-hooks/exhaustive-deps

    // Live elapsed timer for running scans
    useEffect(() => {
        if (status !== 'running' || !startedAt) {
            setElapsed(formatDuration(startedAt, completedAt));
            return;
        }
        const interval = setInterval(() => {
            setElapsed(formatDuration(startedAt, null));
        }, 1000);
        return () => clearInterval(interval);
    }, [status, startedAt, completedAt]);

    const cfg = statusConfig[status] ?? statusConfig.queued;

    return (
        <div className="flex items-center gap-3">
            {/* Status Badge */}
            <span
                className={`inline-flex items-center gap-1.5 px-2.5 py-1 rounded-full text-xs font-medium border ${cfg.color} ${cfg.animate ? 'animate-pulse' : ''}`}
            >
                {cfg.icon}
                {cfg.label}
            </span>

            {/* Duration */}
            {elapsed !== '—' && (
                <span className="text-xs text-muted-foreground font-mono">{elapsed}</span>
            )}

            {/* Finding count badge (live) */}
            {findingsCount > 0 && (
                <span className="inline-flex items-center gap-1 px-2 py-0.5 rounded-full text-xs font-medium bg-destructive/10 text-destructive border border-destructive/30">
                    <AlertTriangle className="h-3 w-3" />
                    {findingsCount} {findingsCount === 1 ? 'issue' : 'issues'}
                </span>
            )}
        </div>
    );
}
