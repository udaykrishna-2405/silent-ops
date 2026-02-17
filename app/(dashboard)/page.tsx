'use client';

import { useState, useEffect } from 'react';
import { db } from '@/lib/db/client';
import { DashboardStats } from '@/lib/db/types';
import { Card, CardContent, CardHeader, CardTitle, CardDescription } from '@/components/ui/card';
import { Activity, ShieldAlert, ShieldCheck, Zap, ArrowRight, User } from 'lucide-react';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer } from 'recharts';

export default function DashboardPage() {
    const [stats, setStats] = useState<DashboardStats | null>(null);
    const [loading, setLoading] = useState(true);

    useEffect(() => {
        async function fetchStats() {
            try {
                const user = await db.getCurrentUser();
                if (user && user.organization_id) {
                    const data = await db.getDashboardStats(user.organization_id);
                    setStats(data);
                }
            } catch (error) {
                console.error('Failed to fetch dashboard stats', error);
            } finally {
                setLoading(false);
            }
        }
        fetchStats();
    }, []);

    const ActivityIcon = ({ type }: { type: string }) => {
        switch (type) {
            case 'success': return <ShieldCheck className="h-5 w-5 text-emerald-500" />;
            case 'error': return <ShieldAlert className="h-5 w-5 text-destructive" />;
            case 'warning': return <Zap className="h-5 w-5 text-yellow-500" />;
            default: return <Activity className="h-5 w-5 text-primary" />;
        }
    };

    const ActivityColor = (type: string) => {
        switch (type) {
            case 'success': return { bg: 'bg-emerald-500/10', border: 'border-emerald-500/20' };
            case 'error': return { bg: 'bg-destructive/10', border: 'border-destructive/20' };
            case 'warning': return { bg: 'bg-yellow-500/10', border: 'border-yellow-500/20' };
            default: return { bg: 'bg-primary/10', border: 'border-primary/20' };
        }
    };

    return (
        <div className="space-y-8 animate-fade-in">
            {/* Header Section */}
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight bg-clip-text text-transparent bg-gradient-to-r from-primary via-cyan-400 to-primary w-fit">
                        Security Overview
                    </h2>
                    <p className="text-muted-foreground mt-1">
                        Real-time security posture and risk assessment.
                    </p>
                </div>
                <div className="flex items-center gap-2">
                    <Button variant="outline" className="bg-background/50 border-primary/20 hover:bg-primary/10 hover:text-primary">
                        Download Report
                    </Button>
                    <Button className="glow-sm">
                        Run New Scan
                    </Button>
                </div>
            </div>

            {/* KPI Cards */}
            <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-4">
                <Card className="glass-card relative overflow-hidden group border-destructive/20 hover:border-destructive/50 transition-colors">
                    <div className="absolute inset-0 bg-gradient-to-br from-destructive/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Total Projects</CardTitle>
                        <ShieldAlert className="h-4 w-4 text-destructive" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-destructive">{loading ? '...' : stats?.totalProjects || 0}</div>
                        <p className="text-xs text-muted-foreground mt-1 flex items-center gap-1">
                            Monitored Applications
                        </p>
                    </CardContent>
                </Card>

                <Card className="glass-card relative overflow-hidden group border-primary/20 hover:border-primary/50 transition-colors">
                    <div className="absolute inset-0 bg-gradient-to-br from-primary/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                    <div className="absolute -right-6 -bottom-6 opacity-5 group-hover:opacity-10 transition-opacity">
                        <Activity className="h-24 w-24 text-primary" />
                    </div>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Active Scans</CardTitle>
                        <div className="h-4 w-4 rounded-full bg-primary/20 flex items-center justify-center">
                            <div className="h-2 w-2 rounded-full bg-primary animate-pulse" />
                        </div>
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-primary">{loading ? '...' : stats?.activeScans || 0}</div>
                        <p className="text-xs text-muted-foreground mt-1">
                            Running now
                        </p>
                    </CardContent>
                </Card>

                <Card className="glass-card relative overflow-hidden group border-emerald-500/20 hover:border-emerald-500/50 transition-colors">
                    <div className="absolute inset-0 bg-gradient-to-br from-emerald-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Total Vulnerabilities</CardTitle>
                        <ShieldCheck className="h-4 w-4 text-emerald-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-emerald-500">{loading ? '...' : stats?.totalVulnerabilities || 0}</div>
                        <p className="text-xs text-muted-foreground mt-1">
                            Detected Issues
                        </p>
                    </CardContent>
                </Card>

                <Card className="glass-card relative overflow-hidden group border-yellow-500/20 hover:border-yellow-500/50 transition-colors">
                    <div className="absolute inset-0 bg-gradient-to-br from-yellow-500/10 to-transparent opacity-0 group-hover:opacity-100 transition-opacity" />
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium text-muted-foreground">Security Score</CardTitle>
                        <Zap className="h-4 w-4 text-yellow-500" />
                    </CardHeader>
                    <CardContent>
                        <div className="text-3xl font-bold text-yellow-500">{loading ? '...' : (stats?.securityScore || 0) + '%'}</div>
                        <p className="text-xs text-muted-foreground mt-1">
                            Overall Health
                        </p>
                    </CardContent>
                </Card>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-7">
                {/* Vuln Trend Chart */}
                <Card className="col-span-4 glass-card border-border/50">
                    <CardHeader>
                        <CardTitle>Vulnerability Trends</CardTitle>
                        <CardDescription>7-day history of detected vulnerabilities.</CardDescription>
                    </CardHeader>
                    <CardContent className="h-[300px]">
                        {loading ? (
                            <div className="h-full w-full flex items-center justify-center text-muted-foreground">Loading chart...</div>
                        ) : (
                            <ResponsiveContainer width="100%" height="100%">
                                <AreaChart data={stats?.trends || []}>
                                    <defs>
                                        <linearGradient id="colorCritical" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#ef4444" stopOpacity={0.8} />
                                            <stop offset="95%" stopColor="#ef4444" stopOpacity={0} />
                                        </linearGradient>
                                        <linearGradient id="colorHigh" x1="0" y1="0" x2="0" y2="1">
                                            <stop offset="5%" stopColor="#f97316" stopOpacity={0.8} />
                                            <stop offset="95%" stopColor="#f97316" stopOpacity={0} />
                                        </linearGradient>
                                    </defs>
                                    <CartesianGrid strokeDasharray="3 3" className="stroke-muted/20" />
                                    <XAxis dataKey="date" className="text-xs text-muted-foreground" tickLine={false} axisLine={false} />
                                    <YAxis className="text-xs text-muted-foreground" tickLine={false} axisLine={false} />
                                    <Tooltip
                                        contentStyle={{ backgroundColor: 'hsl(var(--background))', borderColor: 'hsl(var(--border))', borderRadius: '8px' }}
                                        itemStyle={{ color: 'hsl(var(--foreground))' }}
                                    />
                                    <Area type="monotone" dataKey="critical" stroke="#ef4444" fillOpacity={1} fill="url(#colorCritical)" />
                                    <Area type="monotone" dataKey="high" stroke="#f97316" fillOpacity={1} fill="url(#colorHigh)" />
                                </AreaChart>
                            </ResponsiveContainer>
                        )}
                    </CardContent>
                </Card>

                {/* Activity Feed */}
                <Card className="col-span-3 glass-card border-border/50">
                    <CardHeader>
                        <CardTitle>Recent Activity</CardTitle>
                        <CardDescription>Latest security events across your organization.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-0 relative">
                            {/* Vertical Line */}
                            <div className="absolute left-[19px] top-2 bottom-6 w-[2px] bg-border/50" />

                            {loading ? (
                                <div className="text-center text-muted-foreground py-8">Loading activity...</div>
                            ) : stats?.activity.map((item, i) => {
                                const styles = ActivityColor(item.type);
                                return (
                                    <div key={item.id} className="flex gap-4 pb-8 last:pb-0 relative animate-slide-in-left" style={{ animationDelay: `${i * 100}ms` }}>
                                        <div className={`relative z-10 h-10 w-10 rounded-full ${styles.bg} border ${styles.border} flex items-center justify-center shrink-0`}>
                                            <ActivityIcon type={item.type} />
                                        </div>
                                        <div className="pt-1">
                                            <p className="text-sm text-foreground">
                                                <span className="font-semibold text-primary">{item.user}</span> {item.action} <span className="font-medium text-foreground">{item.target}</span>
                                            </p>
                                            <p className="text-xs text-muted-foreground mt-1">{item.time}</p>
                                        </div>
                                    </div>
                                );
                            })}
                        </div>
                    </CardContent>
                </Card>
            </div>

            {/* Quick Actions (moved to bottom or side if needed, keeping simple grid for now) */}
            <div className="grid gap-6 md:grid-cols-3">
                <Link href="/dashboard/sast" className="block group">
                    <Card className="glass-card border-border/50 hover:border-primary/50 transition-colors">
                        <CardContent className="flex items-center p-6">
                            <div className="h-12 w-12 rounded-lg bg-primary/10 flex items-center justify-center mr-4 group-hover:scale-110 transition-transform">
                                <ShieldCheck className="h-6 w-6 text-primary" />
                            </div>
                            <div>
                                <h4 className="font-semibold group-hover:text-primary transition-colors">Start SAST Scan</h4>
                                <p className="text-sm text-muted-foreground">Static code analysis</p>
                            </div>
                        </CardContent>
                    </Card>
                </Link>

                <Link href="/dashboard/dast" className="block group">
                    <Card className="glass-card border-border/50 hover:border-destructive/50 transition-colors">
                        <CardContent className="flex items-center p-6">
                            <div className="h-12 w-12 rounded-lg bg-destructive/10 flex items-center justify-center mr-4 group-hover:scale-110 transition-transform">
                                <ShieldAlert className="h-6 w-6 text-destructive" />
                            </div>
                            <div>
                                <h4 className="font-semibold group-hover:text-destructive transition-colors">Start DAST Scan</h4>
                                <p className="text-sm text-muted-foreground">Dynamic vulnerability scan</p>
                            </div>
                        </CardContent>
                    </Card>
                </Link>

                <Link href="/dashboard/projects" className="block group">
                    <Card className="glass-card border-border/50 hover:border-violet-500/50 transition-colors">
                        <CardContent className="flex items-center p-6">
                            <div className="h-12 w-12 rounded-lg bg-violet-500/10 flex items-center justify-center mr-4 group-hover:scale-110 transition-transform">
                                <Activity className="h-6 w-6 text-violet-500" />
                            </div>
                            <div>
                                <h4 className="font-semibold group-hover:text-violet-500 transition-colors">Manage Projects</h4>
                                <p className="text-sm text-muted-foreground">Add or configure targets</p>
                            </div>
                        </CardContent>
                    </Card>
                </Link>
            </div>
        </div>
    );
}
