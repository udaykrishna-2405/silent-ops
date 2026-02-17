import { DatabaseClient, DbUser, NewProject, Project, DashboardStats } from '../types';

export class SqliteProvider implements DatabaseClient {
    async getCurrentUser(): Promise<DbUser | null> {
        // Keeps user mock for simplicity as auth is separate
        return {
            id: 'local-user-id',
            email: 'local@silentops.desktop',
            organization_id: 'default-local-org'
        };
    }

    async getProjects(organizationId: string): Promise<Project[]> {
        console.log('[SQLite] Fetching projects for org:', organizationId);
        // @ts-ignore
        if (typeof window !== 'undefined' && window.electronAPI?.db) {
            // @ts-ignore
            return await window.electronAPI.db.getProjects(organizationId);
        }
        return [];
    }

    async createProject(project: NewProject): Promise<Project | null> {
        console.log('[SQLite] Creating project:', project);
        // @ts-ignore
        if (typeof window !== 'undefined' && window.electronAPI?.db) {
            // @ts-ignore
            return await window.electronAPI.db.createProject(project);
        }
        return null;
    }

    async getDashboardStats(organizationId: string): Promise<DashboardStats> {
        // @ts-ignore
        if (typeof window !== 'undefined' && window.electronAPI?.db) {
            // @ts-ignore
            return await window.electronAPI.db.getStats(organizationId);
        }
        return {
            totalProjects: 0,
            activeScans: 0,
            totalVulnerabilities: 0,
            securityScore: 0,
            activity: [],
            trends: []
        };
    }
}
