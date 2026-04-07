import { getApiKeys } from '@/lib/actions/organizations';
import { getUserPrimaryOrgId } from '@/lib/rbac';
import { DEMO_MODE } from '@/lib/demo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Key, Plus, AlertCircle } from 'lucide-react';
import CreateApiKeyDialog from './create-key-dialog';
import RevokeKeyButton from './revoke-key-button';

export default async function ApiKeysPage() {
    const orgId = DEMO_MODE ? 'demo-org-001' : await getUserPrimaryOrgId();
    const keys = await getApiKeys(orgId ?? undefined);

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">API Keys</h2>
                    <p className="text-muted-foreground mt-1">Manage programmatic access for CI/CD pipelines and automation.</p>
                </div>
                <CreateApiKeyDialog organizationId={orgId ?? ''} />
            </div>

            <div className="p-4 rounded-lg bg-yellow-500/5 border border-yellow-500/20 flex items-start gap-3">
                <AlertCircle className="h-5 w-5 text-yellow-500 shrink-0 mt-0.5" />
                <div className="text-sm text-yellow-200/80">
                    <p className="font-medium text-yellow-400">Keep your API keys secret</p>
                    <p className="mt-0.5">Keys are hashed and cannot be retrieved after creation. Store them in your CI/CD secrets vault.</p>
                </div>
            </div>

            <Card className="glass-card border-border/50">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Key className="h-5 w-5 text-primary" />
                        Active Keys
                    </CardTitle>
                    <CardDescription>{keys.length} key{keys.length !== 1 ? 's' : ''} configured</CardDescription>
                </CardHeader>
                <CardContent>
                    {keys.length === 0 ? (
                        <div className="text-center py-12 text-muted-foreground">
                            <Key className="h-12 w-12 mx-auto mb-4 opacity-20" />
                            <p>No API keys yet. Create one to enable CI/CD integration.</p>
                        </div>
                    ) : (
                        <div className="space-y-3">
                            {keys.map((key: any) => (
                                <div key={key.id} className="flex items-center justify-between p-4 rounded-lg bg-muted/30 border border-border/50">
                                    <div className="space-y-1">
                                        <div className="flex items-center gap-2">
                                            <p className="font-medium text-sm">{key.name}</p>
                                            {key.expires_at && new Date(key.expires_at) < new Date() && (
                                                <Badge variant="destructive" className="text-xs">Expired</Badge>
                                            )}
                                        </div>
                                        <p className="text-xs font-mono text-muted-foreground">{key.key_prefix}••••••••••••••••</p>
                                        <div className="flex gap-2 mt-1 flex-wrap">
                                            {key.scopes.map((scope: string) => (
                                                <Badge key={scope} variant="outline" className="text-xs">{scope}</Badge>
                                            ))}
                                        </div>
                                    </div>
                                    <div className="flex items-center gap-3 shrink-0">
                                        <div className="text-right text-xs text-muted-foreground">
                                            <p>Created {new Date(key.created_at).toLocaleDateString()}</p>
                                            {key.last_used_at && <p>Last used {new Date(key.last_used_at).toLocaleDateString()}</p>}
                                        </div>
                                        <RevokeKeyButton keyId={key.id} organizationId={orgId ?? ''} />
                                    </div>
                                </div>
                            ))}
                        </div>
                    )}
                </CardContent>
            </Card>
        </div>
    );
}
