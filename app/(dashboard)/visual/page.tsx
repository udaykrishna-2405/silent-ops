'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Eye, Camera, CheckCircle, XCircle, RefreshCw } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import Image from 'next/image';

export default function VisualTestingPage() {
    const [testName, setTestName] = useState('');
    const [url, setUrl] = useState('http://localhost:3000');
    const [isRunning, setIsRunning] = useState(false);
    const [result, setResult] = useState<any>(null);
    const [baselines, setBaselines] = useState<any[]>([]);

    useEffect(() => {
        loadBaselines();
    }, []);

    const loadBaselines = async () => {
        // @ts-ignore
        const loaded = await window.electronAPI.getVisualBaselines();
        setBaselines(loaded || []);
    };

    const runVisualTest = async () => {
        if (!testName || !url) return;
        setIsRunning(true);
        setResult(null);

        try {
            // @ts-ignore
            const res = await window.electronAPI.runVisualTest(testName, url);
            setResult(res);
            loadBaselines();
        } catch (e) {
            console.error(e);
        } finally {
            setIsRunning(false);
        }
    };

    return (
        <div className="space-y-8 animate-fade-in">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">Visual Regression Testing</h2>
                <p className="text-muted-foreground">
                    Compare UI screenshots against baselines to detect pixel-perfect changes.
                </p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Run Visual Test</CardTitle>
                    <CardDescription>Capture a screenshot and compare it with the baseline.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="flex gap-4">
                        <div className="grid gap-2 flex-1">
                            <Label>Test Name (Unique ID)</Label>
                            <Input
                                placeholder="homepage-desktop"
                                value={testName}
                                onChange={e => setTestName(e.target.value)}
                            />
                        </div>
                        <div className="grid gap-2 flex-1">
                            <Label>Target URL</Label>
                            <Input
                                placeholder="http://localhost:3000"
                                value={url}
                                onChange={e => setUrl(e.target.value)}
                            />
                        </div>
                        <Button
                            className="mt-8"
                            onClick={runVisualTest}
                            disabled={isRunning || !testName || !url}
                        >
                            {isRunning ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Camera className="mr-2 h-4 w-4" />}
                            {isRunning ? 'Capturing...' : 'Run Test'}
                        </Button>
                    </div>
                </CardContent>
            </Card>

            {result && (
                <Card className={`border-l-4 ${result.status === 'passed' ? 'border-l-emerald-500' : 'border-l-destructive'}`}>
                    <CardHeader>
                        <div className="flex items-center justify-between">
                            <div className="flex items-center gap-2">
                                {result.status === 'passed' ?
                                    <CheckCircle className="h-6 w-6 text-emerald-500" /> :
                                    <XCircle className="h-6 w-6 text-destructive" />
                                }
                                <CardTitle>Test Result: {result.status.toUpperCase()}</CardTitle>
                            </div>
                            <Badge variant={result.status === 'passed' ? 'default' : 'destructive'}>
                                {result.diffPercentage}% Diff
                            </Badge>
                        </div>
                        <CardDescription>
                            {result.message || `Found ${result.diffPixels} different pixels.`}
                        </CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="grid grid-cols-3 gap-4">
                            {result.baseline && (
                                <div className="space-y-2">
                                    <Label>Baseline</Label>
                                    <div className="border rounded overflow-hidden">
                                        <img src={`file://${result.baseline}?t=${Date.now()}`} alt="Baseline" className="w-full h-auto" />
                                    </div>
                                </div>
                            )}
                            {result.current && (
                                <div className="space-y-2">
                                    <Label>Current</Label>
                                    <div className="border rounded overflow-hidden">
                                        <img src={`file://${result.current}?t=${Date.now()}`} alt="Current" className="w-full h-auto" />
                                    </div>
                                </div>
                            )}
                            {result.diff && (
                                <div className="space-y-2">
                                    <Label>Diff</Label>
                                    <div className="border rounded overflow-hidden">
                                        <img src={`file://${result.diff}?t=${Date.now()}`} alt="Diff" className="w-full h-auto" />
                                    </div>
                                </div>
                            )}
                        </div>
                    </CardContent>
                </Card>
            )}

            <div className="grid gap-4 md:grid-cols-4">
                {baselines.map((b, i) => (
                    <Card key={i} className="overflow-hidden hover:border-primary/50 transition-colors cursor-pointer" onClick={() => setTestName(b.name)}>
                        <div className="aspect-video relative bg-muted">
                            <img src={`file://${b.path}`} alt={b.name} className="object-cover w-full h-full" />
                        </div>
                        <div className="p-3">
                            <p className="font-semibold text-sm truncate">{b.name}</p>
                            <p className="text-xs text-muted-foreground">Baseline Image</p>
                        </div>
                    </Card>
                ))}
            </div>
        </div>
    );
}
