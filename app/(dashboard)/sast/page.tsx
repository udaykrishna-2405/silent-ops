'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Badge } from '@/components/ui/badge';
import { ShieldAlert, CheckCircle2, AlertTriangle, AlertOctagon, Terminal } from 'lucide-react';

export default function SASTPage() {
    const [scanning, setScanning] = useState(false);
    const [scanComplete, setScanComplete] = useState(false);
    const [repoPath, setRepoPath] = useState('');
    const [findings, setFindings] = useState<any[]>([]);

    const startScan = async () => {
        if (!repoPath) return;
        setScanning(true);
        setScanComplete(false);
        setFindings([]);

        try {
            // Real Scan via IPC
            // @ts-ignore
            const result = await window.electronAPI.runSastScan(repoPath);

            if (result.error) {
                console.error(result.error);
                // Handle error
            } else {
                setFindings(result.findings || []);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setScanning(false);
            setScanComplete(true);
        }
    };

    const countSeverity = (sev: string) => findings.filter(f => f.severity === sev).length;

    return (
        <div className="space-y-8">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">Static Application Security Testing (SAST)</h2>
                <p className="text-muted-foreground">
                    Analyze local source code for security vulnerabilities.
                </p>
            </div>

            {!scanComplete && !scanning && (
                <div className="grid gap-6 md:grid-cols-2">
                    <Card>
                        <CardHeader>
                            <CardTitle>Scan Local Directory</CardTitle>
                            <CardDescription>Enter the absolute path to the folder you want to scan.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="space-y-2">
                                <Label>Directory Path</Label>
                                <Input
                                    placeholder="e.g. C:\Users\Dev\Project"
                                    value={repoPath}
                                    onChange={(e) => setRepoPath(e.target.value)}
                                />
                            </div>
                            <Button className="w-full" onClick={startScan} disabled={!repoPath}>
                                <ShieldAlert className="mr-2 h-4 w-4" /> Start Analysis
                            </Button>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Scan Configuration</CardTitle>
                            <CardDescription>Active Security Rules</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <ul className="space-y-2 text-sm text-muted-foreground">
                                <li className="flex items-center"><CheckCircle2 className="mr-2 h-4 w-4 text-emerald-500" /> AWS Access Tokens</li>
                                <li className="flex items-center"><CheckCircle2 className="mr-2 h-4 w-4 text-emerald-500" /> Private Keys (RSA/PEM)</li>
                                <li className="flex items-center"><CheckCircle2 className="mr-2 h-4 w-4 text-emerald-500" /> Dangerous Eval() Usage</li>
                                <li className="flex items-center"><CheckCircle2 className="mr-2 h-4 w-4 text-emerald-500" /> Hardcoded API Keys</li>
                                <li className="flex items-center"><CheckCircle2 className="mr-2 h-4 w-4 text-emerald-500" /> Weak Hashing Algorithms</li>
                            </ul>
                        </CardContent>
                    </Card>
                </div>
            )}

            {scanning && (
                <Card className="flex flex-col items-center justify-center p-12 space-y-4">
                    <div className="h-12 w-12 border-4 border-primary border-t-transparent rounded-full animate-spin" />
                    <h3 className="text-xl font-semibold">Scanning Codebase...</h3>
                    <p className="text-muted-foreground">Recursively analyzing files in {repoPath}</p>
                </Card>
            )}

            {scanComplete && (
                <div className="space-y-6 animate-in fade-in slide-in-from-bottom-4">
                    <div className="flex items-center justify-between">
                        <h3 className="text-xl font-semibold">Scan Results</h3>
                        <Button variant="outline" onClick={() => setScanComplete(false)}>New Scan</Button>
                    </div>

                    <div className="grid gap-4 md:grid-cols-3">
                        <Card className="border-l-4 border-l-destructive">
                            <CardHeader className="pb-2"><CardTitle className="text-sm">Critical</CardTitle></CardHeader>
                            <CardContent><div className="text-2xl font-bold">{countSeverity('Critical')}</div></CardContent>
                        </Card>
                        <Card className="border-l-4 border-l-orange-500">
                            <CardHeader className="pb-2"><CardTitle className="text-sm">High</CardTitle></CardHeader>
                            <CardContent><div className="text-2xl font-bold">{countSeverity('High')}</div></CardContent>
                        </Card>
                        <Card className="border-l-4 border-l-yellow-500">
                            <CardHeader className="pb-2"><CardTitle className="text-sm">Medium</CardTitle></CardHeader>
                            <CardContent><div className="text-2xl font-bold">{countSeverity('Medium')}</div></CardContent>
                        </Card>
                    </div>

                    <Card>
                        <CardHeader>
                            <CardTitle>Findings ({findings.length})</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-4">
                                {findings.length === 0 ? (
                                    <div className="text-center py-8 text-muted-foreground">No vulnerabilities found. Clean code!</div>
                                ) : findings.map((item, i) => (
                                    <div key={i} className="flex items-start justify-between p-4 border rounded-lg bg-card/50">
                                        <div className="space-y-1">
                                            <div className="flex items-center space-x-2">
                                                <Badge variant="outline" className={
                                                    item.severity === 'Critical' ? "text-destructive border-destructive" :
                                                        item.severity === 'High' ? "text-orange-500 border-orange-500" :
                                                            "text-yellow-500 border-yellow-500"
                                                }>{item.severity}</Badge>
                                                <h4 className="font-semibold">{item.title}</h4>
                                            </div>
                                            <p className="text-sm text-muted-foreground ml-1">
                                                File: <span className="font-mono text-xs bg-muted px-1 py-0.5 rounded">{item.file}</span> : Line {item.line}
                                            </p>
                                            <pre className="text-xs bg-black/20 p-2 rounded mt-2 font-mono overflow-x-auto max-w-[600px]">
                                                {item.match}
                                            </pre>
                                        </div>
                                    </div>
                                ))}
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}
        </div>
    );
}
