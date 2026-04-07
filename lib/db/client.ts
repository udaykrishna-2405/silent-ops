import { DatabaseClient } from './types';
import { SupabaseProvider } from './providers/supabase';

// Singleton instance
let dbInstance: DatabaseClient | null = null;

export function getDbClient(): DatabaseClient {
    if (dbInstance) return dbInstance;

    // Always use Supabase cloud provider
    dbInstance = new SupabaseProvider();

    return dbInstance;
}

// Export a pre-initialized instance for easy import
export const db = getDbClient();
