'use client';

import { createClient } from '@/lib/supabase/client';
import { useEffect, useState } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Tabs, TabsContent, TabsList, TabsTrigger } from '@/components/ui/tabs';
import { ArrowLeft, ShieldCheck, Bug, Activity } from 'lucide-react';
import Link from 'next/link';
import { useRouter } from 'next/navigation';

export default function ProjectDetailsPage({ params }: { params: { id: string } }) {
    const [project, setProject] = useState<any>(null);
    const supabase = createClient();
    const router = useRouter();

    useEffect(() => {
        async function fetchProject() {
            const { data, error } = await supabase
                .from('projects')
                .select('*')
                .eq('id', params.id)
                .single();

            if (data) setProject(data);
        }
        fetchProject();
    }, [params.id, supabase]);

    if (!project) {
        return <div className="p-8">Loading project details...</div>;
    }

    return (
        <div className="space-y-8">
            <div className="flex items-center gap-4">
                <Link href="/dashboard/projects">
                    <Button variant="ghost" size="icon"><ArrowLeft className="h-4 w-4" /></Button>
                </Link>
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">{project.name}</h2>
                    <p className="text-muted-foreground">{project.description}</p>
                </div>
                <div className="ml-auto">
                    <Badge>{project.type}</Badge>
                </div>
            </div>

            <div className="grid gap-4 md:grid-cols-3">
                <Card>
                    <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Last Scan</CardTitle></CardHeader>
                    <CardContent><div className="text-2xl font-bold">2 days ago</div></CardContent>
                </Card>
                <Card>
                    <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Open Issues</CardTitle></CardHeader>
                    <CardContent><div className="text-2xl font-bold text-destructive">8</div></CardContent>
                </Card>
                <Card>
                    <CardHeader className="pb-2"><CardTitle className="text-sm font-medium">Health Score</CardTitle></CardHeader>
                    <CardContent><div className="text-2xl font-bold text-emerald-500">85%</div></CardContent>
                </Card>
            </div>

            <Tabs defaultValue="overview">
                <TabsList>
                    <TabsTrigger value="overview">Overview</TabsTrigger>
                    <TabsTrigger value="scans">Scan History</TabsTrigger>
                    <TabsTrigger value="settings">Settings</TabsTrigger>
                </TabsList>
                <TabsContent value="overview" className="space-y-4">
                    <Card>
                        <CardHeader>
                            <CardTitle>Recent Activity</CardTitle>
                        </CardHeader>
                        <CardContent>
                            <p className="text-muted-foreground">No recent activity recorded for this project.</p>
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="scans">
                    <Card>
                        <CardHeader>
                            <CardTitle>Scans</CardTitle>
                            <CardDescription>History of security scans performed.</CardDescription>
                        </CardHeader>
                        <CardContent>
                            <div className="space-y-2">
                                <div className="flex justify-between items-center p-2 border rounded">
                                    <span>SAST Scan #102</span>
                                    <Badge variant="outline">Completed</Badge>
                                </div>
                            </div>
                        </CardContent>
                    </Card>
                </TabsContent>
                <TabsContent value="settings">
                    <Card>
                        <CardHeader><CardTitle>Project Settings</CardTitle></CardHeader>
                        <CardContent>
                            <Button variant="destructive">Delete Project</Button>
                        </CardContent>
                    </Card>
                </TabsContent>
            </Tabs>
        </div>
    );
}
