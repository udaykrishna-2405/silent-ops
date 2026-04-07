'use client';

import { CheckCircle, XCircle, Clock, Loader2, Play, Shield } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { formatDistanceToNow } from 'date-fns';

export interface RecentScanItem {
    id: string;
    type: string;
    status: 'queued' | 'running' | 'completed' | 'failed' | 'cancelled';
    project_name: string;
    project_id: string;
    findings_count?: number;
    created_at: string;
    completed_at?: string | null;
}

interface RecentScansFeedProps {
    scans: RecentScanItem[];
}

const statusMeta: Record<string, { icon: React.ReactNode; color: string; ringColor: string }> = {
    completed: {
        icon: <CheckCircle className="h-4 w-4" />,
        color: 'text-emerald-400',
        ringColor: 'bg-emerald-500/10 border-emerald-500/30',
    },
    failed: {
        icon: <XCircle className="h-4 w-4" />,
        color: 'text-destructive',
        ringColor: 'bg-destructive/10 border-destructive/30',
    },
    running: {
        icon: <Loader2 className="h-4 w-4 animate-spin" />,
        color: 'text-blue-400',
        ringColor: 'bg-blue-500/10 border-blue-500/30',
    },
    queued: {
        icon: <Clock className="h-4 w-4" />,
        color: 'text-muted-foreground',
        ringColor: 'bg-muted border-border',
    },
    cancelled: {
        icon: <XCircle className="h-4 w-4" />,
        color: 'text-muted-foreground',
        ringColor: 'bg-muted border-border',
    },
};

const typeColors: Record<string, string> = {
    sast: 'bg-blue-500/10 text-blue-400',
    dast: 'bg-red-500/10 text-red-400',
    api: 'bg-green-500/10 text-green-400',
    e2e: 'bg-purple-500/10 text-purple-400',
    mobile: 'bg-orange-500/10 text-orange-400',
    visual: 'bg-pink-500/10 text-pink-400',
    performance: 'bg-yellow-500/10 text-yellow-400',
};

function ScanTypeChip({ type }: { type: string }) {
    const color = typeColors[type.toLowerCase()] ?? 'bg-muted text-muted-foreground';
    return (
        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase tracking-wider ${color}`}>
            {type.toUpperCase()}
        </span>
    );
}

export function RecentScansFeed({ scans }: RecentScansFeedProps) {
    if (!scans.length) {
        return (
            <div className="flex flex-col items-center justify-center py-10 text-muted-foreground gap-3">
                <Shield className="h-10 w-10 opacity-20" />
                <p className="text-sm">No scans yet. Start your first scan!</p>
            </div>
        );
    }

    return (
        <div className="space-y-0 relative">
            {/* Vertical connector line */}
            <div className="absolute left-5 top-5 bottom-5 w-px bg-border/40" />

            {scans.map((scan, i) => {
                const meta = statusMeta[scan.status] ?? statusMeta.queued;
                let timeLabel = '';
                try {
                    timeLabel = formatDistanceToNow(new Date(scan.created_at), { addSuffix: true });
                } catch {
                    timeLabel = scan.created_at;
                }

                return (
                    <div
                        key={scan.id}
                        className="flex gap-4 pb-6 last:pb-0 relative"
                        style={{ animationDelay: `${i * 60}ms` }}
                    >
                        {/* Status dot */}
                        <div
                            className={`relative z-10 h-10 w-10 rounded-full border flex items-center justify-center shrink-0 ${meta.ringColor} ${meta.color}`}
                        >
                            {meta.icon}
                        </div>

                        {/* Content */}
                        <div className="flex-1 min-w-0 pt-1">
                            <div className="flex items-center gap-2 flex-wrap">
                                <ScanTypeChip type={scan.type} />
                                <Link
                                    href={`/projects/${scan.project_id}`}
                                    className="text-sm font-semibold hover:text-primary transition-colors truncate"
                                >
                                    {scan.project_name}
                                </Link>
                            </div>
                            <div className="flex items-center gap-3 mt-0.5">
                                <span className="text-xs text-muted-foreground">{timeLabel}</span>
                                {scan.status === 'completed' && scan.findings_count !== undefined && (
                                    <span className={`text-xs font-medium ${scan.findings_count > 0 ? 'text-destructive' : 'text-emerald-400'}`}>
                                        {scan.findings_count > 0 ? `${scan.findings_count} issues` : 'Clean'}
                                    </span>
                                )}
                            </div>
                        </div>
                    </div>
                );
            })}
        </div>
    );
}
