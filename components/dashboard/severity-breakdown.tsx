'use client';

import { PieChart, Pie, Cell, Tooltip, ResponsiveContainer, Legend } from 'recharts';

interface SeverityData {
    critical: number;
    high: number;
    medium: number;
    low: number;
    info: number;
}

interface SeverityBreakdownProps {
    data: SeverityData;
    compact?: boolean;
}

const SEVERITY_CONFIG = [
    { key: 'critical', label: 'Critical', color: '#ef4444' },
    { key: 'high',     label: 'High',     color: '#f97316' },
    { key: 'medium',   label: 'Medium',   color: '#eab308' },
    { key: 'low',      label: 'Low',      color: '#3b82f6' },
    { key: 'info',     label: 'Info',     color: '#6b7280' },
];

const CustomTooltip = ({ active, payload }: any) => {
    if (!active || !payload?.length) return null;

    return (
        <div className="bg-background/90 backdrop-blur-sm border border-border rounded-lg px-3 py-2 shadow-lg">
            <p className="text-sm font-semibold" style={{ color: payload[0].payload.color }}>
                {payload[0].name}
            </p>
            <p className="text-xs text-muted-foreground">
                {payload[0].value} finding{payload[0].value !== 1 ? 's' : ''}
            </p>
        </div>
    );
};

export function SeverityBreakdown({ data, compact = false }: SeverityBreakdownProps) {
    const chartData = SEVERITY_CONFIG
        .map(cfg => ({
            name: cfg.label,
            value: data[cfg.key as keyof SeverityData] ?? 0,
            color: cfg.color,
        }))
        .filter(d => d.value > 0);

    const total = chartData.reduce((s, d) => s + d.value, 0);

    if (total === 0) {
        return (
            <div className="flex flex-col items-center justify-center h-32 text-muted-foreground gap-2">
                <div className="h-10 w-10 rounded-full bg-emerald-500/10 flex items-center justify-center text-emerald-400 text-xl">✓</div>
                <p className="text-sm font-medium text-emerald-400">No open findings</p>
            </div>
        );
    }

    return (
        <div className="w-full">
            <ResponsiveContainer width="100%" height={compact ? 180 : 220}>
                <PieChart>
                    <Pie
                        data={chartData}
                        cx="50%"
                        cy="50%"
                        innerRadius={compact ? '55%' : '55%'}
                        outerRadius={compact ? '80%' : '80%'}
                        paddingAngle={2}
                        dataKey="value"
                        stroke="none"
                    >
                        {chartData.map((entry, index) => (
                            <Cell
                                key={index}
                                fill={entry.color}
                                style={{ filter: `drop-shadow(0 0 4px ${entry.color}50)` }}
                            />
                        ))}
                    </Pie>
                    <Tooltip content={<CustomTooltip />} />
                </PieChart>
            </ResponsiveContainer>

            {/* Legend */}
            <div className="grid grid-cols-2 gap-x-4 gap-y-1.5 mt-2">
                {chartData.map(d => (
                    <div key={d.name} className="flex items-center gap-2 text-xs">
                        <div className="h-2 w-2 rounded-full shrink-0" style={{ backgroundColor: d.color }} />
                        <span className="text-muted-foreground">{d.name}</span>
                        <span className="ml-auto font-mono font-semibold" style={{ color: d.color }}>{d.value}</span>
                    </div>
                ))}
            </div>

            <div className="mt-3 pt-3 border-t border-border/50">
                <p className="text-xs text-muted-foreground text-center">
                    <span className="font-bold text-foreground text-sm">{total}</span> total open findings
                </p>
            </div>
        </div>
    );
}
