'use client';

import { useFormState } from 'react-dom';
import { updateFindingStatus, assignFinding } from '@/lib/actions/findings';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { CheckCircle2, Clock, XCircle, AlertCircle, ShieldOff } from 'lucide-react';
import type { FindingWithDetails } from '@/types/database';

const STATUS_OPTIONS = [
    { value: 'open', label: 'Open', icon: AlertCircle, color: 'text-yellow-500' },
    { value: 'in_progress', label: 'In Progress', icon: Clock, color: 'text-blue-500' },
    { value: 'resolved', label: 'Resolved', icon: CheckCircle2, color: 'text-emerald-500' },
    { value: 'accepted_risk', label: 'Accepted Risk', icon: ShieldOff, color: 'text-purple-500' },
    { value: 'false_positive', label: 'False Positive', icon: XCircle, color: 'text-muted-foreground' },
];

export default function FindingTriagePanel({ finding }: { finding: FindingWithDetails }) {
    const [statusState, statusAction] = useFormState(updateFindingStatus, {});
    const currentStatus = STATUS_OPTIONS.find(s => s.value === finding.status);
    const Icon = currentStatus?.icon ?? AlertCircle;

    return (
        <Card className="glass-card border-border/50">
            <CardHeader><CardTitle className="text-sm">Triage</CardTitle></CardHeader>
            <CardContent className="space-y-4">
                {/* Current Status */}
                <div>
                    <p className="text-xs text-muted-foreground mb-2">Status</p>
                    <div className={`flex items-center gap-2 ${currentStatus?.color}`}>
                        <Icon className="h-4 w-4" />
                        <span className="text-sm font-medium capitalize">
                            {finding.status?.replace('_', ' ')}
                        </span>
                    </div>
                </div>

                {/* Status Update Form */}
                <form action={statusAction} className="space-y-2">
                    <input type="hidden" name="finding_id" value={finding.id} />
                    <select name="status" className="w-full h-9 px-3 rounded-md border border-border bg-background/50 text-sm">
                        {STATUS_OPTIONS.map(opt => (
                            <option key={opt.value} value={opt.value} selected={opt.value === finding.status}>
                                {opt.label}
                            </option>
                        ))}
                    </select>
                    <Button type="submit" size="sm" className="w-full">Update Status</Button>
                    {statusState.message && <p className="text-xs text-destructive">{statusState.message}</p>}
                </form>
            </CardContent>
        </Card>
    );
}
