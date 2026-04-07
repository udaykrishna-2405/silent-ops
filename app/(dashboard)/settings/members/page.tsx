import { getOrgMembers, getAuditLogs } from '@/lib/actions/organizations';
import { getUserPrimaryOrgId } from '@/lib/rbac';
import { DEMO_MODE } from '@/lib/demo';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { Badge } from '@/components/ui/badge';
import { Users, Shield } from 'lucide-react';
import InviteMemberForm from './invite-form';
import MemberActions from './member-actions';

export default async function MembersPage() {
    const orgId = DEMO_MODE ? 'demo-org-001' : await getUserPrimaryOrgId();
    const members = orgId ? await getOrgMembers(orgId) : [];

    const roleColors: Record<string, string> = {
        owner: 'bg-yellow-500/10 text-yellow-400 border-yellow-500/20',
        admin: 'bg-primary/10 text-primary border-primary/20',
        security_lead: 'bg-purple-500/10 text-purple-400 border-purple-500/20',
        developer: 'bg-blue-500/10 text-blue-400 border-blue-500/20',
        viewer: 'bg-muted text-muted-foreground border-border',
    };

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">Team Members</h2>
                    <p className="text-muted-foreground mt-1">Manage your organization's team and access levels.</p>
                </div>
            </div>

            {/* Invite Form */}
            {orgId && <InviteMemberForm organizationId={orgId} />}

            {/* Members List */}
            <Card className="glass-card border-border/50">
                <CardHeader>
                    <CardTitle className="flex items-center gap-2">
                        <Users className="h-5 w-5 text-primary" />
                        Current Members
                    </CardTitle>
                    <CardDescription>{members.length} member{members.length !== 1 ? 's' : ''} in your organization</CardDescription>
                </CardHeader>
                <CardContent>
                    <div className="space-y-3">
                        {members.map((member: any) => (
                            <div key={member.id} className="flex items-center justify-between p-4 rounded-lg bg-muted/30 border border-border/50 hover:bg-muted/50 transition-colors">
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 rounded-full bg-primary/10 flex items-center justify-center">
                                        <span className="text-sm font-bold text-primary">
                                            {(member.profiles?.full_name ?? member.profiles?.email ?? 'U')[0].toUpperCase()}
                                        </span>
                                    </div>
                                    <div>
                                        <p className="font-medium text-sm">{member.profiles?.full_name ?? 'Unknown User'}</p>
                                        <p className="text-xs text-muted-foreground">{member.profiles?.email}</p>
                                    </div>
                                </div>
                                <div className="flex items-center gap-3">
                                    <Badge variant="outline" className={`capitalize text-xs ${roleColors[member.role] ?? ''}`}>
                                        <Shield className="h-3 w-3 mr-1" />
                                        {member.role.replace('_', ' ')}
                                    </Badge>
                                    {orgId && <MemberActions organizationId={orgId} userId={member.user_id} role={member.role} />}
                                </div>
                            </div>
                        ))}
                    </div>
                </CardContent>
            </Card>
        </div>
    );
}
