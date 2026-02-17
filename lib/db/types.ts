export type Project = {
    id: string;
    organization_id: string;
    name: string;
    description: string;
    type: string;
    created_at: string;
};

export type NewProject = {
    organization_id: string;
    name: string;
    description: string;
    type: string;
};

// Generic User/Member type to abstract auth details mostly
export type DbUser = {
    id: string;
    email?: string;
    organization_id?: string;
};

export interface DatabaseClient {
    // Auth & Identity
    /**
     * Resolves the current user and their primary organization.
     * In Cloud mode: Uses Supabase Auth.
     * In Local mode: Returns the local desktop user.
     */
    getCurrentUser(): Promise<DbUser | null>;

    // Projects
    getProjects(organizationId: string): Promise<Project[]>;
    createProject(project: NewProject): Promise<Project | null>;

    // Dashboard
    getDashboardStats(organizationId: string): Promise<DashboardStats>;
}

export type ActivityLog = {
    id: string;
    user: string;
    action: string;
    target: string;
    time: string;
    type: 'success' | 'warning' | 'error' | 'info';
};

export type VulnerabilityTrend = {
    date: string;
    critical: number;
    high: number;
    medium: number;
    low: number;
};

export type DashboardStats = {
    totalProjects: number;
    activeScans: number;
    totalVulnerabilities: number;
    securityScore: number;
    activity: ActivityLog[];
    trends: VulnerabilityTrend[];
};
