import { getProjectById } from '@/lib/actions/projects';
import { getProjectScans } from '@/lib/actions/scans';
import { getFindings } from '@/lib/actions/findings';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import { ArrowLeft, Clock, AlertTriangle, CheckCircle, Activity, Github, Globe, Archive } from 'lucide-react';
import Link from 'next/link';
import { redirect } from 'next/navigation';
import { RiskScoreGauge } from '@/components/dashboard/risk-score-gauge';
import { SeverityBreakdown } from '@/components/dashboard/severity-breakdown';

const statusColor: Record<string, string> = {
    completed: 'bg-emerald-500/10 text-emerald-500',
    failed: 'bg-destructive/10 text-destructive',
    running: 'bg-blue-500/10 text-blue-500',
    queued: 'bg-yellow-500/10 text-yellow-500',
    cancelled: 'bg-muted text-muted-foreground',
};

export default async function ProjectDetailsPage({ params }: { params: { id: string } }) {
    const projectId = params.id;
    const project = await getProjectById(projectId);

    if (!project) redirect('/projects');

    // Fetch data in parallel
    const [scans, findings] = await Promise.all([
        getProjectScans(projectId),
        getFindings({ project_id: projectId, status: 'open' })
    ]);

    const latestScan = scans[0];
    const openFindingsCount = findings.length;

    const breakdown = {
        critical: findings.filter((f: any) => f.severity === 'critical').length,
        high: findings.filter((f: any) => f.severity === 'high').length,
        medium: findings.filter((f: any) => f.severity === 'medium').length,
        low: findings.filter((f: any) => f.severity === 'low').length,
        info: findings.filter((f: any) => f.severity === 'info').length,
    };

    return (
        <div className="space-y-6 animate-fade-in">
            {/* Header */}
            <div className="flex items-center gap-4">
                <Button variant="ghost" size="icon" asChild className="shrink-0 hover:bg-muted/50">
                    <Link href="/projects"><ArrowLeft className="h-4 w-4" /></Link>
                </Button>
                <div className="flex-1 min-w-0">
                    <div className="flex items-center gap-3">
                        <h2 className="text-2xl font-bold tracking-tight truncate">{project.name}</h2>
                        <Badge variant="outline" className="capitalize shrink-0">{project.type}</Badge>
                    </div>
                    {project.description && (
                        <p className="text-muted-foreground text-sm truncate mt-0.5">{project.description}</p>
                    )}
                </div>
                <div className="flex items-center gap-2 shrink-0">
                    <Button variant="outline" asChild>
                        <Link href={`/projects/${projectId}/settings`}>Settings</Link>
                    </Button>
                    <Button className="glow-sm" asChild>
                        <Link href="/sast">Run Scan</Link>
                    </Button>
                </div>
            </div>

            {/* Nav Tabs */}
            <div className="flex border-b border-border/50">
                <Link href={`/projects/${projectId}`} className="px-4 py-2 border-b-2 border-primary font-medium text-sm text-foreground">Overview</Link>
                <Link href={`/projects/${projectId}/findings`} className="px-4 py-2 border-b-2 border-transparent hover:border-border font-medium text-sm text-muted-foreground hover:text-foreground transition-colors">Findings</Link>
                <Link href={`/projects/${projectId}/sources`} className="px-4 py-2 border-b-2 border-transparent hover:border-border font-medium text-sm text-muted-foreground hover:text-foreground transition-colors">Sources</Link>
                <Link href={`/projects/${projectId}/settings`} className="px-4 py-2 border-b-2 border-transparent hover:border-border font-medium text-sm text-muted-foreground hover:text-foreground transition-colors">Settings</Link>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {/* Risk Score */}
                <Card className="glass-card border-border/50 flex flex-col items-center justify-center py-6">
                    <RiskScoreGauge score={project.risk_score ?? 0} size={140} label="Project Risk" />
                </Card>

                {/* Severity Breakdown */}
                <Card className="glass-card border-border/50">
                    <CardHeader className="pb-2">
                        <CardTitle className="text-sm font-medium">Open Findings</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <SeverityBreakdown data={breakdown} />
                    </CardContent>
                </Card>

                {/* Quick Stats */}
                <div className="space-y-4">
                    <Card className="glass-card border-border/50 h-[calc(50%-8px)]">
                        <CardHeader className="pb-2">
                            <CardTitle className="text-sm font-medium text-muted-foreground">Total Scans</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="text-3xl font-bold">{scans.length}</div>
                        </CardContent>
                    </Card>
                    <Card className="glass-card border-border/50 h-[calc(50%-8px)]">
                        <CardHeader className="pb-2 flex flex-row items-center justify-between space-y-0">
                            <CardTitle className="text-sm font-medium text-muted-foreground">Last Scanned</CardTitle>
                            <Clock className="h-4 w-4 text-muted-foreground" />
                        </CardHeader>
                        <CardContent>
                            <div className="text-xl font-bold truncate">
                                {latestScan ? new Date(latestScan.created_at).toLocaleDateString() : 'Never'}
                            </div>
                        </CardContent>
                    </Card>
                </div>
            </div>

            {/* Recent Scans */}
            <Card className="glass-card border-border/50">
                <CardHeader className="flex flex-row items-center justify-between">
                    <div>
                        <CardTitle>Recent Scans</CardTitle>
                        <CardDescription>Latest security assessments for this project</CardDescription>
                    </div>
                </CardHeader>
                <CardContent>
                    {scans.length === 0 ? (
                        <div className="text-center py-8 text-muted-foreground text-sm">
                            No scans have been run yet.
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {scans.slice(0, 5).map(scan => (
                                <div key={scan.id} className="flex items-center justify-between p-3 rounded-lg bg-muted/30 border border-border/50 group hover:bg-muted/50 transition-colors">
                                    <div className="flex items-center gap-3">
                                        <div className={`p-1.5 rounded-full ${statusColor[scan.status] ?? statusColor.cancelled}`}>
                                            {scan.status === 'completed' ? <CheckCircle className="h-4 w-4" /> :
                                                scan.status === 'failed' ? <AlertTriangle className="h-4 w-4" /> :
                                                    <Activity className="h-4 w-4 animate-pulse" />}
                                        </div>
                                        <div>
                                            <p className="text-sm font-medium capitalize">{scan.scan_types?.join(', ')} Scan</p>
                                            <p className="text-[10px] text-muted-foreground">
                                                {new Date(scan.created_at).toLocaleString()} • {scan.trigger}
                                            </p>
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-4">
                                        {(scan.findings_count || 0) > 0 && (
                                            <Badge variant="destructive" className="h-5 text-[10px] px-1.5">
                                                {scan.findings_count} findings
                                            </Badge>
                                        )}
                                        <Button variant="ghost" size="sm" className="h-7 text-xs opacity-0 group-hover:opacity-100 transition-opacity" asChild>
                                            <Link href={`/${scan.scan_types?.[0] ?? 'sast'}/${scan.id}`}>View Report</Link>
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
