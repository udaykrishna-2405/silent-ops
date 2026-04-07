import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from '@/components/ui/table';
import { Badge } from '@/components/ui/badge';
import { ScrollText, ShieldCheck, LogIn, FileText, Plus, Play, Settings } from 'lucide-react';
import { DEMO_MODE, getDemoAuditLogs } from '@/lib/demo';
import { createClient } from '@/lib/supabase/server';

const ACTION_CONFIG: Record<string, { label: string; variant: 'default' | 'secondary' | 'destructive' | 'outline' }> = {
    SCAN_STARTED: { label: 'Scan Started', variant: 'default' },
    SCAN_COMPLETED: { label: 'Scan Completed', variant: 'default' },
    VULNERABILITY_FOUND: { label: 'Vulnerability Found', variant: 'destructive' },
    REPORT_GENERATED: { label: 'Report Generated', variant: 'secondary' },
    PROJECT_CREATED: { label: 'Project Created', variant: 'secondary' },
    USER_LOGIN: { label: 'User Login', variant: 'outline' },
    API_TEST_CREATED: { label: 'API Test Created', variant: 'outline' },
    SETTINGS_UPDATED: { label: 'Settings Updated', variant: 'outline' },
};

async function getAuditLogs() {
    if (DEMO_MODE) {
        return getDemoAuditLogs();
    }

    const supabase = createClient();
    const { data, error } = await supabase
        .from('audit_logs')
        .select(`
            *,
            profiles (full_name, email)
        `)
        .order('created_at', { ascending: false })
        .limit(50);

    return data || [];
}

export default async function AuditPage() {
    const logs = await getAuditLogs();

    const stats = {
        total: logs.length,
        vulnerabilities: logs.filter((l: any) => l.action === 'VULNERABILITY_FOUND').length,
        scans: logs.filter((l: any) => l.action?.includes('SCAN')).length,
    };

    return (
        <div className="space-y-8 animate-fade-in">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">Audit Logs</h2>
                <p className="text-muted-foreground mt-1">
                    Track all sensitive actions within your organization.
                </p>
            </div>

            {/* Stats Row */}
            <div className="grid gap-4 md:grid-cols-3">
                <Card className="glass-card">
                    <CardContent className="p-6">
                        <div className="text-2xl font-bold">{stats.total}</div>
                        <p className="text-sm text-muted-foreground mt-1">Total Events</p>
                    </CardContent>
                </Card>
                <Card className="glass-card">
                    <CardContent className="p-6">
                        <div className="text-2xl font-bold text-destructive">{stats.vulnerabilities}</div>
                        <p className="text-sm text-muted-foreground mt-1">Vulnerability Events</p>
                    </CardContent>
                </Card>
                <Card className="glass-card">
                    <CardContent className="p-6">
                        <div className="text-2xl font-bold text-primary">{stats.scans}</div>
                        <p className="text-sm text-muted-foreground mt-1">Scan Events</p>
                    </CardContent>
                </Card>
            </div>

            {/* Log Table */}
            <Card className="glass-card border-border/50">
                <CardHeader>
                    <div className="flex items-center gap-2">
                        <ScrollText className="h-5 w-5 text-primary" />
                        <CardTitle>Activity History</CardTitle>
                    </div>
                    <CardDescription>
                        Latest {logs.length} events across your organization.
                    </CardDescription>
                </CardHeader>
                <CardContent>
                    <Table>
                        <TableHeader>
                            <TableRow className="hover:bg-transparent">
                                <TableHead>Action</TableHead>
                                <TableHead>User</TableHead>
                                <TableHead>Target Resource</TableHead>
                                <TableHead>Date</TableHead>
                            </TableRow>
                        </TableHeader>
                        <TableBody>
                            {logs.length === 0 ? (
                                <TableRow>
                                    <TableCell colSpan={4} className="text-center h-24 text-muted-foreground">
                                        No audit logs found.
                                    </TableCell>
                                </TableRow>
                            ) : logs.map((log: any) => {
                                const cfg = ACTION_CONFIG[log.action] ?? { label: log.action, variant: 'outline' as const };
                                return (
                                    <TableRow key={log.id} className="hover:bg-muted/30">
                                        <TableCell>
                                            <Badge variant={cfg.variant}>{cfg.label}</Badge>
                                        </TableCell>
                                        <TableCell>
                                            <div className="flex flex-col">
                                                <span className="font-medium">{log.profiles?.full_name || 'Unknown'}</span>
                                                <span className="text-xs text-muted-foreground">{log.profiles?.email}</span>
                                            </div>
                                        </TableCell>
                                        <TableCell className="font-mono text-xs text-muted-foreground">
                                            {log.target_resource || '—'}
                                        </TableCell>
                                        <TableCell className="text-muted-foreground text-sm">
                                            {new Date(log.created_at).toLocaleString()}
                                        </TableCell>
                                    </TableRow>
                                );
                            })}
                        </TableBody>
                    </Table>
                </CardContent>
            </Card>
        </div>
    );
}
