'use client';

import { useFormState } from 'react-dom';
import { inviteMember } from '@/lib/actions/organizations';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from '@/components/ui/select';
import { Card, CardContent, CardDescription, CardHeader, CardTitle } from '@/components/ui/card';
import { UserPlus, Send } from 'lucide-react';

export default function InviteMemberForm({ organizationId }: { organizationId: string }) {
    const [state, action] = useFormState(inviteMember, {});

    return (
        <Card className="glass-card border-border/50">
            <CardHeader>
                <CardTitle className="flex items-center gap-2">
                    <UserPlus className="h-5 w-5 text-primary" />
                    Invite Team Member
                </CardTitle>
                <CardDescription>Send an invitation link (valid for 48 hours).</CardDescription>
            </CardHeader>
            <CardContent>
                <form action={action} className="flex flex-col sm:flex-row gap-3">
                    <input type="hidden" name="organization_id" value={organizationId} />
                    <Input name="email" type="email" placeholder="colleague@company.com" required className="h-10 flex-1 bg-background/50" />
                    <select name="role" className="h-10 px-3 rounded-md border border-border bg-background/50 text-sm">
                        <option value="viewer">Viewer</option>
                        <option value="developer" selected>Developer</option>
                        <option value="security_lead">Security Lead</option>
                        <option value="admin">Admin</option>
                    </select>
                    <Button type="submit" className="glow-sm shrink-0">
                        <Send className="h-4 w-4 mr-2" />
                        Send Invite
                    </Button>
                </form>
                {state.message && (
                    <p className={`text-sm mt-2 ${state.success ? 'text-emerald-500' : 'text-destructive'}`}>
                        {state.message}
                    </p>
                )}
            </CardContent>
        </Card>
    );
}
