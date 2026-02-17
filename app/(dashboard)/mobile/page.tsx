'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Badge } from '@/components/ui/badge';
import { Smartphone, RefreshCw, Wifi, Tablet, Power } from 'lucide-react';
import { Textarea } from '@/components/ui/textarea';

export default function MobilePage() {
    const [appiumUrl, setAppiumUrl] = useState('http://127.0.0.1:4723');
    const [caps, setCaps] = useState(JSON.stringify({
        platformName: "Android",
        "appium:automationName": "UiAutomator2",
        "appium:deviceName": "Android Emulator",
        "appium:app": "/path/to/app.apk"
    }, null, 2));

    const [status, setStatus] = useState<'idle' | 'connecting' | 'connected' | 'error'>('idle');
    const [sessionInfo, setSessionInfo] = useState<any>(null);
    const [error, setError] = useState('');

    const connect = async () => {
        setStatus('connecting');
        setError('');
        try {
            let parsedCaps = {};
            try {
                parsedCaps = JSON.parse(caps);
            } catch (e) {
                throw new Error('Invalid JSON capabilities');
            }

            // @ts-ignore
            const res = await window.electronAPI.runMobileTest({
                appiumUrl,
                capabilities: parsedCaps
            });

            if (res.error) throw new Error(res.error);

            setSessionInfo(res);
            setStatus('connected');
        } catch (e: any) {
            setError(e.message);
            setStatus('error');
        }
    };

    return (
        <div className="space-y-8">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">Mobile Testing</h2>
                <p className="text-muted-foreground">
                    Connect to a local Appium server to automate Android/iOS devices.
                </p>
            </div>

            <div className="grid gap-6 md:grid-cols-2">
                <Card>
                    <CardHeader>
                        <CardTitle>Session Configuration</CardTitle>
                        <CardDescription>Configure Appium connection details.</CardDescription>
                    </CardHeader>
                    <CardContent className="space-y-4">
                        <div className="space-y-2">
                            <Label>Appium Server URL</Label>
                            <Input value={appiumUrl} onChange={(e) => setAppiumUrl(e.target.value)} />
                        </div>
                        <div className="space-y-2">
                            <Label>Capabilities (JSON)</Label>
                            <Textarea
                                value={caps}
                                onChange={(e) => setCaps(e.target.value)}
                                className="font-mono text-xs h-[200px]"
                            />
                        </div>
                        <Button className="w-full" onClick={connect} disabled={status === 'connecting' || status === 'connected'}>
                            {status === 'connecting' ? <RefreshCw className="mr-2 h-4 w-4 animate-spin" /> : <Wifi className="mr-2 h-4 w-4" />}
                            {status === 'connected' ? 'Session Active' : 'Start Session'}
                        </Button>
                        {error && <p className="text-sm text-destructive mt-2">{error}</p>}
                    </CardContent>
                </Card>

                <Card>
                    <CardHeader>
                        <CardTitle>Device Status</CardTitle>
                    </CardHeader>
                    <CardContent className="flex flex-col items-center justify-center h-[300px] space-y-4">
                        {status === 'connected' ? (
                            <>
                                <Smartphone className="h-16 w-16 text-emerald-500" />
                                <div className="text-center">
                                    <h3 className="text-lg font-bold text-emerald-500">Connected</h3>
                                    <p className="text-xs text-muted-foreground mt-1">Session ID: {sessionInfo?.sessionId}</p>
                                </div>
                                <div className="grid grid-cols-2 gap-2 w-full mt-4">
                                    <Button variant="outline"><Tablet className="mr-2 h-4 w-4" /> Screenshot</Button>
                                    <Button variant="destructive" onClick={() => setStatus('idle')}><Power className="mr-2 h-4 w-4" /> End Session</Button>
                                </div>
                            </>
                        ) : (
                            <>
                                <Smartphone className="h-16 w-16 text-muted-foreground/20" />
                                <p className="text-muted-foreground">No active device session.</p>
                            </>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
