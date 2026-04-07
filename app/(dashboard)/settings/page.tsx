import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Button } from '@/components/ui/button';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { Key, Github, Building2, Users, Copy } from 'lucide-react';
import { createClient } from '@/lib/supabase/server';
import { cookies } from 'next/headers';

export default async function SettingsPage() {
    const supabase = createClient();
    const orgId = cookies().get('current_org')?.value;

    let orgDetails = null;
    let orgCode = '';
    let memberCount = 0;

    if (orgId) {
        const { data: org } = await supabase
            .from('organizations')
            .select('*')
            .eq('id', orgId)
            .single();
        orgDetails = org;
        orgCode = org?.code || '';

        const { count } = await supabase
            .from('organization_members')
            .select('*', { count: 'exact', head: true })
            .eq('organization_id', orgId);
        memberCount = count || 0;
    }

    return (
        <div className="space-y-8 animate-fade-in">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">Settings</h2>
                <p className="text-muted-foreground mt-1">
                    Manage your organization configuration and integrations.
                </p>
            </div>

            <Tabs defaultValue="general" className="space-y-4">
                <TabsList className="bg-muted/50">
                    <TabsTrigger value="general">General</TabsTrigger>
                    <TabsTrigger value="cicd">CI/CD & Integrations</TabsTrigger>
                    <TabsTrigger value="billing">Billing</TabsTrigger>
                </TabsList>

                {/* General Tab */}
                <TabsContent value="general" className="space-y-6">
                    <Card className="glass-card border-border/50">
                        <CardHeader>
                            <CardTitle className="flex items-center gap-2">
                                <Building2 className="h-5 w-5" />
                                Organization Details
                            </CardTitle>
                            <CardDescription>
                                Basic information about your workspace.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid gap-4 md:grid-cols-2">
                                <div className="space-y-2">
                                    <Label>Organization Name</Label>
                                    <Input
                                        value={orgDetails?.name || ''}
                                        readOnly
                                        className="bg-background/50"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label>Slug</Label>
                                    <Input
                                        value={orgDetails?.slug || ''}
                                        readOnly
                                        className="bg-background/50"
                                    />
                                </div>
                            </div>
                            <div className="grid gap-4 md:grid-cols-2">
                                <div className="space-y-2">
                                    <Label>Team Access Code</Label>
                                    <div className="flex items-center gap-2">
                                        <Input
                                            value={orgCode}
                                            readOnly
                                            className="bg-background/50 font-mono tracking-wider"
                                        />
                                        <Button variant="outline" size="icon" title="Copy code">
                                            <Copy className="h-4 w-4" />
                                        </Button>
                                    </div>
                                    <p className="text-xs text-muted-foreground">
                                        Share this code with team members so they can join.
                                    </p>
                                </div>
                                <div className="space-y-2">
                                    <Label>Members</Label>
                                    <div className="flex items-center gap-2 h-10 px-3 rounded-md border border-border bg-background/50">
                                        <Users className="h-4 w-4 text-muted-foreground" />
                                        <span className="text-sm">{memberCount} member{memberCount !== 1 ? 's' : ''}</span>
                                    </div>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* CI/CD Tab */}
                <TabsContent value="cicd" className="space-y-6">
                    <Card className="glass-card border-border/50">
                        <CardHeader>
                            <CardTitle>API Keys</CardTitle>
                            <CardDescription>
                                Manage keys for accessing the SilentOps API from your CI pipeline.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex items-center justify-between p-4 border rounded-lg bg-background/50">
                                <div>
                                    <p className="font-medium">Default CI Key</p>
                                    <p className="text-sm text-muted-foreground font-mono">sk_live_...4x9k</p>
                                </div>
                                <Button variant="destructive" size="sm">Revoke</Button>
                            </div>
                            <Button className="glow-sm">
                                <Key className="mr-2 h-4 w-4" />
                                Generate New Key
                            </Button>
                        </CardContent>
                    </Card>

                    <Card className="glass-card border-border/50">
                        <CardHeader>
                            <CardTitle>Git Integrations</CardTitle>
                            <CardDescription>
                                Connect your version control system for automated scanning.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="flex items-center justify-between">
                                <div className="flex items-center gap-3">
                                    <Github className="h-8 w-8" />
                                    <div>
                                        <p className="font-medium">GitHub</p>
                                        <p className="text-sm text-muted-foreground">Not connected</p>
                                    </div>
                                </div>
                                <Button variant="outline">Connect</Button>
                            </div>
                        </CardContent>
                    </Card>

                    <Card className="glass-card border-border/50">
                        <CardHeader>
                            <CardTitle>Webhooks</CardTitle>
                            <CardDescription>
                                Receive notifications when scans complete or issues are found.
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <form className="flex gap-2">
                                <Input placeholder="https://your-domain.com/webhook" className="bg-background/50" />
                                <Button>Add</Button>
                            </form>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* Billing Tab */}
                <TabsContent value="billing" className="space-y-6">
                    <Card className="glass-card border-border/50">
                        <CardHeader>
                            <CardTitle>Current Plan</CardTitle>
                            <CardDescription>Manage your subscription and billing.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="flex items-center justify-between p-4 rounded-lg bg-primary/5 border border-primary/20">
                                <div>
                                    <p className="font-semibold text-lg">Enterprise</p>
                                    <p className="text-sm text-muted-foreground">Unlimited scans, all features</p>
                                </div>
                                <div className="text-right">
                                    <p className="text-2xl font-bold text-primary">Active</p>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
