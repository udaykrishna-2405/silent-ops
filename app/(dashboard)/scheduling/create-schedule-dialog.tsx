'use client';

import { useState } from 'react';
import { useFormState } from 'react-dom';
import { createSchedule } from '@/lib/actions/schedules';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogDescription, DialogHeader, DialogTitle, DialogTrigger } from '@/components/ui/dialog';
import { Plus, Clock } from 'lucide-react';

const CRON_PRESETS = [
    { label: 'Daily at 6am', value: '0 6 * * *' },
    { label: 'Every Monday at 2am', value: '0 2 * * 1' },
    { label: 'Every Sunday at midnight', value: '0 0 * * 0' },
    { label: 'Monthly on the 1st', value: '0 0 1 * *' },
    { label: 'Custom…', value: 'custom' },
];

const SCAN_TYPES = ['sast', 'secrets', 'sca', 'iac', 'dast', 'api'];

export default function CreateScheduleDialog({ projects }: { projects: any[] }) {
    const [open, setOpen] = useState(false);
    const [state, action] = useFormState(createSchedule, {});
    const [cronPreset, setCronPreset] = useState('0 6 * * *');
    const [customCron, setCustomCron] = useState('');

    return (
        <Dialog open={open} onOpenChange={setOpen}>
            <DialogTrigger asChild>
                <Button className="glow-sm">
                    <Plus className="h-4 w-4 mr-2" />
                    New Schedule
                </Button>
            </DialogTrigger>
            <DialogContent className="glass-card border-border/50 max-w-md">
                <DialogHeader>
                    <DialogTitle>Schedule Automated Scan</DialogTitle>
                    <DialogDescription>Configure a recurring scan for a project.</DialogDescription>
                </DialogHeader>
                <form action={action} className="space-y-4">
                    <div className="space-y-1.5">
                        <label className="text-sm font-medium">Project</label>
                        <select name="project_id" required className="w-full h-10 px-3 rounded-md border border-border bg-background/50 text-sm">
                            {projects.map((p: any) => <option key={p.id} value={p.id}>{p.name}</option>)}
                        </select>
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-sm font-medium">Scan Types</label>
                        <div className="flex flex-wrap gap-2">
                            {SCAN_TYPES.map(type => (
                                <label key={type} className="flex items-center gap-1.5 text-xs cursor-pointer">
                                    <input type="checkbox" name="scan_types" value={type} defaultChecked={type === 'sast'} className="rounded" />
                                    <span className="uppercase font-mono">{type}</span>
                                </label>
                            ))}
                        </div>
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-sm font-medium">Frequency</label>
                        <select onChange={e => setCronPreset(e.target.value)} className="w-full h-10 px-3 rounded-md border border-border bg-background/50 text-sm">
                            {CRON_PRESETS.map(p => <option key={p.value} value={p.value}>{p.label}</option>)}
                        </select>
                        <input
                            type="hidden"
                            name="cron_expression"
                            value={cronPreset === 'custom' ? customCron : cronPreset}
                        />
                        {cronPreset === 'custom' && (
                            <input
                                type="text"
                                placeholder="0 2 * * 1  (cron expression)"
                                value={customCron}
                                onChange={e => setCustomCron(e.target.value)}
                                className="w-full h-10 px-3 rounded-md border border-border bg-background/50 text-sm font-mono"
                            />
                        )}
                    </div>
                    <div className="space-y-1.5">
                        <label className="text-sm font-medium">Timezone</label>
                        <select name="timezone" className="w-full h-10 px-3 rounded-md border border-border bg-background/50 text-sm">
                            {['UTC', 'America/New_York', 'America/Los_Angeles', 'Europe/London', 'Asia/Kolkata', 'Asia/Tokyo'].map(tz => (
                                <option key={tz} value={tz}>{tz}</option>
                            ))}
                        </select>
                    </div>
                    {state.message && <p className="text-sm text-destructive">{state.message}</p>}
                    <Button type="submit" className="w-full glow-sm">
                        <Clock className="h-4 w-4 mr-2" />
                        Create Schedule
                    </Button>
                </form>
            </DialogContent>
        </Dialog>
    );
}
