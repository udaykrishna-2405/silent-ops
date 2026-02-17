'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Activity, Zap, Server, AlertTriangle, PlayCircle } from 'lucide-react';

export default function PerformancePage() {
    const [url, setUrl] = useState('http://localhost:3000');
    const [connections, setConnections] = useState(10);
    const [duration, setDuration] = useState(10);
    const [isRunning, setIsRunning] = useState(false);
    const [result, setResult] = useState<any>(null);

    const runLoadTest = async () => {
        if (!url) return;
        setIsRunning(true);
        setResult(null);

        try {
            // @ts-ignore
            const res = await window.electronAPI.runLoadTest({ url, connections, duration });
            setResult(res);
        } catch (e) {
            console.error(e);
        } finally {
            setIsRunning(false);
        }
    };

    return (
        <div className="space-y-8 animate-fade-in">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">Performance Stress Testing</h2>
                <p className="text-muted-foreground">
                    Simulate high traffic loads to identify bottlenecks and latency issues.
                </p>
            </div>

            <div className="grid gap-6 md:grid-cols-4">
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Target URL</CardTitle>
                        <Zap className="h-4 w-4 text-yellow-500" />
                    </CardHeader>
                    <CardContent>
                        <Input
                            value={url}
                            onChange={e => setUrl(e.target.value)}
                            placeholder="http://localhost:3000"
                            className="mt-2"
                        />
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Concurrent Users</CardTitle>
                        <Activity className="h-4 w-4 text-blue-500" />
                    </CardHeader>
                    <CardContent>
                        <Input
                            type="number"
                            value={connections}
                            onChange={e => setConnections(parseInt(e.target.value))}
                            className="mt-2"
                        />
                    </CardContent>
                </Card>
                <Card>
                    <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                        <CardTitle className="text-sm font-medium">Duration (s)</CardTitle>
                        <Server className="h-4 w-4 text-purple-500" />
                    </CardHeader>
                    <CardContent>
                        <Input
                            type="number"
                            value={duration}
                            onChange={e => setDuration(parseInt(e.target.value))}
                            className="mt-2"
                        />
                    </CardContent>
                </Card>
                <div className="flex items-end">
                    <Button
                        size="lg"
                        className="w-full h-[72px]"
                        onClick={runLoadTest}
                        disabled={isRunning}
                    >
                        {isRunning ? <Activity className="mr-2 h-5 w-5 animate-pulse" /> : <PlayCircle className="mr-2 h-5 w-5" />}
                        {isRunning ? 'Stress Testing...' : 'Start Load Test'}
                    </Button>
                </div>
            </div>

            {result && (
                <div className="grid gap-6 md:grid-cols-2 animate-slide-in-from-bottom">
                    <Card className="md:col-span-2 bg-gradient-to-br from-background to-muted/20">
                        <CardHeader>
                            <CardTitle>Test Results Summary</CardTitle>
                            <CardDescription>
                                Load test against {result.url} for {result.duration} seconds.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="grid gap-4 md:grid-cols-4 text-center">
                            <div className="p-4 bg-background rounded-lg border shadow-sm">
                                <div className="text-3xl font-bold text-primary">{result.requests.total}</div>
                                <div className="text-xs text-muted-foreground uppercase tracking-wider mt-1">Total Requests</div>
                            </div>
                            <div className="p-4 bg-background rounded-lg border shadow-sm">
                                <div className="text-3xl font-bold text-emerald-500">{result.throughput.average}</div>
                                <div className="text-xs text-muted-foreground uppercase tracking-wider mt-1">Bytes/Sec</div>
                            </div>
                            <div className="p-4 bg-background rounded-lg border shadow-sm">
                                <div className="text-3xl font-bold text-blue-500">{result.latency.average} ms</div>
                                <div className="text-xs text-muted-foreground uppercase tracking-wider mt-1">Avg Latency</div>
                            </div>
                            <div className="p-4 bg-background rounded-lg border shadow-sm">
                                <div className={`text-3xl font-bold ${result.errors > 0 ? 'text-destructive' : 'text-muted-foreground'}`}>
                                    {result.errors}
                                </div>
                                <div className="text-xs text-muted-foreground uppercase tracking-wider mt-1">Errors</div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Latency Distribution</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-4">
                                <div className="flex justify-between items-center">
                                    <span className="text-sm font-medium">Average</span>
                                    <span className="font-mono">{result.latency.average} ms</span>
                                </div>
                                <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
                                    <div className="bg-blue-500 h-full" style={{ width: '40%' }}></div>
                                </div>

                                <div className="flex justify-between items-center">
                                    <span className="text-sm font-medium">Max (P100)</span>
                                    <span className="font-mono">{result.latency.max} ms</span>
                                </div>
                                <div className="w-full bg-secondary h-2 rounded-full overflow-hidden">
                                    <div className="bg-red-500 h-full" style={{ width: '80%' }}></div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>

                    <Card>
                        <CardHeader>
                            <CardTitle>Request Stability</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-4">
                                <div className="flex justify-between items-center">
                                    <span className="text-sm font-medium">Successful Requests</span>
                                    <span className="font-mono text-emerald-500">{result.requests.total - result.errors}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-sm font-medium">Timeouts</span>
                                    <span className="font-mono text-yellow-500">{result.timeouts}</span>
                                </div>
                                <div className="flex justify-between items-center">
                                    <span className="text-sm font-medium">Connection Errors</span>
                                    <span className="font-mono text-destructive">{result.errors}</span>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </div>
            )}
        </div>
    );
}
