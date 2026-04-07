'use client';

import {
    AreaChart, Area, XAxis, YAxis, CartesianGrid, Tooltip, ResponsiveContainer, Legend,
} from 'recharts';
import { format, subDays } from 'date-fns';

export interface TrendDataPoint {
    date: string;
    critical?: number;
    high?: number;
    medium?: number;
    low?: number;
}

interface FindingTrendChartProps {
    data: TrendDataPoint[];
    days?: number;
}

const SEVERITY_LINES = [
    { key: 'critical', color: '#ef4444', label: 'Critical' },
    { key: 'high',     color: '#f97316', label: 'High' },
    { key: 'medium',   color: '#eab308', label: 'Medium' },
    { key: 'low',      color: '#3b82f6', label: 'Low' },
];

const CustomTooltip = ({ active, payload, label }: any) => {
    if (!active || !payload?.length) return null;
    return (
        <div className="bg-background/90 backdrop-blur-sm border border-border rounded-xl px-4 py-3 shadow-lg">
            <p className="text-xs font-semibold text-muted-foreground mb-2">{label}</p>
            {payload.map((p: any) => (
                <div key={p.dataKey} className="flex items-center gap-2 text-xs">
                    <div className="h-2 w-2 rounded-full" style={{ backgroundColor: p.color }} />
                    <span className="text-muted-foreground capitalize">{p.dataKey}</span>
                    <span className="ml-auto font-mono font-bold" style={{ color: p.color }}>{p.value}</span>
                </div>
            ))}
        </div>
    );
};

function generateEmptyData(days: number): TrendDataPoint[] {
    return Array.from({ length: days }, (_, i) => ({
        date: format(subDays(new Date(), days - 1 - i), 'MMM d'),
        critical: 0,
        high: 0,
        medium: 0,
        low: 0,
    }));
}

export function FindingTrendChart({ data, days = 30 }: FindingTrendChartProps) {
    const chartData = data.length > 0 ? data : generateEmptyData(days);

    return (
        <ResponsiveContainer width="100%" height="100%">
            <AreaChart data={chartData} margin={{ top: 4, right: 4, left: -20, bottom: 0 }}>
                <defs>
                    {SEVERITY_LINES.map(s => (
                        <linearGradient key={s.key} id={`grad-${s.key}`} x1="0" y1="0" x2="0" y2="1">
                            <stop offset="5%" stopColor={s.color} stopOpacity={0.3} />
                            <stop offset="95%" stopColor={s.color} stopOpacity={0} />
                        </linearGradient>
                    ))}
                </defs>

                <CartesianGrid strokeDasharray="3 3" stroke="hsl(var(--border)/0.4)" vertical={false} />
                <XAxis
                    dataKey="date"
                    tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                    tickLine={false}
                    axisLine={false}
                    interval={Math.floor(chartData.length / 6)}
                />
                <YAxis
                    tick={{ fontSize: 11, fill: 'hsl(var(--muted-foreground))' }}
                    tickLine={false}
                    axisLine={false}
                    allowDecimals={false}
                />
                <Tooltip content={<CustomTooltip />} />

                {SEVERITY_LINES.map(s => (
                    <Area
                        key={s.key}
                        type="monotone"
                        dataKey={s.key}
                        stroke={s.color}
                        strokeWidth={2}
                        fill={`url(#grad-${s.key})`}
                        dot={false}
                        activeDot={{ r: 4, strokeWidth: 0 }}
                    />
                ))}
            </AreaChart>
        </ResponsiveContainer>
    );
}
