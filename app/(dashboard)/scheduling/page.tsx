'use client';

import { useState, useEffect } from 'react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Badge } from '@/components/ui/badge';
import { Clock, Play, Trash2, Power } from 'lucide-react';

export default function SchedulingPage() {
    const [jobs, setJobs] = useState<any[]>([]);
    const [newJob, setNewJob] = useState({ name: '', cron_expression: '0 2 * * *', type: 'api', target: '' });

    useEffect(() => {
        loadJobs();
    }, []);

    const loadJobs = async () => {
        // @ts-ignore
        const loaded = await window.electronAPI.getScheduledJobs();
        setJobs(loaded || []);
    };

    const handleCreateJob = async () => {
        if (!newJob.name || !newJob.target) return;
        // @ts-ignore
        await window.electronAPI.createScheduledJob(newJob);
        setNewJob({ name: '', cron_expression: '0 2 * * *', type: 'api', target: '' });
        loadJobs();
    };

    const handleToggleJob = async (id: string, currentStatus: boolean) => {
        // @ts-ignore
        await window.electronAPI.toggleScheduledJob(id, !currentStatus);
        loadJobs();
    };

    const handleDeleteJob = async (id: string) => {
        // @ts-ignore
        await window.electronAPI.deleteScheduledJob(id);
        loadJobs();
    };

    return (
        <div className="space-y-8 animate-fade-in">
            <div>
                <h2 className="text-3xl font-bold tracking-tight">Job Scheduling</h2>
                <p className="text-muted-foreground">
                    Automate your security scans with cron-based schedules.
                </p>
            </div>

            <Card>
                <CardHeader>
                    <CardTitle>Create New Job</CardTitle>
                    <CardDescription>Schedule a recurring test execution.</CardDescription>
                </CardHeader>
                <CardContent className="space-y-4">
                    <div className="grid grid-cols-2 gap-4">
                        <div className="space-y-2">
                            <Label>Job Name</Label>
                            <Input
                                placeholder="Nightly API Scan"
                                value={newJob.name}
                                onChange={e => setNewJob({ ...newJob, name: e.target.value })}
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Cron Expression (e.g. 0 2 * * *)</Label>
                            <Input
                                placeholder="* * * * *"
                                value={newJob.cron_expression}
                                onChange={e => setNewJob({ ...newJob, cron_expression: e.target.value })}
                                className="font-mono"
                            />
                        </div>
                        <div className="space-y-2">
                            <Label>Type</Label>
                            <Select
                                value={newJob.type}
                                onValueChange={v => setNewJob({ ...newJob, type: v })}
                            >
                                <SelectTrigger>
                                    <SelectValue />
                                </SelectTrigger>
                                <SelectContent>
                                    <SelectItem value="api">API Test</SelectItem>
                                    <SelectItem value="dast">DAST Scan</SelectItem>
                                    <SelectItem value="sast">SAST Scan</SelectItem>
                                </SelectContent>
                            </Select>
                        </div>
                        <div className="space-y-2">
                            <Label>Target (URL or Path)</Label>
                            <Input
                                placeholder={newJob.type === 'api' ? 'GET http://api.com/users' : 'https://example.com'}
                                value={newJob.target}
                                onChange={e => setNewJob({ ...newJob, target: e.target.value })}
                            />
                        </div>
                    </div>
                    <Button onClick={handleCreateJob} className="w-full">
                        <Clock className="mr-2 h-4 w-4" /> Schedule Job
                    </Button>
                </CardContent>
            </Card>

            <div className="grid gap-4">
                {jobs.map(job => (
                    <div key={job.id} className={`flex items-center justify-between p-4 border rounded-lg transition-colors ${job.active ? 'bg-background/50' : 'bg-muted/30 opacity-70'}`}>
                        <div className="flex items-center gap-4">
                            <div className={`h-10 w-10 rounded-full flex items-center justify-center ${job.active ? 'bg-primary/10 text-primary' : 'bg-muted text-muted-foreground'}`}>
                                <Play className="h-5 w-5" />
                            </div>
                            <div>
                                <h4 className="font-semibold">{job.name}</h4>
                                <div className="flex gap-2 text-xs text-muted-foreground mt-1">
                                    <Badge variant="outline" className="font-mono">{job.cron_expression}</Badge>
                                    <Badge variant="secondary">{job.type.toUpperCase()}</Badge>
                                    <span className="truncate max-w-[200px]">{job.target}</span>
                                </div>
                            </div>
                        </div>
                        <div className="flex items-center gap-2">
                            <Button size="sm" variant={job.active ? "default" : "outline"} onClick={() => handleToggleJob(job.id, job.active)}>
                                <Power className="h-4 w-4 mr-1" /> {job.active ? 'Active' : 'Paused'}
                            </Button>
                            <Button size="icon" variant="ghost" onClick={() => handleDeleteJob(job.id)}>
                                <Trash2 className="h-4 w-4 text-destructive" />
                            </Button>
                        </div>
                    </div>
                ))}
                {jobs.length === 0 && (
                    <div className="text-center py-10 text-muted-foreground">
                        No scheduled jobs found.
                    </div>
                )}
            </div>
        </div>
    );
}
