'use client';

import { toggleSchedule, deleteSchedule } from '@/lib/actions/schedules';
import { Button } from '@/components/ui/button';
import { Play, Pause, Trash2 } from 'lucide-react';

export default function ScheduleActions({ scheduleId, isActive }: { scheduleId: string; isActive: boolean }) {
    return (
        <div className="flex items-center gap-2">
            <Button variant="outline" size="sm" onClick={() => toggleSchedule(scheduleId, isActive)}>
                {isActive ? <Pause className="h-4 w-4" /> : <Play className="h-4 w-4" />}
            </Button>
            <Button variant="ghost" size="sm" onClick={async () => {
                if (confirm('Delete this schedule?')) await deleteSchedule(scheduleId);
            }} className="text-destructive hover:bg-destructive/10">
                <Trash2 className="h-4 w-4" />
            </Button>
        </div>
    );
}
