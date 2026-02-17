'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Globe, RefreshCw, AlertTriangle, ShieldCheck } from 'lucide-react';

export default function DASTPage() {
    const [url, setUrl] = useState('');
    const [scanning, setScanning] = useState(false);
    const [results, setResults] = useState<any[] | null>(null);

    const handleScan = async () => {
        if (!url) return;
        setScanning(true);
        setResults(null);

        try {
            // Real Scan via IPC
            // @ts-ignore
            const result = await window.electronAPI.runDastScan(url);

            if (result.error) {
                console.error(result.error);
                // Handle error
            } else {
                setResults(result.findings || []);
            }
        } catch (e) {
            console.error(e);
        } finally {
            setScanning(false);
        }
    };

    return (
        <div className="space-y-8">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">Dynamic Application Security Testing (DAST)</h2>
                <p className="text-muted-foreground">
                    Active vulnerability scanning (CSP, Headers, XSS Probes) via automated browser.
                </p>
            </div>

            <div className="flex gap-4 items-end">
                <div className="grid w-full max-w-sm items-center gap-1.5">
                    <Label htmlFor="url">Target URL</Label>
                    <Input
                        type="url"
                        id="url"
                        placeholder="https://example.com"
                        value={url}
                        onChange={(e) => setUrl(e.target.value)}
                    />
                </div>
                <Button onClick={handleScan} disabled={scanning || !url}>
                    {scanning ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Globe className="mr-2 h-4 w-4" />}
                    {scanning ? 'Crawling & Scanning...' : 'Start DAST Scan'}
                </Button>
            </div>

            {scanning && (
                <div className="space-y-2">
                    <div className="h-2 w-full bg-secondary rounded-full overflow-hidden">
                        <div className="h-full bg-primary animate-accordion-down w-2/3" />
                    </div>
                    <p className="text-sm text-center text-muted-foreground animate-pulse">Crawling pages, checking headers, injecting payloads...</p>
                </div>
            )}

            {results && (
                <Card className="animate-in fade-in slide-in-from-bottom-2">
                    <CardHeader>
                        <CardTitle className="flex items-center gap-2">
                            <ShieldCheck className="h-5 w-5 text-primary" /> Scan Results
                        </CardTitle>
                        <CardDescription>Found {results.length} issues on target.</CardDescription>
                    </CardHeader>
                    <CardContent>
                        <div className="space-y-4">
                            {results.length === 0 ? (
                                <div className="text-center py-4 text-emerald-500">No issues found. Target is secure!</div>
                            ) : results.map((res, i) => (
                                <div key={i} className="flex items-center justify-between p-4 border rounded-lg bg-background/50">
                                    <div className="flex items-center gap-4">
                                        <Badge variant={res.risk === 'Critical' ? 'destructive' : res.risk === 'High' ? 'default' : 'outline'}>
                                            {res.risk}
                                        </Badge>
                                        <div>
                                            <p className="font-semibold">{res.issue}</p>
                                            <p className="text-xs font-mono text-muted-foreground">{res.method} {res.url}</p>
                                        </div>
                                    </div>
                                    <Button variant="ghost" size="sm">Fix</Button>
                                </div>
                            ))}
                        </div>
                    </CardContent>
                </Card>
            )}
        </div>
    );
}
