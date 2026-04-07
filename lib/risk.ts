import type { FindingCounts } from '@/types/database';

/**
 * Logarithmic risk score calculator.
 * Returns 0–100 based on finding severity counts.
 */
export function calculateRiskScore(counts: FindingCounts): number {
    const raw = counts.critical * 40 + counts.high * 15 + counts.medium * 5 + counts.low * 1;
    return Math.min(100, Math.round(100 * (1 - Math.exp(-raw / 120))));
}

export type RiskLevel = 'critical' | 'high' | 'medium' | 'low' | 'safe';

export function getRiskLevel(score: number): RiskLevel {
    if (score >= 80) return 'critical';
    if (score >= 60) return 'high';
    if (score >= 40) return 'medium';
    if (score >= 20) return 'low';
    return 'safe';
}
