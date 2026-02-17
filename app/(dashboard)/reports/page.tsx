'use client';

import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Download, Calendar as CalendarIcon, FileText } from 'lucide-react';

export default function ReportsPage() {
    const handleExport = async () => {
        // Mock data for now - in real app, fetch latest scan result
        const reportData = {
            totalFindings: 85,
            criticalCount: 3,
            scannedUrl: 'http://localhost:3000',
            findings: [
                { severity: 'Critical', title: 'AWS Key Exposed', description: 'Found in src/config.js', file: 'src/config.js', line: 12 },
                { severity: 'High', title: 'XSS Vulnerability', description: 'Reflected XSS in search parameter' },
                { severity: 'Medium', title: 'Missing CSP', description: 'Content-Security-Policy header is missing' }
            ]
        };

        // @ts-ignore
        const result = await window.electronAPI.generateReport(reportData);
        if (result.success) {
            alert('Report saved to: ' + result.filePath);
        }
    };

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">Reports & Analytics</h2>
                    <p className="text-muted-foreground">
                        Comprehensive view of your testing security posture.
                    </p>
                </div>
                <div className="flex gap-2">
                    <Button variant="outline">
                        <CalendarIcon className="mr-2 h-4 w-4" /> Last 30 Days
                    </Button>
                    <Button onClick={handleExport}>
                        <Download className="mr-2 h-4 w-4" /> Export HTML
                    </Button>
                </div>
            </div>

            <div className="grid gap-6 md:grid-cols-3">
                <Card className="glass-card">
                    <CardHeader>
                        <CardTitle>Total Test Runs</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-4xl font-bold">1,248</div>
                        <p className="text-muted-foreground text-sm mt-1">+12% from last month</p>
                    </CardContent>
                </Card>
                <Card className="glass-card">
                    <CardHeader>
                        <CardTitle>Pass Rate</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-4xl font-bold text-emerald-500">94.2%</div>
                        <p className="text-muted-foreground text-sm mt-1">Target: 95%</p>
                    </CardContent>
                </Card>
                <Card className="glass-card">
                    <CardHeader>
                        <CardTitle>Issues Found</CardTitle>
                    </CardHeader>
                    <CardContent>
                        <div className="text-4xl font-bold text-yellow-500">85</div>
                        <p className="text-muted-foreground text-sm mt-1">3 Critical, 12 High</p>
                    </CardContent>
                </Card>
            </div>

            <Card className="glass-card">
                <CardHeader>
                    <CardTitle>Recent Reports</CardTitle>
                    <CardDescription>Downloadable execution summaries.</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-1">
                        {[
                            { name: "Weekly Regression Suite", date: "Today at 09:00 AM", status: "Passed", type: "Full Scan" },
                            { name: "API Security Audit", date: "Yesterday", status: "Warnings", type: "Security" },
                            { name: "Release 2.4.0 Smoke Test", date: "Feb 04, 2026", status: "Failed", type: "E2E" },
                        ].map((report, i) => (
                            <div key={i} className="flex items-center justify-between p-4 hover:bg-muted/10 rounded-lg transition-colors group cursor-pointer border border-transparent hover:border-border/50">
                                <div className="flex items-center gap-4">
                                    <div className="h-10 w-10 bg-primary/10 rounded-lg flex items-center justify-center">
                                        <FileText className="h-5 w-5 text-primary" />
                                    </div>
                                    <div>
                                        <h4 className="font-semibold text-sm group-hover:text-primary transition-colors">{report.name}</h4>
                                        <p className="text-xs text-muted-foreground">{report.date} • {report.type}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-4">
                                    <span className={`text-xs px-2 py-1 rounded-full border ${report.status === 'Passed' ? 'text-emerald-500 border-emerald-500/30 bg-emerald-500/10' :
                                        report.status === 'Failed' ? 'text-red-500 border-red-500/30 bg-red-500/10' :
                                            'text-yellow-500 border-yellow-500/30 bg-yellow-500/10'
                                        }`}>{report.status}</span>
                                    <Button size="icon" variant="ghost" className="opacity-0 group-hover:opacity-100 transition-opacity">
                                        <Download className="h-4 w-4" />
                                    </Button>
                                </div>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
