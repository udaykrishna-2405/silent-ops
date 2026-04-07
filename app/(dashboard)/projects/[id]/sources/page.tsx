import { getCodeSources } from '@/lib/actions/code-sources';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Github, Globe, Archive, Trash2, CheckCircle, Clock, XCircle, Plus, RefreshCw } from 'lucide-react';
import { SourceAddDialog } from './source-add-dialog';
import { VerifyDomainButton } from './verify-domain-button';

const typeIcon = {
    github: <Github className="h-4 w-4" />,
    gitlab: <Github className="h-4 w-4 text-orange-400" />,
    url: <Globe className="h-4 w-4 text-blue-400" />,
    zip: <Archive className="h-4 w-4 text-purple-400" />,
    s3: <Archive className="h-4 w-4 text-yellow-400" />,
};

const verificationBadge = {
    verified: <Badge className="bg-emerald-500/10 text-emerald-400 border-emerald-500/30 text-[10px]"><CheckCircle className="h-2.5 w-2.5 mr-1" />Verified</Badge>,
    pending: <Badge className="bg-yellow-500/10 text-yellow-400 border-yellow-500/30 text-[10px]"><Clock className="h-2.5 w-2.5 mr-1" />Pending</Badge>,
    failed: <Badge className="bg-destructive/10 text-destructive border-destructive/30 text-[10px]"><XCircle className="h-2.5 w-2.5 mr-1" />Failed</Badge>,
};

export default async function ProjectSourcesPage({ params }: { params: { id: string } }) {
    const projectId = params.id;
    const sources = await getCodeSources(projectId);

    return (
        <div className="space-y-6">
            <div className="flex items-center justify-between">
                <div>
                    <h3 className="text-xl font-bold">Code Sources</h3>
                    <p className="text-sm text-muted-foreground mt-0.5">
                        Connect repositories, URLs, or upload archives to scan.
                    </p>
                </div>
                <SourceAddDialog projectId={projectId} />
            </div>

            {sources.length === 0 ? (
                <Card className="border-dashed border-2 border-border/50">
                    <CardContent className="flex flex-col items-center justify-center py-12 text-center gap-4">
                        <div className="h-14 w-14 rounded-full bg-primary/10 flex items-center justify-center">
                            <Globe className="h-6 w-6 text-primary" />
                        </div>
                        <div>
                            <p className="font-semibold text-foreground">No sources connected</p>
                            <p className="text-sm text-muted-foreground mt-1">
                                Connect a GitHub repo, a target URL, or upload a ZIP to start scanning.
                            </p>
                        </div>
                        <SourceAddDialog projectId={projectId} trigger={
                            <Button variant="outline" className="mt-2">
                                <Plus className="h-4 w-4 mr-2" /> Add First Source
                            </Button>
                        } />
                    </CardContent>
                </Card>
            ) : (
                <div className="space-y-3">
                    {sources.map(source => (
                        <Card key={source.id} className="glass-card border-border/50 hover:border-primary/30 transition-colors">
                            <CardContent className="flex items-center gap-4 p-4">
                                <div className="h-10 w-10 rounded-lg bg-muted/50 flex items-center justify-center shrink-0">
                                    {typeIcon[source.type as keyof typeof typeIcon] ?? <Globe className="h-4 w-4" />}
                                </div>
                                <div className="flex-1 min-w-0">
                                    <div className="flex items-center gap-2">
                                        <span className="font-mono text-sm font-semibold truncate">
                                            {source.display_name}
                                        </span>
                                        {verificationBadge[source.verification_status as keyof typeof verificationBadge]}
                                    </div>
                                    <div className="flex items-center gap-3 text-xs text-muted-foreground mt-0.5">
                                        <span className="capitalize">{source.type}</span>
                                        {source.branch && <span>Branch: <code className="font-mono">{source.branch}</code></span>}
                                        <span>Added {new Date(source.created_at).toLocaleDateString()}</span>
                                    </div>
                                </div>
                                <div className="flex items-center gap-2 shrink-0">
                                    {source.type === 'url' && source.verification_status !== 'verified' && (
                                        <VerifyDomainButton sourceId={source.id} />
                                    )}
                                    <form action={async () => {
                                        'use server';
                                        const { disconnectRepo } = await import('@/lib/actions/code-sources');
                                        await disconnectRepo(source.id);
                                    }}>
                                        <Button type="submit" variant="ghost" size="icon" className="text-muted-foreground hover:text-destructive hover:bg-destructive/10">
                                            <Trash2 className="h-4 w-4" />
                                        </Button>
                                    </form>
                                </div>
                            </CardContent>
                        </Card>
                    ))}
                </div>
            )}

            <Card className="glass-card border-border/50 bg-muted/20">
                <CardHeader>
                    <CardTitle className="text-sm">Domain Verification</CardTitle>
                    <CardDescription className="text-xs">
                        To scan a URL target, prove domain ownership by placing a verification file or DNS TXT record.
                    </CardDescription>
                </CardHeader>
                <CardContent className="space-y-2 text-xs text-muted-foreground">
                    <p>1. Add a URL source above</p>
                    <p>2. Place <code className="font-mono bg-muted px-1 rounded">so-verify-TOKEN</code> in a DNS TXT record or at <code className="font-mono bg-muted px-1 rounded">/.well-known/silent-ops-verification.txt</code></p>
                    <p>3. Click <strong>"Verify"</strong> to confirm</p>
                </CardContent>
            </Card>
        </div>
    );
}
