'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { FileText, Download, PieChart, TrendingUp, ShieldAlert, ShieldCheck, Zap, AlertTriangle } from 'lucide-react';
import { LineChart, Line, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend, PieChart as RePieChart, Pie, Cell } from 'recharts';
import { toast } from 'sonner';
import { getDemoStats, getDemoVulnerabilities } from '@/lib/demo';

const stats = getDemoStats();
const vulns = getDemoVulnerabilities();

const RISK_HISTORY = stats.trends.map(t => ({
    date: t.date,
    score: 100 - (t.critical * 8 + t.high * 4 + t.medium * 2 + t.low),
    critical: t.critical,
    high: t.high,
    medium: t.medium,
    low: t.low,
}));

const VULN_BREAKDOWN = [
    { name: 'Critical', value: vulns.filter(v => v.severity === 'critical').length, color: '#ef4444' },
    { name: 'High', value: vulns.filter(v => v.severity === 'high').length, color: '#f97316' },
    { name: 'Medium', value: vulns.filter(v => v.severity === 'medium').length, color: '#eab308' },
    { name: 'Low', value: vulns.filter(v => v.severity === 'low').length, color: '#3b82f6' },
];

function GenerateReportButton({ type }: { type: string }) {
    const handleGenerate = () => {
        toast.success(`${type.toUpperCase()} report generation queued (demo mode).`);
    };
    return (
        <Button size="sm" variant="outline" onClick={handleGenerate}>
            <Download className="h-4 w-4 mr-1" /> Export
        </Button>
    );
}

function exportJson() {
    const data = {
        generated_at: new Date().toISOString(),
        summary: {
            total_vulnerabilities: vulns.length,
            critical: VULN_BREAKDOWN[0].value,
            high: VULN_BREAKDOWN[1].value,
            medium: VULN_BREAKDOWN[2].value,
            low: VULN_BREAKDOWN[3].value,
            security_score: stats.securityScore,
        },
        vulnerabilities: vulns,
        trends: stats.trends,
    };
    const blob = new Blob([JSON.stringify(data, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `silentops-report-${Date.now()}.json`;
    a.click();
    URL.revokeObjectURL(url);
    toast.success('Report exported as JSON.');
}

export default function ReportsPage() {
    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">Reports & Risk Analysis</h2>
                    <p className="text-muted-foreground mt-1">
                        Executive summaries and detailed security insights.
                    </p>
                </div>
                <Button onClick={exportJson} className="glow-sm">
                    <Download className="mr-2 h-4 w-4" /> Export JSON Report
                </Button>
            </div>

            {/* KPI Row */}
            <div className="grid gap-4 md:grid-cols-4">
                {[
                    { label: 'Critical', count: VULN_BREAKDOWN[0].value, icon: ShieldAlert, color: 'text-destructive', border: 'border-destructive/20' },
                    { label: 'High', count: VULN_BREAKDOWN[1].value, icon: AlertTriangle, color: 'text-orange-500', border: 'border-orange-500/20' },
                    { label: 'Medium', count: VULN_BREAKDOWN[2].value, icon: Zap, color: 'text-yellow-500', border: 'border-yellow-500/20' },
                    { label: 'Security Score', count: `${stats.securityScore}%`, icon: ShieldCheck, color: 'text-emerald-500', border: 'border-emerald-500/20' },
                ].map(item => (
                    <Card key={item.label} className={`glass-card ${item.border}`}>
                        <CardContent className="p-6 flex items-center gap-4">
                            <item.icon className={`h-8 w-8 ${item.color}`} />
                            <div>
                                <div className={`text-3xl font-bold ${item.color}`}>{item.count}</div>
                                <p className="text-xs text-muted-foreground">{item.label}</p>
                            </div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                {/* Risk Score Trend */}
                <Card className="glass-card border-border/50 md:col-span-2">
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <TrendingUp className="h-5 w-5 text-primary" />
                            <CardTitle>Risk Score Trend</CardTitle>
                        </div>
                        <CardDescription>
                            7-day security score progression and vulnerability trend by severity.
                        </CardDescription>
                    </CardHeader>
                    <CardContent className="h-[280px]">
                        <ResponsiveContainer width="100%" height="100%">
                            <LineChart data={RISK_HISTORY}>
                                <CartesianGrid strokeDasharray="3 3" className="stroke-muted/20" />
                                <XAxis dataKey="date" className="text-xs" tickLine={false} axisLine={false} />
                                <YAxis className="text-xs" tickLine={false} axisLine={false} />
                                <Tooltip
                                    contentStyle={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                                    itemStyle={{ color: 'hsl(var(--foreground))' }}
                                />
                                <Legend />
                                <Line type="monotone" dataKey="score" name="Security Score" stroke="hsl(var(--primary))" strokeWidth={2} dot={{ r: 4 }} />
                                <Line type="monotone" dataKey="critical" name="Critical" stroke="#ef4444" strokeWidth={1.5} strokeDasharray="5 5" dot={false} />
                                <Line type="monotone" dataKey="high" name="High" stroke="#f97316" strokeWidth={1.5} strokeDasharray="5 5" dot={false} />
                            </LineChart>
                        </ResponsiveContainer>
                    </CardContent>
                </Card>

                {/* Vuln Breakdown */}
                <Card className="glass-card border-border/50">
                    <CardHeader>
                        <div className="flex items-center gap-2">
                            <PieChart className="h-5 w-5 text-purple-500" />
                            <CardTitle>Vulnerability Breakdown</CardTitle>
                        </div>
                        <CardDescription>Distribution by severity across all scans.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="flex items-center justify-between">
                            <div className="h-[180px] w-[180px]">
                                <ResponsiveContainer width="100%" height="100%">
                                    <RePieChart>
                                        <Pie data={VULN_BREAKDOWN} cx="50%" cy="50%" innerRadius={50} outerRadius={80} dataKey="value" paddingAngle={3}>
                                            {VULN_BREAKDOWN.map((entry, index) => (
                                                <Cell key={index} fill={entry.color} />
                                            ))}
                                        </Pie>
                                        <Tooltip
                                            contentStyle={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                                        />
                                    </RePieChart>
                                </ResponsiveContainer>
                            </div>
                            <div className="space-y-3 flex-1 ml-4">
                                {VULN_BREAKDOWN.map(item => (
                                    <div key={item.name} className="flex items-center justify-between">
                                        <div className="flex items-center gap-2">
                                            <div className="h-3 w-3 rounded-full" style={{ backgroundColor: item.color }} />
                                            <span className="text-sm">{item.name}</span>
                                        </div>
                                        <span className="font-mono font-bold text-sm">{item.value}</span>
                                    </div>
                                ))}
                            </div>
                        </div>
                    </CardContent>
                </Card>

                {/* Top Vulnerabilities List */}
                <Card className="glass-card border-border/50">
                    <CardHeader>
                        <CardTitle>Top Findings</CardTitle>
                        <CardDescription>Critical and high severity issues requiring attention.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        {vulns.filter(v => v.severity === 'critical' || v.severity === 'high').map(v => (
                            <div key={v.id} className={`p-3 rounded-lg border text-sm ${
                                v.severity === 'critical'
                                    ? 'border-destructive/30 bg-destructive/5'
                                    : 'border-orange-500/30 bg-orange-500/5'
                            }`}>
                                <div className="flex items-center justify-between mb-1">
                                    <span className="font-semibold">{v.title}</span>
                                    <span className={`text-xs font-mono px-2 py-0.5 rounded-full capitalize ${
                                        v.severity === 'critical' ? 'bg-destructive/20 text-destructive' : 'bg-orange-500/20 text-orange-400'
                                    }`}>{v.severity}</span>
                                </div>
                                <p className="text-xs text-muted-foreground font-mono">{v.file}{v.line > 0 ? `:${v.line}` : ''}</p>
                                <p className="text-xs text-muted-foreground mt-1">{v.description}</p>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            </div>

            {/* Compliance Cards */}
            <div className="grid gap-6 md:grid-cols-2">
                <Card className="glass-card border-border/50">
                    <CardHeader>
                        <CardTitle>Compliance Reports</CardTitle>
                        <CardDescription>Audit-ready documents for standards bodies.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        {[
                            { name: 'OWASP Top 10', desc: 'Compliance status against OWASP standards.', score: 78 },
                            { name: 'ISO 27001', desc: 'Security controls verification report.', score: 85 },
                            { name: 'SOC 2 Type II', desc: 'Service organization control audit.', score: 90 },
                        ].map(c => (
                            <div key={c.name} className="flex items-center gap-4 p-3 rounded-lg bg-muted/30">
                                <div className="flex-1">
                                    <h4 className="font-semibold text-sm">{c.name}</h4>
                                    <p className="text-xs text-muted-foreground">{c.desc}</p>
                                    <div className="w-full bg-secondary h-1.5 rounded-full mt-2">
                                        <div
                                            className="h-full bg-primary rounded-full"
                                            style={{ width: `${c.score}%` }}
                                        />
                                    </div>
                                </div>
                                <div className="text-right">
                                    <div className="font-bold text-primary">{c.score}%</div>
                                    <GenerateReportButton type={c.name} />
                                </div>
                            </div>
                        ))}
                    </CardContent>
                </Card>

                <Card className="glass-card border-border/50">
                    <CardHeader>
                        <CardTitle>Remediation Priorities</CardTitle>
                        <CardDescription>Recommended fixes ordered by business impact.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-3">
                        {vulns.map((v, i) => (
                            <div key={v.id} className="flex gap-3 p-3 rounded-lg bg-muted/30">
                                <div className="flex-shrink-0 w-6 h-6 rounded-full bg-primary/10 text-primary text-xs font-bold flex items-center justify-center">
                                    {i + 1}
                                </div>
                                <div>
                                    <p className="font-medium text-sm">{v.title}</p>
                                    <p className="text-xs text-muted-foreground mt-0.5">
                                        <span className="text-primary">Fix:</span> {v.remediation}
                                    </p>
                                </div>
                            </div>
                        ))}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
