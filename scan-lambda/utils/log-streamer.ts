// scan-lambda/utils/log-streamer.ts
// Real-time log streaming to Supabase scan_logs table
// Frontend subscribes via Supabase Realtime

import { getSupabase } from './supabase-client';

export type LogLevel = 'info' | 'success' | 'warning' | 'error' | 'debug';

export async function log(
  scanId: string,
  level: LogLevel,
  message: string,
  phase?: string,
  metadata?: Record<string, any>
) {
  console.log(`[${level.toUpperCase()}] [${phase ?? 'general'}] ${message}`);
  try {
    await getSupabase().from('scan_logs').insert({
      scan_id: scanId,
      level,
      message,
      phase: phase ?? null,
      metadata: metadata ?? {},
      timestamp: new Date().toISOString(),
    });
  } catch (err) {
    // Never let logging break the scan
    console.error('Failed to stream log:', err);
  }
}

export async function logBatch(
  scanId: string,
  entries: Array<{ level: LogLevel; message: string; phase?: string }>
) {
  try {
    await getSupabase().from('scan_logs').insert(
      entries.map((e) => ({
        scan_id: scanId,
        level: e.level,
        message: e.message,
        phase: e.phase ?? null,
        timestamp: new Date().toISOString(),
      }))
    );
  } catch (err) {
    console.error('Failed to batch log:', err);
  }
}
