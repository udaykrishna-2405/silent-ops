'use client';

import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Textarea } from '@/components/ui/textarea';
import { Play, Plus, Trash2, Clock, Globe } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { cn } from '@/lib/utils';

type Header = { key: string; value: string };

export default function APITestingPage() {
    const [method, setMethod] = useState('GET');
    const [url, setUrl] = useState('https://jsonplaceholder.typicode.com/todos/1');
    const [headers, setHeaders] = useState<Header[]>([{ key: 'Content-Type', value: 'application/json' }]);
    const [body, setBody] = useState('');
    const [response, setResponse] = useState<any>(null);
    const [loading, setLoading] = useState(false);

    const addHeader = () => setHeaders([...headers, { key: '', value: '' }]);
    const removeHeader = (index: number) => setHeaders(headers.filter((_, i) => i !== index));
    const updateHeader = (index: number, field: 'key' | 'value', value: string) => {
        const newHeaders = [...headers];
        newHeaders[index][field] = value;
        setHeaders(newHeaders);
    };

    const handleSend = async () => {
        setLoading(true);
        setResponse(null);

        try {
            // Prepare headers object
            const headerObj: Record<string, string> = {};
            headers.forEach(h => {
                if (h.key) headerObj[h.key] = h.value;
            });

            // Parse body if JSON
            let parsedBody = body;
            try {
                if (body) parsedBody = JSON.parse(body);
            } catch (e) { /* send as string */ }

            // Call Local Engine
            // @ts-ignore - electronAPI exposed in preload
            const res = await window.electronAPI.runApiTest({
                method,
                url,
                headers: headerObj,
                body: parsedBody
            });

            setResponse(res);
        } catch (error) {
            console.error(error);
            setResponse({ error: 'Request Failed', details: error });
        } finally {
            setLoading(false);
        }
    };

    return (
        <div className="space-y-6 h-[calc(100vh-140px)] flex flex-col">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">API Request Builder</h2>
                    <p className="text-muted-foreground">Test HTTP endpoints locally.</p>
                </div>
            </div>

            {/* Request Bar */}
            <div className="flex gap-2">
                <Select value={method} onValueChange={setMethod}>
                    <SelectTrigger className="w-[120px] font-bold">
                        <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                        <SelectItem value="GET" className="font-bold text-emerald-500">GET</SelectItem>
                        <SelectItem value="POST" className="font-bold text-blue-500">POST</SelectItem>
                        <SelectItem value="PUT" className="font-bold text-orange-500">PUT</SelectItem>
                        <SelectItem value="DELETE" className="font-bold text-red-500">DELETE</SelectItem>
                    </SelectContent>
                </Select>
                <Input
                    value={url}
                    onChange={(e) => setUrl(e.target.value)}
                    placeholder="Enter URL"
                    className="flex-1 font-mono text-sm"
                />
                <Button onClick={handleSend} disabled={loading} className="w-[120px] glow-sm">
                    {loading ? <Clock className="animate-spin h-4 w-4" /> : <Play className="h-4 w-4 mr-2" />}
                    Send
                </Button>
            </div>

            <div className="grid grid-cols-1 lg:grid-cols-2 gap-6 flex-1 overflow-hidden">
                {/* Request Config */}
                <Card className="flex flex-col overflow-hidden">
                    <Tabs defaultValue="params" className="flex-1 flex flex-col">
                        <div className="px-4 pt-2 border-b border-border/50">
                            <TabsList className="bg-transparent">
                                <TabsTrigger value="params">Params</TabsTrigger>
                                <TabsTrigger value="headers">Headers</TabsTrigger>
                                <TabsTrigger value="body">Body</TabsTrigger>
                                <TabsTrigger value="auth">Auth</TabsTrigger>
                            </TabsList>
                        </div>

                        <CardContent className="flex-1 overflow-y-auto p-4 space-y-4">
                            <TabsContent value="headers" className="mt-0 space-y-2">
                                <div className="flex justify-between items-center mb-2">
                                    <Label>Request Headers</Label>
                                    <Button variant="ghost" size="sm" onClick={addHeader}><Plus className="h-4 w-4" /></Button>
                                </div>
                                {headers.map((h, i) => (
                                    <div key={i} className="flex gap-2">
                                        <Input placeholder="Key" value={h.key} onChange={(e) => updateHeader(i, 'key', e.target.value)} />
                                        <Input placeholder="Value" value={h.value} onChange={(e) => updateHeader(i, 'value', e.target.value)} />
                                        <Button variant="ghost" size="icon" onClick={() => removeHeader(i)}><Trash2 className="h-4 w-4 text-muted-foreground" /></Button>
                                    </div>
                                ))}
                            </TabsContent>

                            <TabsContent value="body" className="mt-0 h-full flex flex-col">
                                <Label className="mb-2">Request Body (JSON)</Label>
                                <Textarea
                                    className="flex-1 font-mono text-xs resize-none bg-muted/30"
                                    placeholder="{ 'key': 'value' }"
                                    value={body}
                                    onChange={(e) => setBody(e.target.value)}
                                />
                            </TabsContent>
                            <TabsContent value="params"><div className="text-muted-foreground text-sm text-center py-10">URL Params support coming soon.</div></TabsContent>
                            <TabsContent value="auth"><div className="text-muted-foreground text-sm text-center py-10">Auth helpers coming soon. Add headers manually.</div></TabsContent>
                        </CardContent>
                    </Tabs>
                </Card>

                {/* Response View */}
                <Card className="flex flex-col overflow-hidden bg-muted/10">
                    <CardHeader className="py-3 px-4 border-b border-border/50 bg-muted/20 flex flex-row items-center justify-between">
                        <CardTitle className="text-sm font-medium">Response</CardTitle>
                        {response && (
                            <div className="flex items-center gap-3 text-xs">
                                <Badge variant="outline" className={cn(
                                    response.status >= 200 && response.status < 300 ? "text-emerald-500 border-emerald-500/30" : "text-red-500 border-red-500/30"
                                )}>
                                    Status: {response.status || 'ERR'}
                                </Badge>
                                <span className="text-muted-foreground flex items-center"><Clock className="h-3 w-3 mr-1" /> {response.duration}ms</span>
                                <span className="text-muted-foreground">{(JSON.stringify(response.data)?.length || 0) / 1000} KB</span>
                            </div>
                        )}
                    </CardHeader>
                    <CardContent className="flex-1 overflow-auto p-0 relative">
                        {response ? (
                            <pre className="p-4 text-xs font-mono text-emerald-400 whitespace-pre-wrap break-all">
                                {typeof response.data === 'object' ? JSON.stringify(response.data, null, 2) : response.data || JSON.stringify(response, null, 2)}
                            </pre>
                        ) : (
                            <div className="absolute inset-0 flex items-center justify-center text-muted-foreground/30 flex-col">
                                <Globe className="h-12 w-12 mb-2 opacity-20" />
                                <p>Send a request to see response</p>
                            </div>
                        )}
                    </CardContent>
                </Card>
            </div>
        </div>
    );
}
