import { getFindings } from '@/lib/actions/findings';
import { getUserPrimaryOrgId } from '@/lib/rbac';
import { DEMO_MODE } from '@/lib/demo';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { ShieldAlert, Bug, ArrowRight, Filter } from 'lucide-react';

const SEVERITY_CONFIG = {
    critical: { color: 'bg-red-500/10 text-red-400 border-red-500/20', dot: 'bg-red-500' },
    high: { color: 'bg-orange-500/10 text-orange-400 border-orange-500/20', dot: 'bg-orange-500' },
    medium: { color: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20', dot: 'bg-yellow-500' },
    low: { color: 'bg-blue-500/10 text-blue-400 border-blue-500/20', dot: 'bg-blue-500' },
    info: { color: 'bg-muted text-muted-foreground border-border', dot: 'bg-muted-foreground' },
};

export default async function FindingsPage({
    searchParams,
}: {
    searchParams?: { severity?: string; status?: string; category?: string };
}) {
    const orgId = DEMO_MODE ? 'demo-org-001' : await getUserPrimaryOrgId();
    const findings = await getFindings({
        severity: searchParams?.severity as any,
        status: searchParams?.status as any,
        category: searchParams?.category as any,
    });

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">Findings</h2>
                    <p className="text-muted-foreground mt-1">
                        All vulnerabilities and issues detected across your projects.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" className="bg-background/50">
                        <Filter className="h-4 w-4 mr-2" />
                        Filter
                    </Button>
                    <Button variant="outline" className="bg-background/50">
                        Export CSV
                    </Button>
                </div>
            </div>

            {/* Severity filter pills */}
            <div className="flex gap-2 flex-wrap">
                {['critical', 'high', 'medium', 'low', 'info'].map(sev => (
                    <Link key={sev} href={`/findings?severity=${sev}`}>
                        <Badge variant="outline"
                            className={`cursor-pointer capitalize hover:opacity-80 transition-opacity ${SEVERITY_CONFIG[sev as keyof typeof SEVERITY_CONFIG]?.color}`}>
                            <span className={`h-2 w-2 rounded-full mr-1.5 ${SEVERITY_CONFIG[sev as keyof typeof SEVERITY_CONFIG]?.dot}`} />
                            {sev}
                        </Badge>
                    </Link>
                ))}
                {searchParams?.severity && (
                    <Link href="/findings">
                        <Badge variant="outline" className="cursor-pointer">Clear filter ×</Badge>
                    </Link>
                )}
            </div>

            <Card className="glass-card border-border/50">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Bug className="h-5 w-5 text-primary" />
                        All Findings
                    </CardTitle>
                    <CardDescription>{findings.length} finding{findings.length !== 1 ? 's' : ''} found</CardDescription>
                </CardHeader>
                <CardContent>
                    {findings.length === 0 ? (
                        <div className="text-center py-16 text-muted-foreground">
                            <ShieldAlert className="h-16 w-16 mx-auto mb-4 opacity-10" />
                            <p className="text-lg font-medium">No findings yet</p>
                            <p className="text-sm mt-1">Run a scan to detect security issues.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {findings.map((finding: any) => {
                                const config = SEVERITY_CONFIG[finding.severity as keyof typeof SEVERITY_CONFIG];
                                return (
                                    <div key={finding.id} className="flex items-center justify-between p-4 rounded-lg bg-muted/30 border border-border/50 hover:bg-muted/50 transition-colors group">
                                        <div className="flex items-start gap-3 min-w-0">
                                            <span className={`h-2 w-2 rounded-full mt-2 shrink-0 ${config?.dot}`} />
                                            <div className="min-w-0">
                                                <p className="font-medium text-sm group-hover:text-primary transition-colors truncate">{finding.title}</p>
                                                <div className="flex items-center gap-2 mt-1 flex-wrap">
                                                    <Badge variant="outline" className={`text-xs capitalize ${config?.color}`}>
                                                        {finding.severity}
                                                    </Badge>
                                                    <Badge variant="outline" className="text-xs capitalize">
                                                        {finding.category}
                                                    </Badge>
                                                    <Badge variant="outline" className="text-xs capitalize">
                                                        {finding.status?.replace('_', ' ')}
                                                    </Badge>
                                                    {finding.projects?.name && (
                                                        <span className="text-xs text-muted-foreground">{finding.projects.name}</span>
                                                    )}
                                                    {finding.file_path && (
                                                        <span className="text-xs font-mono text-muted-foreground truncate max-w-[200px]">
                                                            {finding.file_path}{finding.line_start ? `:${finding.line_start}` : ''}
                                                        </span>
                                                    )}
                                                </div>
                                            </div>
                                        </div>
                                        <Button size="sm" variant="ghost" asChild className="shrink-0 ml-4">
                                            <Link href={`/findings/${finding.id}`}>
                                                <ArrowRight className="h-4 w-4" />
                                            </Link>
                                        </Button>
                                    </div>
                                );
                            })}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
