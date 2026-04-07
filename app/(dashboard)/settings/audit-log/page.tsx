import { getAuditLogs } from '@/lib/actions/organizations';
import { getUserPrimaryOrgId } from '@/lib/rbac';
import { DEMO_MODE } from '@/lib/demo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { ClipboardList, Shield } from 'lucide-react';

const ACTION_COLORS: Record<string, string> = {
    'scan.created': 'bg-primary/10 text-primary border-primary/20',
    'scan.completed': 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20',
    'scan.failed': 'bg-destructive/10 text-destructive border-destructive/20',
    'finding.status_changed': 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
    'org.member_invited': 'bg-blue-500/10 text-blue-400 border-blue-500/20',
    'project.created': 'bg-violet-500/10 text-violet-400 border-violet-500/20',
    'api_key.created': 'bg-orange-500/10 text-orange-400 border-orange-500/20',
};

function formatAction(action: string) {
    return action.replace('.', ': ').replace(/_/g, ' ');
}

export default async function AuditLogPage() {
    const orgId = DEMO_MODE ? 'demo-org-001' : await getUserPrimaryOrgId();
    const logs = orgId ? await getAuditLogs(orgId) : [];

    return (
        <div className="space-y-8 animate-fade-in">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">Audit Log</h2>
                <p className="text-muted-foreground mt-1">
                    Immutable record of all actions across your organization.
                </p>
            </div>

            <Card className="glass-card border-border/50">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <ClipboardList className="h-5 w-5 text-primary" />
                        Activity Log
                    </CardTitle>
                    <CardDescription>
                        Showing the {logs.length} most recent actions. Logs cannot be modified or deleted.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    {logs.length === 0 ? (
                        <div className="text-center py-12 text-muted-foreground">
                            <Shield className="h-12 w-12 mx-auto mb-4 opacity-20" />
                            <p>No audit events yet.</p>
                        </div>
                    ) : (
                        <div className="space-y-0 relative">
                            <div className="absolute left-[19px] top-2 bottom-6 w-[2px] bg-border/30" />
                            {logs.map((log: any, i: number) => (
                                <div key={log.id} className="flex gap-4 pb-6 last:pb-0 relative animate-fade-in"
                                    style={{ animationDelay: `${i * 30}ms` }}>
                                    <div className="relative z-10 h-10 w-10 rounded-full bg-muted border border-border flex items-center justify-center shrink-0">
                                        <Shield className="h-4 w-4 text-muted-foreground" />
                                    </div>
                                    <div className="pt-1 flex-1 min-w-0">
                                        <div className="flex items-center gap-2 flex-wrap">
                                            <Badge variant="outline"
                                                className={`text-xs capitalize ${ACTION_COLORS[log.action] ?? 'bg-muted text-muted-foreground'}`}>
                                                {formatAction(log.action)}
                                            </Badge>
                                            {(log.target_resource || log.resource_type) && (
                                                <span className="text-xs font-mono text-muted-foreground truncate max-w-[200px]">
                                                    {log.target_resource ?? log.resource_type}
                                                </span>
                                            )}
                                        </div>
                                        <div className="flex items-center gap-2 mt-1">
                                            <span className="text-xs text-muted-foreground">
                                                {log.profiles?.full_name ?? log.profiles?.email ?? 'System'}
                                            </span>
                                            <span className="text-xs text-muted-foreground/50">•</span>
                                            <span className="text-xs text-muted-foreground">
                                                {new Date(log.created_at).toLocaleString()}
                                            </span>
                                            {log.ip_address && (
                                                <>
                                                    <span className="text-xs text-muted-foreground/50">•</span>
                                                    <span className="text-xs font-mono text-muted-foreground/70">{log.ip_address}</span>
                                                </>
                                            )}
                                        </div>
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
