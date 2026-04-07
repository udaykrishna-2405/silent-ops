'use client';

import type { DashboardStats } from '@/lib/db/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Activity, ShieldAlert, ShieldCheck, Zap, ArrowRight, TrendingUp } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { RiskScoreGauge } from '@/components/dashboard/risk-score-gauge';
import { SeverityBreakdown } from '@/components/dashboard/severity-breakdown';
import { FindingTrendChart } from '@/components/dashboard/finding-trend-chart';
import { RecentScansFeed } from '@/components/dashboard/recent-scans-feed';

interface ExtendedStats extends DashboardStats {
    riskScore?: number;
    severityBreakdown?: {
        critical: number;
        high: number;
        medium: number;
        low: number;
        info: number;
    };
    recentScans?: any[];
}

interface DashboardClientProps {
    stats: ExtendedStats | null;
    user: any;
}

export function DashboardClient({ stats, user }: DashboardClientProps) {
    const displayName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User';

    const kpiCards = [
        {
            title: 'Total Projects',
            value: stats?.totalProjects ?? 0,
            color: 'text-primary border-primary/20 hover:border-primary/50',
            gradient: 'from-primary/10',
            icon: <ShieldCheck className="h-4 w-4 text-primary" />,
        },
        {
            title: 'Active Scans',
            value: stats?.activeScans ?? 0,
            color: 'text-blue-400 border-blue-500/20 hover:border-blue-500/50',
            gradient: 'from-blue-500/10',
            icon: <div className="h-4 w-4 rounded-full bg-blue-500/20 flex items-center justify-center">
                <div className="h-2 w-2 rounded-full bg-blue-400 animate-pulse" />
            </div>,
        },
        {
            title: 'Open Findings',
            value: stats?.totalVulnerabilities ?? 0,
            color: 'text-destructive border-destructive/20 hover:border-destructive/50',
            gradient: 'from-destructive/10',
            icon: <ShieldAlert className="h-4 w-4 text-destructive" />,
        },
        {
            title: 'Security Score',
            value: `${stats?.securityScore ?? 0}%`,
            color: 'text-emerald-400 border-emerald-500/20 hover:border-emerald-500/50',
            gradient: 'from-emerald-500/10',
            icon: <Zap className="h-4 w-4 text-emerald-400" />,
        },
    ];

    return (
        <div className="space-y-8 animate-fade-in">
            {/* Header */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-primary via-cyan-400 to-primary w-fit">
                        Security Overview
                    </h2>
                    <p className="text-muted-foreground mt-1">
                        Welcome back, <span className="text-foreground font-medium">{displayName}</span>. Here's your security posture.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" className="bg-background/50 border-primary/20 hover:bg-primary/10 hover:text-primary" asChild>
                        <Link href="/reports"><TrendingUp className="h-4 w-4 mr-2" />Reports</Link>
                    </Button>
                    <Button className="glow-sm" asChild>
                        <Link href="/sast">Run Scan</Link>
                    </Button>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                {kpiCards.map(card => (
                    <Card key={card.title} className={`glass-card relative overflow-hidden group ${card.color} transition-colors`}>
                        <div className={`absolute inset-0 bg-gradient-to-br ${card.gradient} to-transparent opacity-0 group-hover:opacity-100 transition-opacity`} />
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="text-sm font-medium text-muted-foreground">{card.title}</CardTitle>
                            {card.icon}
                        </CardHeader>
                        <CardContent>
                            <div className={`text-3xl font-bold ${card.color.split(' ')[0]}`}>{card.value}</div>
                        </CardContent>
                    </Card>
                ))}
            </div>

            {/* Risk Gauge + Severity Breakdown */}
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
                {/* Risk Score Gauge */}
                <Card className="col-span-2 glass-card border-border/50">
                    <CardHeader>
                        <CardTitle>Organization Risk Score</CardTitle>
                        <CardDescription>Weighted severity score (0 = clean, 100 = critical)</CardDescription>
                    </CardHeader>
                    <CardContent className="flex justify-center pb-6">
                        <RiskScoreGauge score={stats?.riskScore ?? 0} size={180} label="Risk Score" />
                    </CardContent>
                </Card>

                {/* Severity Breakdown */}
                <Card className="col-span-2 glass-card border-border/50">
                    <CardHeader>
                        <CardTitle>Open Finding Severity</CardTitle>
                        <CardDescription>Distribution of open issues by severity</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <SeverityBreakdown
                            data={stats?.severityBreakdown ?? { critical: 0, high: 0, medium: 0, low: 0, info: 0 }}
                        />
                    </CardContent>
                </Card>

                {/* Finding Trend Chart */}
                <Card className="col-span-3 glass-card border-border/50">
                    <CardHeader>
                        <CardTitle>Vulnerability Trend</CardTitle>
                        <CardDescription>7-day history of open findings by severity</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[240px]">
                        <FindingTrendChart data={stats?.trends ?? []} days={7} />
                    </CardContent>
                </Card>
            </div>

            {/* Recent Scans Feed */}
            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
                <Card className="col-span-4 glass-card border-border/50">
                    <CardHeader className="flex flex-row items-center justify-between">
                        <div>
                            <CardTitle>Recent Scans</CardTitle>
                            <CardDescription>Latest security scan results across your organization</CardDescription>
                        </div>
                        <Button variant="ghost" size="sm" asChild className="text-xs">
                            <Link href="/sast">View all <ArrowRight className="h-3.5 w-3.5 ml-1" /></Link>
                        </Button>
                    </CardHeader>
                    <CardContent>
                        <RecentScansFeed scans={stats?.recentScans ?? []} />
                    </CardContent>
                </Card>

                {/* Quick Actions */}
                <Card className="col-span-3 glass-card border-border/50">
                    <CardHeader>
                        <CardTitle>Quick Actions</CardTitle>
                        <CardDescription>Jump to common security tasks</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-2">
                        {[
                            { href: '/sast', label: 'Start SAST Scan', desc: 'Static code analysis', color: 'text-primary bg-primary/10 hover:bg-primary/20' },
                            { href: '/dast', label: 'Start DAST Scan', desc: 'Dynamic vulnerability scan', color: 'text-red-400 bg-destructive/10 hover:bg-destructive/20' },
                            { href: '/findings', label: 'Review Findings', desc: 'Triage open vulnerabilities', color: 'text-orange-400 bg-orange-500/10 hover:bg-orange-500/20' },
                            { href: '/reports', label: 'Generate Report', desc: 'PDF, SARIF, JSON, CSV', color: 'text-violet-400 bg-violet-500/10 hover:bg-violet-500/20' },
                            { href: '/scheduling', label: 'Schedule Scans', desc: 'Automate recurring scans', color: 'text-cyan-400 bg-cyan-500/10 hover:bg-cyan-500/20' },
                            { href: '/settings/api-keys', label: 'Manage API Keys', desc: 'CI/CD integration keys', color: 'text-emerald-400 bg-emerald-500/10 hover:bg-emerald-500/20' },
                        ].map(action => (
                            <Link key={action.href} href={action.href}>
                                <div className={`flex items-center gap-3 p-2.5 rounded-lg transition-colors cursor-pointer group ${action.color}`}>
                                    <div className="flex-1 min-w-0">
                                        <p className="text-sm font-medium">{action.label}</p>
                                        <p className="text-xs opacity-70">{action.desc}</p>
                                    </div>
                                    <ArrowRight className="h-3.5 w-3.5 opacity-0 group-hover:opacity-100 transition-opacity shrink-0" />
                                </div>
                            </Link>
                        ))}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
