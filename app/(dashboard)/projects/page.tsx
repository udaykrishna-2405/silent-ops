'use client';

import { useState, useEffect } from 'react';
import { db } from '@/lib/db/client';
import { Project } from '@/lib/db/types';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
    Dialog,
    DialogContent,
    DialogDescription,
    DialogFooter,
    DialogHeader,
    DialogTitle,
    DialogTrigger,
} from '@/components/ui/dialog';
import { Plus, Folder, Globe, Search, MoreVertical, Calendar, ArrowRight } from 'lucide-react';
import { Badge } from '@/components/ui/badge';
import Link from 'next/link';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';
import { DropdownMenu, DropdownMenuContent, DropdownMenuItem, DropdownMenuTrigger } from '@/components/ui/dropdown-menu';

export default function ProjectsPage() {
    const [projects, setProjects] = useState<Project[]>([]);
    const [loading, setLoading] = useState(true);
    const [open, setOpen] = useState(false);

    // Form State
    const [newProjectName, setNewProjectName] = useState('');
    const [newProjectDesc, setNewProjectDesc] = useState('');
    const [creating, setCreating] = useState(false);

    useEffect(() => {
        fetchProjects();
    }, []);

    async function fetchProjects() {
        setLoading(true);
        try {
            const user = await db.getCurrentUser();
            if (user && user.organization_id) {
                const data = await db.getProjects(user.organization_id);
                setProjects(data);
            }
        } catch (error) {
            console.error("Failed to load projects", error);
        } finally {
            setLoading(false);
        }
    }

    async function handleCreateProject() {
        setCreating(true);
        try {
            const user = await db.getCurrentUser();

            if (user && user.organization_id) {
                const newProject = await db.createProject({
                    organization_id: user.organization_id,
                    name: newProjectName,
                    description: newProjectDesc,
                    type: 'web', // default for now
                });

                if (newProject) {
                    setNewProjectName('');
                    setNewProjectDesc('');
                    setOpen(false);
                    fetchProjects();
                }
            }
        } catch (error) {
            console.error("Failed to create project", error);
        } finally {
            setCreating(false);
        }
    }

    return (
        <div className="space-y-8 animate-fade-in">
            <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
                <div>
                    <h2 className="text-3xl font-bold tracking-tight">Projects</h2>
                    <p className="text-muted-foreground mt-1">
                        Manage your targets and testing scope.
                    </p>
                </div>

                <div className="flex items-center gap-3">
                    <div className="relative hidden md:block">
                        <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
                        <Input placeholder="Search projects..." className="pl-9 w-[250px] bg-background/50" />
                    </div>

                    <Dialog open={open} onOpenChange={setOpen}>
                        <DialogTrigger asChild>
                            <Button className="glow-sm">
                                <Plus className="mr-2 h-4 w-4" /> New Project
                            </Button>
                        </DialogTrigger>
                        <DialogContent className="glass-card sm:max-w-[425px]">
                            <DialogHeader>
                                <DialogTitle>Create Project</DialogTitle>
                                <DialogDescription>
                                    Add a new application or API to monitor.
                                </DialogDescription>
                            </DialogHeader>
                            <div className="grid gap-4 py-4">
                                <div className="space-y-2">
                                    <Label htmlFor="name">Project Name</Label>
                                    <Input
                                        id="name"
                                        value={newProjectName}
                                        onChange={(e) => setNewProjectName(e.target.value)}
                                        placeholder="e.g. Corporate Website"
                                        className="bg-background/50"
                                    />
                                </div>
                                <div className="space-y-2">
                                    <Label htmlFor="desc">Description</Label>
                                    <Input
                                        id="desc"
                                        value={newProjectDesc}
                                        onChange={(e) => setNewProjectDesc(e.target.value)}
                                        placeholder="Brief description of the target..."
                                        className="bg-background/50"
                                    />
                                </div>
                            </div>
                            <DialogFooter>
                                <Button onClick={handleCreateProject} disabled={creating} className="w-full">
                                    {creating ? 'Creating...' : 'Create Project'}
                                </Button>
                            </DialogFooter>
                        </DialogContent>
                    </Dialog>
                </div>
            </div>

            {loading ? (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
                    {[1, 2, 3].map((i) => (
                        <div key={i} className="h-48 rounded-xl bg-card/30 animate-pulse" />
                    ))}
                </div>
            ) : projects.length === 0 ? (
                <div className="flex flex-col items-center justify-center py-20 bg-card/20 border border-dashed border-border/50 rounded-xl">
                    <div className="h-16 w-16 bg-primary/10 rounded-full flex items-center justify-center mb-4">
                        <Folder className="h-8 w-8 text-primary" />
                    </div>
                    <h3 className="text-xl font-semibold mb-2">No projects yet</h3>
                    <p className="text-muted-foreground max-w-sm text-center mb-6">
                        Get started by creating your first project to scan.
                    </p>
                    <Button onClick={() => setOpen(true)} className="glow-sm">
                        <Plus className="mr-2 h-4 w-4" /> Create Project
                    </Button>
                </div>
            ) : (
                <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3 xl:grid-cols-4">
                    {projects.map((project, i) => (
                        <div
                            key={project.id}
                            className="glass-card group flex flex-col p-5 hover:border-primary/40 transition-all duration-200 animate-slide-in-left"
                            style={{ animationDelay: `${i * 50}ms` }}
                        >
                            <div className="flex items-start justify-between mb-4">
                                <div className="flex items-center gap-3">
                                    <div className="h-10 w-10 rounded-lg bg-violet-500/10 border border-violet-500/20 flex items-center justify-center group-hover:scale-105 transition-transform">
                                        <Globe className="h-5 w-5 text-violet-500" />
                                    </div>
                                    <div>
                                        <h3 className="font-semibold leading-tight group-hover:text-primary transition-colors">{project.name}</h3>
                                        <Badge variant="outline" className="mt-1 text-[10px] h-5">{project.type}</Badge>
                                    </div>
                                </div>
                                <DropdownMenu>
                                    <DropdownMenuTrigger asChild>
                                        <Button variant="ghost" className="h-8 w-8 p-0 text-muted-foreground hover:text-foreground">
                                            <MoreVertical className="h-4 w-4" />
                                        </Button>
                                    </DropdownMenuTrigger>
                                    <DropdownMenuContent align="end">
                                        <DropdownMenuItem>Edit Details</DropdownMenuItem>
                                        <DropdownMenuItem className="text-destructive">Archive Project</DropdownMenuItem>
                                    </DropdownMenuContent>
                                </DropdownMenu>
                            </div>

                            <p className="text-sm text-muted-foreground line-clamp-2 flex-grow mb-6">
                                {project.description || "No description provided."}
                            </p>

                            <div className="mt-auto pt-4 border-t border-border/40 flex items-center justify-between text-xs text-muted-foreground">
                                <div className="flex items-center gap-1">
                                    <Calendar className="h-3 w-3" />
                                    {new Date(project.created_at).toLocaleDateString()}
                                </div>

                                <Link href={`/dashboard/projects/${project.id}`}>
                                    <Button size="sm" variant="ghost" className="h-7 hover:bg-primary/10 hover:text-primary -mr-2">
                                        Open
                                        <ArrowRight className="ml-1 h-3 w-3" />
                                    </Button>
                                </Link>
                            </div>
                        </div>
                    ))}
                </div>
            )}
        </div>
    );
}
