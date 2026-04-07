import { getSchedules } from '@/lib/actions/schedules';
import { getProjects } from '@/lib/actions/projects';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Clock, Plus, Calendar, Play, Pause } from 'lucide-react';
import CreateScheduleDialog from './create-schedule-dialog';
import ScheduleActions from './schedule-actions';

const CRON_PRESETS: Record<string, string> = {
    '0 2 * * 1': 'Every Monday at 2am',
    '0 6 * * *': 'Daily at 6am',
    '0 0 * * 0': 'Every Sunday at midnight',
    '0 12 1 * *': 'Monthly on the 1st',
};

export default async function SchedulingPage() {
    const schedules = await getSchedules();
    const projects = await getProjects();

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">Scheduling</h2>
                    <p className="text-muted-foreground mt-1">Automate recurring security scans on a cron schedule.</p>
                </div>
                <CreateScheduleDialog projects={projects} />
            </div>

            <div className="grid gap-4">
                {schedules.length === 0 ? (
                    <Card className="glass-card border-dashed border-border/50">
                        <CardContent className="flex flex-col items-center justify-center py-16 text-center">
                            <Calendar className="h-16 w-16 text-muted-foreground/20 mb-4" />
                            <h3 className="font-semibold text-lg">No Scheduled Scans</h3>
                            <p className="text-sm text-muted-foreground mt-1">Create a schedule to automatically run scans on your projects.</p>
                        </CardContent>
                    </Card>
                ) : (
                    schedules.map((sched: any) => (
                        <Card key={sched.id} className="glass-card border-border/50">
                            <CardContent className="flex items-center justify-between p-6">
                                <div className="flex items-center gap-4">
                                    <div className={`h-10 w-10 rounded-full flex items-center justify-center ${sched.is_active ? 'bg-primary/10' : 'bg-muted'}`}>
                                        {sched.is_active
                                            ? <Play className="h-5 w-5 text-primary" />
                                            : <Pause className="h-5 w-5 text-muted-foreground" />
                                        }
                                    </div>
                                    <div>
                                        <div className="flex items-center gap-2 flex-wrap mb-1">
                                            <Badge variant={sched.is_active ? 'default' : 'outline'} className="text-xs">
                                                {sched.is_active ? 'Active' : 'Paused'}
                                            </Badge>
                                            {sched.scan_types.map((t: string) => (
                                                <Badge key={t} variant="outline" className="text-xs uppercase">{t}</Badge>
                                            ))}
                                        </div>
                                        <p className="text-sm font-medium">
                                            <Clock className="h-3.5 w-3.5 inline mr-1.5 text-muted-foreground" />
                                            {CRON_PRESETS[sched.cron_expression] ?? sched.cron_expression}
                                        </p>
                                        <div className="flex items-center gap-3 mt-1 text-xs text-muted-foreground">
                                            <span>Timezone: {sched.timezone}</span>
                                            {sched.last_run_at && <span>Last run: {new Date(sched.last_run_at).toLocaleDateString()}</span>}
                                            {sched.next_run_at && sched.is_active && (
                                                <span className="text-primary">Next: {new Date(sched.next_run_at).toLocaleDateString()}</span>
                                            )}
                                        </div>
                                    </div>
                                </div>
                                <ScheduleActions scheduleId={sched.id} isActive={sched.is_active} />
                            </CardContent>
                        </Card>
                    ))
                )}
            </div>
        </div>
    );
}
