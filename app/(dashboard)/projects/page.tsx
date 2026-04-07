import { getProjects } from '@/lib/actions/projects';
import { Card, CardContent, CardDescription, CardHeader, CardTitle, CardFooter } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import Link from 'next/link';
import { Layers, Plus, Github, ArrowRight, Trash2 } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import { deleteProjectAction } from '@/lib/actions/projects';

export default async function ProjectsPage() {
    const projects = await getProjects();

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex items-center justify-between">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">Projects</h2>
                    <p className="text-muted-foreground mt-1">
                        Monitor and scan your applications.
                    </p>
                </div>
                <Button asChild className="glow-sm">
                    <Link href="/projects/create">
                        <Plus className="mr-2 h-4 w-4" />
                        New Project
                    </Link>
                </Button>
            </div>

            <div className="grid gap-6 md:grid-cols-2 lg:grid-cols-3">
                {projects.map((project: any) => (
                    <Card key={project.id} className="glass-card border-border/50 hover:border-primary/50 transition-colors group flex flex-col">
                        <CardHeader>
                            <div className="flex justify-between items-start">
                                <Badge variant="outline" className="mb-2 capitalize">{project.type}</Badge>
                                {project.repository_url && (
                                    <Link href={project.repository_url} target="_blank" className="text-muted-foreground hover:text-foreground">
                                        <Github className="h-4 w-4" />
                                    </Link>
                                )}
                            </div>
                            <CardTitle className="font-bold text-xl truncate">{project.name}</CardTitle>
                            <CardDescription className="line-clamp-2 min-h-[40px]">
                                {project.description || "No description provided."}
                            </CardDescription>
                        </CardHeader>
                        <CardContent className="flex-1">
                            <div className="grid grid-cols-2 gap-4 text-sm">
                                <div className="p-3 bg-muted/50 rounded-lg text-center">
                                    <span className="block font-bold text-lg">{project.scans?.[0]?.count || 0}</span>
                                    <span className="text-muted-foreground text-xs">Scans</span>
                                </div>
                                <div className="p-3 bg-muted/50 rounded-lg text-center">
                                    <span className="block font-bold text-lg text-destructive">{project.vulnerabilities?.[0]?.count || 0}</span>
                                    <span className="text-muted-foreground text-xs">Vulns</span>
                                </div>
                            </div>
                        </CardContent>
                        <CardFooter className="flex justify-between border-t border-border/50 pt-4">
                            <form action={deleteProjectAction}>
                                <input type="hidden" name="projectId" value={project.id} />
                                <Button variant="ghost" size="sm" type="submit" className="text-destructive hover:text-destructive hover:bg-destructive/10">
                                    <Trash2 className="h-4 w-4" />
                                </Button>
                            </form>
                            <Button size="sm" asChild>
                                <Link href={`/projects/${project.id}`}>
                                    View Dashboard
                                    <ArrowRight className="ml-2 h-4 w-4" />
                                </Link>
                            </Button>
                        </CardFooter>
                    </Card>
                ))}

                {/* Create New Card */}
                {projects.length === 0 && (
                    <Link href="/projects/create" className="col-span-full">
                        <Card className="h-64 glass-card border-dashed border-border hover:border-primary/50 hover:bg-muted/50 transition-all flex flex-col items-center justify-center text-center p-6 cursor-pointer">
                            <div className="h-12 w-12 rounded-full bg-muted flex items-center justify-center mb-4">
                                <Plus className="h-6 w-6 text-muted-foreground" />
                            </div>
                            <h3 className="font-semibold text-lg">Create Your First Project</h3>
                            <p className="text-sm text-muted-foreground mt-1">
                                Get started by adding a target for security scanning.
                            </p>
                        </Card>
                    </Link>
                )}
            </div>
        </div>
    );
}
