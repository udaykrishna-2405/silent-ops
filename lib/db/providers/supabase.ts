import { DatabaseClient, DbUser, NewProject, Project } from '../types';
import { createClient } from '@/lib/supabase/client';

export class SupabaseProvider implements DatabaseClient {
    private supabase = createClient();

    async getCurrentUser(): Promise<DbUser | null> {
        const { data: { user } } = await this.supabase.auth.getUser();
        if (!user) return null;

        // Fetch Organization membership
        // Assuming single org for MVP as per current logic
        const { data: member } = await this.supabase
            .from('organization_members')
            .select('organization_id')
            .eq('user_id', user.id)
            .single();

        return {
            id: user.id,
            email: user.email,
            organization_id: member?.organization_id
        };
    }

    async getProjects(organizationId: string): Promise<Project[]> {
        const { data, error } = await this.supabase
            .from('projects')
            .select('*')
            .eq('organization_id', organizationId)
            .order('created_at', { ascending: false });

        if (error) {
            console.error('Error fetching projects:', error);
            return [];
        }
        return data as Project[];
    }

    async createProject(project: NewProject): Promise<Project | null> {
        const { data, error } = await this.supabase
            .from('projects')
            .insert(project)
            .select()
            .single();

        if (error) {
            console.error('Error creating project:', error);
            return null;
        }
        return data as Project;
    }

    async getDashboardStats(organizationId: string): Promise<DashboardStats> {
        const { count: projectCount } = await this.supabase
            .from('projects')
            .select('*', { count: 'exact', head: true })
            .eq('organization_id', organizationId);

        // Mocking other stats for MVP as tables might not exist or be populated
        return {
            totalProjects: projectCount || 0,
            activeScans: 3, // Mock
            totalVulnerabilities: 12, // Mock
            securityScore: 85, // Mock
            activity: [
                { id: '1', user: "Admin", action: "Started SAST Scan on", target: "Project Alpha", time: "2m ago", type: 'info' },
                { id: '2', user: "Dev Team", action: "Fixed SQL Injection in", target: "Auth API", time: "1h ago", type: 'success' },
                { id: '3', user: "System", action: "Detected High Risk Vuln in", target: "billing-service", time: "3h ago", type: 'error' },
                { id: '4', user: "Admin", action: "Updated security policies", target: "", time: "5h ago", type: 'warning' },
            ],
            trends: [
                { date: 'Mon', critical: 2, high: 5, medium: 10, low: 15 },
                { date: 'Tue', critical: 3, high: 4, medium: 12, low: 18 },
                { date: 'Wed', critical: 1, high: 6, medium: 8, low: 12 },
                { date: 'Thu', critical: 4, high: 3, medium: 15, low: 20 },
                { date: 'Fri', critical: 2, high: 2, medium: 9, low: 14 },
                { date: 'Sat', critical: 1, high: 1, medium: 5, low: 8 },
                { date: 'Sun', critical: 0, high: 1, medium: 4, low: 6 },
            ]
        };
    }
}
import { DashboardStats } from '../types';
