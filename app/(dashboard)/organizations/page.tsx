import { getOrganizations } from '@/lib/actions/organizations';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Building2, Plus, ArrowRight, Settings, Users } from 'lucide-react';
import { Badge } from '@/components/ui/badge';

export default async function OrganizationsPage() {
    const orgs = await getOrganizations();

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">Organizations</h2>
                    <p className="text-muted-foreground mt-1">
                        Manage your teams and workspaces.
                    </p>
                </div>
                <Button asChild className="glow-sm">
                    <Link href="/organizations/create">
                        <Plus className="mr-2 h-4 w-4" />
                        New Organization
                    </Link>
                </Button>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {orgs.map((org) => (
                    <Card key={org.id} className="glass-card border-border/50 hover:border-primary/50 transition-colors group">
                        <CardHeader className="flex flex-row items-center justify-between space-y-0 pb-2">
                            <CardTitle className="font-bold text-xl truncate">{org.name}</CardTitle>
                            <Building2 className="h-5 w-5 text-muted-foreground group-hover:text-primary transition-colors" />
                        </CardHeader>
                        <CardContent>
                            <CardDescription className="line-clamp-2 min-h-[40px]">
                                {org.type === 'personal' ? 'Personal Workspace' : 'Team Workspace'}
                            </CardDescription>
                            <div className="mt-4 flex gap-2">
                                <Badge variant="secondary" className="capitalize">
                                    {org.role}
                                </Badge>
                                <Badge variant="outline" className="font-mono text-xs">
                                    {org.slug}
                                </Badge>
                            </div>
                        </CardContent>
                        <CardFooter className="flex justify-between border-t border-border/50 pt-4">
                            <Button variant="ghost" size="sm" asChild>
                                <Link href={`/organizations/${org.id}/settings`}>
                                    <Settings className="mr-2 h-4 w-4" />
                                    Settings
                                </Link>
                            </Button>
                            <Button size="sm" asChild>
                                <Link href={`/dashboard?org=${org.id}`}>
                                    Enter
                                    <ArrowRight className="ml-2 h-4 w-4" />
                                </Link>
                            </Button>
                        </CardFooter>
                    </Card>
                ))}

                {/* Create New Card */}
                <Link href="/organizations/create" className="block h-full">
                    <Card className="h-full glass-card border-dashed border-border hover:border-primary/50 hover:bg-muted/50 transition-all flex flex-col items-center justify-center text-center p-6 cursor-pointer">
                        <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
                            <Plus className="h-6 w-6 text-muted-foreground" />
                        </div>
                        <h3 className="font-semibold text-lg">Create Organization</h3>
                        <p className="text-sm text-muted-foreground mt-1">
                            Start a new workspace for your team
                        </p>
                    </Card>
                </Link>
            </div>
        </div>
    );
}
