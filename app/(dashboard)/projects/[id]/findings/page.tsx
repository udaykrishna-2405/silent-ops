import { getFindings } from '@/lib/actions/findings';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { AlertTriangle, Bug, CheckCircle, ArrowRight } from 'lucide-react';
import Link from 'next/link';

const severityColor: Record<string, string> = {
    critical: 'bg-red-500/10 text-red-400 border-red-500/30',
    high: 'bg-orange-500/10 text-orange-400 border-orange-500/30',
    medium: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/30',
    low: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
    info: 'bg-muted text-muted-foreground border-border',
};

const statusColor: Record<string, string> = {
    open: 'bg-destructive/10 text-destructive border-destructive/30',
    in_progress: 'bg-blue-500/10 text-blue-400 border-blue-500/30',
    resolved: 'bg-emerald-500/10 text-emerald-400 border-emerald-500/30',
    false_positive: 'bg-muted text-muted-foreground border-border',
    accepted_risk: 'bg-purple-500/10 text-purple-400 border-purple-500/30',
};

export default async function ProjectFindingsPage({ params }: { params: { id: string } }) {
    const projectId = params.id;
    const findings = await getFindings({ project_id: projectId });

    const openFindings = findings.filter((f: any) => f.status === 'open');
    const criticalCount = findings.filter((f: any) => f.severity === 'critical').length;
    const highCount = findings.filter((f: any) => f.severity === 'high').length;

    return (
        <div className="space-y-6">
            {/* Stats row */}
            <div className="grid grid-cols-2 md:grid-cols-4 gap-4">
                <Card className="glass-card border-border/50">
                    <CardContent className="p-4">
                        <p className="text-xs text-muted-foreground">Total</p>
                        <p className="text-2xl font-bold">{findings.length}</p>
                    </CardContent>
                </Card>
                <Card className="glass-card border-destructive/20">
                    <CardContent className="p-4">
                        <p className="text-xs text-muted-foreground">Critical</p>
                        <p className="text-2xl font-bold text-destructive">{criticalCount}</p>
                    </CardContent>
                </Card>
                <Card className="glass-card border-orange-500/20">
                    <CardContent className="p-4">
                        <p className="text-xs text-muted-foreground">High</p>
                        <p className="text-2xl font-bold text-orange-400">{highCount}</p>
                    </CardContent>
                </Card>
                <Card className="glass-card border-emerald-500/20">
                    <CardContent className="p-4">
                        <p className="text-xs text-muted-foreground">Open</p>
                        <p className="text-2xl font-bold text-emerald-400">{openFindings.length}</p>
                    </CardContent>
                </Card>
            </div>

            {/* Finding list */}
            <Card className="glass-card border-border/50">
                <CardHeader>
                    <CardTitle>All Findings</CardTitle>
                    <CardDescription>Security findings across all scans for this project.</CardDescription>
                </CardHeader>
                <CardContent>
                    {findings.length === 0 ? (
                        <div className="flex flex-col items-center py-12 gap-3 text-muted-foreground">
                            <CheckCircle className="h-10 w-10 text-emerald-500 opacity-40" />
                            <p className="text-sm font-medium">No findings yet</p>
                            <p className="text-xs">Run a scan to detect security issues.</p>
                        </div>
                    ) : (
                        <div className="space-y-2">
                            {findings.map((finding: any) => (
                                <div
                                    key={finding.id}
                                    className="flex items-center gap-4 p-3 rounded-lg bg-muted/30 border border-border/50 hover:bg-muted/50 transition-colors group"
                                >
                                    <Bug className="h-4 w-4 text-muted-foreground shrink-0" />
                                    <div className="flex-1 min-w-0">
                                        <p className="font-medium text-sm truncate">{finding.title}</p>
                                        {finding.file_path && (
                                            <p className="text-xs text-muted-foreground font-mono truncate mt-0.5">
                                                {finding.file_path}{finding.line_start ? `:${finding.line_start}` : ''}
                                            </p>
                                        )}
                                    </div>
                                    <div className="flex items-center gap-2 shrink-0">
                                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-bold uppercase border ${severityColor[finding.severity] ?? ''}`}>
                                            {finding.severity}
                                        </span>
                                        <span className={`inline-flex items-center px-2 py-0.5 rounded text-[10px] font-medium border ${statusColor[finding.status] ?? ''}`}>
                                            {finding.status?.replace('_', ' ')}
                                        </span>
                                        <Button asChild size="sm" variant="ghost" className="h-7 px-2 opacity-0 group-hover:opacity-100 transition-opacity">
                                            <Link href={`/findings/${finding.id}`}>
                                                <ArrowRight className="h-3.5 w-3.5" />
                                            </Link>
                                        </Button>
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
