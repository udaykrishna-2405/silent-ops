import { DatabaseClient } from './types';
import { SupabaseProvider } from './providers/supabase';
import { SqliteProvider } from './providers/sqlite';

// Singleton instance
let dbInstance: DatabaseClient | null = null;

export function getDbClient(): DatabaseClient {
    if (dbInstance) return dbInstance;

    const mode = process.env.NEXT_PUBLIC_DB_MODE || 'cloud';

    if (mode === 'local') {
        console.log('🔌 SilentOps running in LOCAL DATABASE mode');
        dbInstance = new SqliteProvider();
    } else {
        // Default to Cloud/Supabase
        // console.log('☁️ SilentOps running in CLOUD DATABASE mode');
        dbInstance = new SupabaseProvider();
    }

    return dbInstance!;
}

// Export a pre-initialized instance for easy import
export const db = getDbClient();
