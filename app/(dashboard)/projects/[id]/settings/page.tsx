import { createClient } from '@/lib/supabase/server';
import { redirect } from 'next/navigation';
import { DEMO_MODE, getDemoProjects, DEMO_ORG_ID } from '@/lib/demo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ArrowLeft, Settings, Bug, GitBranch, Trash2, Bell, Lock } from 'lucide-react';
import Link from 'next/link';
import { DeleteProjectButton } from './delete-project-button';

async function getProject(id: string) {
    if (DEMO_MODE) {
        const projects = getDemoProjects();
        return projects.find(p => p.id === id) ?? projects[0];
    }
    const supabase = createClient();
    const { data } = await supabase.from('projects').select('*').eq('id', id).single();
    return data;
}

export default async function ProjectSettingsPage({ params }: { params: { id: string } }) {
    const project = await getProject(params.id);

    if (!project) redirect('/projects');

    return (
        <div className="space-y-6">
            <Tabs defaultValue="general">
                <TabsList>
                    <TabsTrigger value="general">General</TabsTrigger>
                    <TabsTrigger value="notifications">Notifications</TabsTrigger>
                    <TabsTrigger value="danger">Danger Zone</TabsTrigger>
                </TabsList>

                {/* General */}
                <TabsContent value="general" className="space-y-4 mt-4">
                    <Card className="glass-card border-border/50">
                        <CardHeader>
                            <CardTitle className="text-base">Project Info</CardTitle>
                        </CardHeader>
                        <CardContent className="space-y-4">
                            <div className="grid gap-1.5">
                                <label className="text-sm font-medium">Name</label>
                                <input
                                    defaultValue={project.name}
                                    className="px-3 py-2 text-sm rounded-md bg-muted/50 border border-border focus:outline-none focus:ring-2 focus:ring-primary/30"
                                />
                            </div>
                            <div className="grid gap-1.5">
                                <label className="text-sm font-medium">Description</label>
                                <textarea
                                    defaultValue={project.description ?? ''}
                                    rows={3}
                                    className="px-3 py-2 text-sm rounded-md bg-muted/50 border border-border focus:outline-none focus:ring-2 focus:ring-primary/30 resize-none"
                                />
                            </div>
                            <div className="grid gap-1.5">
                                <label className="text-sm font-medium">Project Type</label>
                                <div className="flex items-center gap-2">
                                    <Badge variant="outline" className="capitalize">{project.type}</Badge>
                                    <span className="text-xs text-muted-foreground">Type cannot be changed after creation</span>
                                </div>
                            </div>
                            <Button size="sm" disabled={DEMO_MODE}>
                                {DEMO_MODE ? 'Read-only in demo' : 'Save Changes'}
                            </Button>
                        </CardContent>
                    </Card>

                    <Card className="glass-card border-border/50">
                        <CardHeader>
                            <CardTitle className="text-base">Scan Configuration</CardTitle>
                            <CardDescription>Default scan settings for this project.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-medium">Auto-scan on push</p>
                                    <p className="text-xs text-muted-foreground">Trigger SAST scan on every git push</p>
                                </div>
                                <div className="h-5 w-10 rounded-full bg-primary/30 relative cursor-not-allowed opacity-60">
                                    <div className="absolute left-1 top-0.5 h-4 w-4 rounded-full bg-primary" />
                                </div>
                            </div>
                            <div className="flex items-center justify-between">
                                <div>
                                    <p className="text-sm font-medium">Fail CI on critical findings</p>
                                    <p className="text-xs text-muted-foreground">Block pull requests when critical issues found</p>
                                </div>
                                <div className="h-5 w-10 rounded-full bg-muted relative cursor-not-allowed opacity-60">
                                    <div className="absolute right-1 top-0.5 h-4 w-4 rounded-full bg-muted-foreground" />
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* Notifications */}
                <TabsContent value="notifications" className="mt-4">
                    <Card className="glass-card border-border/50">
                        <CardHeader>
                            <CardTitle className="text-base">Notification Preferences</CardTitle>
                            <CardDescription>Choose when to receive alerts for this project.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            {[
                                { label: 'Critical vulnerability found', sublabel: 'Immediate notification on critical severity', enabled: true },
                                { label: 'Scan completed', sublabel: 'Summary after each scan finishes', enabled: true },
                                { label: 'Scan failed', sublabel: 'Alert when a scan fails unexpectedly', enabled: false },
                                { label: 'Weekly digest', sublabel: 'Weekly summary of project security posture', enabled: false },
                            ].map(pref => (
                                <div key={pref.label} className="flex items-center justify-between py-2 border-b border-border/30 last:border-b-0">
                                    <div>
                                        <p className="text-sm font-medium">{pref.label}</p>
                                        <p className="text-xs text-muted-foreground">{pref.sublabel}</p>
                                    </div>
                                    <div className={`h-5 w-10 rounded-full ${pref.enabled ? 'bg-primary/30' : 'bg-muted'} relative cursor-not-allowed opacity-70`}>
                                        <div className={`absolute ${pref.enabled ? 'left-1' : 'right-1'} top-0.5 h-4 w-4 rounded-full ${pref.enabled ? 'bg-primary' : 'bg-muted-foreground'}`} />
                                    </div>
                                </div>
                            ))}
                        </CardContent>
                    </Card>
                </TabsContent>

                {/* Danger Zone */}
                <TabsContent value="danger" className="mt-4">
                    <Card className="border-destructive/30">
                        <CardHeader>
                            <CardTitle className="text-base text-destructive">Danger Zone</CardTitle>
                            <CardDescription>These actions are irreversible. Please proceed with caution.</CardDescription>
                        </CardHeader>
                        <CardContent className="space-y-3">
                            <div className="flex items-center justify-between p-3 rounded-lg border border-border/50 bg-muted/20">
                                <div>
                                    <p className="text-sm font-medium">Archive project</p>
                                    <p className="text-xs text-muted-foreground">Hides the project without deleting scan history</p>
                                </div>
                                <Button variant="outline" size="sm" className="text-muted-foreground" disabled={DEMO_MODE}>
                                    Archive
                                </Button>
                            </div>
                            <div className="flex items-center justify-between p-3 rounded-lg border border-destructive/30 bg-destructive/5">
                                <div>
                                    <p className="text-sm font-medium text-destructive">Delete project</p>
                                    <p className="text-xs text-muted-foreground">Permanently deletes all scans and findings</p>
                                </div>
                                <DeleteProjectButton projectId={params.id} disabled={DEMO_MODE} />
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
