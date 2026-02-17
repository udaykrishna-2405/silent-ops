'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Badge } from '@/components/ui/badge';
import { PlayCircle, Chrome, Globe, Loader2, AlertCircle, CheckCircle } from 'lucide-react';
import { Label } from '@/components/ui/label';

export default function E2ETestingPage() {
    const [url, setUrl] = useState('https://example.com');
    const [status, setStatus] = useState<'idle' | 'running' | 'completed' | 'failed'>('idle');
    const [logs, setLogs] = useState<string[]>([]);

    const addLog = (msg: string) => setLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] ${msg}`]);

    const handleRunTest = async () => {
        setStatus('running');
        setLogs([]);
        addLog(`Initializing Playwright engine...`);
        addLog(`Target: ${url}`);

        try {
            // Call Local Engine via IPC
            // @ts-ignore
            await window.electronAPI.runUiTest({
                url,
                browser: 'chromium',
                headless: false
            });

            addLog('Browser launched successfully.');
            addLog('Navigated to target URL.');
            setStatus('completed');
        } catch (error: any) {
            console.error(error);
            addLog(`Error: ${error.message || 'Unknown error'}`);
            setStatus('failed');
        }
    };

    return (
        <div className="space-y-8">
            <div className="flex justify-between items-center">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">UI / E2E Testing</h2>
                    <p className="text-muted-foreground">
                        Execute local Playwright scripts and verify visual consistency.
                    </p>
                </div>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Quick Scan</CardTitle>
                        <CardDescription>Launch a temporary browser session to inspect a target.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <Label>Target URL</Label>
                            <Input value={url} onChange={(e) => setUrl(e.target.value)} placeholder="https://" />
                        </div>

                        <div className="space-y-2">
                            <Label>Browser Engine</Label>
                            <div className="flex gap-2">
                                <Button variant="outline" className="flex-1 border-primary/50 bg-primary/10 text-primary">
                                    <Chrome className="mr-2 h-4 w-4" /> Chromium
                                </Button>
                                <Button variant="outline" className="flex-1 opacity-50 cursor-not-allowed">
                                    Webkit (Soon)
                                </Button>
                                <Button variant="outline" className="flex-1 opacity-50 cursor-not-allowed">
                                    Firefox (Soon)
                                </Button>
                            </div>
                        </div>

                        <Button className="w-full glow-sm" onClick={handleRunTest} disabled={status === 'running'}>
                            {status === 'running' ? <Loader2 className="mr-2 h-4 w-4 animate-spin" /> : <PlayCircle className="mr-2 h-4 w-4" />}
                            {status === 'running' ? 'Running Test...' : 'Launch Browser & Test'}
                        </Button>
                    </CardContent>
                </Card>

                <Card className="flex flex-col h-[400px]">
                    <CardHeader>
                        <CardTitle className="flex items-center justify-between">
                            Execution Logs
                            {status === 'running' && <Badge variant="outline" className="animate-pulse text-yellow-500 border-yellow-500">Running</Badge>}
                            {status === 'completed' && <Badge variant="outline" className="text-emerald-500 border-emerald-500">Completed</Badge>}
                            {status === 'failed' && <Badge variant="destructive">Failed</Badge>}
                        </CardTitle>
                    </CardHeader>
                    <CardContent className="flex-1 bg-black/40 rounded-b-xl mx-6 mb-6 p-4 overflow-y-auto font-mono text-xs space-y-2 border border-border/50">
                        {logs.length === 0 ? (
                            <div className="text-muted-foreground/50 text-center mt-10">Waiting for test execution...</div>
                        ) : (
                            logs.map((log, i) => (
                                <div key={i} className="text-muted-foreground border-b border-border/10 pb-1 mb-1 last:border-0">
                                    {log}
                                </div>
                            ))
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
