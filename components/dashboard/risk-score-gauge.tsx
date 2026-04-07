'use client';

import { useEffect, useState } from 'react';

interface RiskScoreGaugeProps {
    score: number; // 0–100
    size?: number;
    label?: string;
}

function getScoreColor(score: number): string {
    if (score <= 25) return '#22c55e';   // green-500
    if (score <= 50) return '#eab308';   // yellow-500
    if (score <= 75) return '#f97316';   // orange-500
    return '#ef4444';                     // red-500
}

function getScoreLabel(score: number): string {
    if (score <= 25) return 'Low Risk';
    if (score <= 50) return 'Medium Risk';
    if (score <= 75) return 'High Risk';
    return 'Critical Risk';
}

export function RiskScoreGauge({ score, size = 160, label = 'Risk Score' }: RiskScoreGaugeProps) {
    const [animatedScore, setAnimatedScore] = useState(0);

    useEffect(() => {
        const duration = 1200;
        const start = Date.now();
        const from = 0;
        const to = Math.min(100, Math.max(0, score));

        const tick = () => {
            const elapsed = Date.now() - start;
            const progress = Math.min(elapsed / duration, 1);
            const eased = 1 - Math.pow(1 - progress, 3); // ease-out-cubic
            setAnimatedScore(Math.round(from + (to - from) * eased));
            if (progress < 1) requestAnimationFrame(tick);
        };

        requestAnimationFrame(tick);
    }, [score]);

    const strokeWidth = size * 0.1;
    const radius = (size - strokeWidth) / 2;
    const center = size / 2;
    const arcAngle = 220; // degrees of arc
    const startAngle = 160; // start angle (degrees, from 3-o'clock direction)
    const endAngle = startAngle + arcAngle;

    function polarToCartesian(angleDeg: number) {
        const rad = ((angleDeg - 90) * Math.PI) / 180;
        return {
            x: center + radius * Math.cos(rad),
            y: center + radius * Math.sin(rad),
        };
    }

    function arcPath(fromDeg: number, toDeg: number) {
        const start = polarToCartesian(fromDeg);
        const end = polarToCartesian(toDeg);
        const largeArc = toDeg - fromDeg > 180 ? 1 : 0;
        return `M ${start.x} ${start.y} A ${radius} ${radius} 0 ${largeArc} 1 ${end.x} ${end.y}`;
    }

    const fillAngle = startAngle + (arcAngle * animatedScore) / 100;
    const color = getScoreColor(animatedScore);

    return (
        <div className="flex flex-col items-center gap-1">
            <svg width={size} height={size} className="overflow-visible">
                <defs>
                    <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                        <stop offset="0%" stopColor="#22c55e" />
                        <stop offset="33%" stopColor="#eab308" />
                        <stop offset="66%" stopColor="#f97316" />
                        <stop offset="100%" stopColor="#ef4444" />
                    </linearGradient>
                </defs>

                {/* Background track */}
                <path
                    d={arcPath(startAngle, endAngle)}
                    fill="none"
                    stroke="hsl(var(--border))"
                    strokeWidth={strokeWidth}
                    strokeLinecap="round"
                />

                {/* Filled arc */}
                {animatedScore > 0 && (
                    <path
                        d={arcPath(startAngle, fillAngle)}
                        fill="none"
                        stroke={color}
                        strokeWidth={strokeWidth}
                        strokeLinecap="round"
                        style={{ filter: `drop-shadow(0 0 6px ${color}60)` }}
                    />
                )}

                {/* Center score */}
                <text
                    x={center}
                    y={center - size * 0.04}
                    textAnchor="middle"
                    fontSize={size * 0.24}
                    fontWeight="700"
                    fill={color}
                    className="font-mono"
                >
                    {animatedScore}
                </text>
                <text
                    x={center}
                    y={center + size * 0.14}
                    textAnchor="middle"
                    fontSize={size * 0.09}
                    fill="hsl(var(--muted-foreground))"
                >
                    {getScoreLabel(animatedScore)}
                </text>
            </svg>
            <p className="text-xs text-muted-foreground font-medium -mt-2">{label}</p>
        </div>
    );
}
