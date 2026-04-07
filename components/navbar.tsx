"use client";

import { Button } from "@/components/ui/button";
import { useRouter, usePathname } from "next/navigation";
import { LogOut, Bell, User, Search, Settings, ShieldAlert, ChevronRight, Home } from "lucide-react";
import {
    DropdownMenu,
    DropdownMenuContent,
    DropdownMenuItem,
    DropdownMenuLabel,
    DropdownMenuSeparator,
    DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Avatar, AvatarFallback, AvatarImage } from "@/components/ui/avatar";
import Link from "next/link";
import React from 'react';

const DEMO_MODE = process.env.NEXT_PUBLIC_DEMO_MODE === "true" || false;

interface NavbarProps {
    user?: {
        id?: string;
        email?: string;
        user_metadata?: {
            full_name?: string;
            avatar_url?: string;
        };
    } | null;
}

export const Navbar = ({ user }: NavbarProps) => {
    const router = useRouter();
    const pathname = usePathname();

    const isDemoMode = user?.id === "demo-user-001";

    const handleSignOut = async () => {
        if (isDemoMode) return;
        const { createClient } = await import("@/lib/supabase/client");
        const supabase = createClient();
        await supabase.auth.signOut();
        router.push("/");
        router.refresh();
    };

    const displayName = user?.user_metadata?.full_name || user?.email?.split('@')[0] || 'User';
    const displayEmail = user?.email || '';
    const avatarUrl = user?.user_metadata?.avatar_url || '';
    const initials = displayName.slice(0, 2).toUpperCase();

    // Generate breadcrumbs based on pathname
    const pathSegments = pathname.split('/').filter(Boolean);
    const breadcrumbs = [];
    
    // Always start with home
    breadcrumbs.push(
        <Link key="home" href="/" className="flex items-center text-muted-foreground hover:text-foreground transition-colors">
            <Home className="h-3.5 w-3.5" />
        </Link>
    );

    let currentPath = '';
    pathSegments.forEach((segment, index) => {
        currentPath += `/${segment}`;
        const isLast = index === pathSegments.length - 1;
        // Basic formatting for ids vs names (e.g., capitalize, replace hyphens)
        let label = segment.replace(/-/g, ' ');
        if (segment.length > 20) {
            label = `${segment.substring(0, 8)}...`; // truncate long IDs
        } else {
            label = label.charAt(0).toUpperCase() + label.slice(1);
        }

        breadcrumbs.push(
            <ChevronRight key={`sep-${index}`} className="h-3.5 w-3.5 text-muted-foreground/50 mx-1 shrink-0" />
        );

        if (isLast) {
            breadcrumbs.push(
                <span key={currentPath} className="text-sm font-medium text-foreground truncate max-w-[150px] md:max-w-none">
                    {label}
                </span>
            );
        } else {
            breadcrumbs.push(
                <Link key={currentPath} href={currentPath} className="text-sm font-medium text-muted-foreground hover:text-foreground transition-colors truncate max-w-[100px] md:max-w-none">
                    {label}
                </Link>
            );
        }
    });

    return (
        <div className="flex items-center justify-between p-4 border-b border-border/40 bg-background/50 backdrop-blur-xl sticky top-0 z-50">
            {/* Breadcrumbs (Left side) */}
            <div className="flex items-center overflow-x-auto no-scrollbar">
               {breadcrumbs}
            </div>

            <div className="flex items-center gap-4 ml-auto">
                {/* Search Bar */}
                <div className="hidden md:flex items-center gap-2 bg-muted/50 px-3 py-1.5 rounded-lg border border-border/50 text-muted-foreground w-64 hover:border-primary/50 transition-colors">
                    <Search className="h-4 w-4" />
                    <input
                        type="text"
                        placeholder="Search..."
                        className="bg-transparent border-none outline-none text-sm w-full placeholder:text-muted-foreground/70"
                    />
                    <kbd className="hidden lg:inline-flex h-5 items-center gap-1 rounded border bg-muted px-1.5 font-mono text-[10px] font-medium text-muted-foreground opacity-100">
                        <span className="text-xs">⌘</span>K
                    </kbd>
                </div>

                {/* Demo Mode Badge */}
                {isDemoMode && (
                    <div className="hidden sm:flex items-center gap-1.5 px-3 py-1.5 rounded-full bg-amber-500/10 border border-amber-500/30 text-amber-400 text-xs font-semibold tracking-wide animate-pulse">
                        <ShieldAlert className="h-3.5 w-3.5" />
                        <span>DEMO</span>
                    </div>
                )}

                {/* Notifications */}
                <Button variant="ghost" size="icon" className="relative hover:bg-primary/10 hover:text-primary transition-colors">
                    <Bell className="h-5 w-5" />
                    <span className="absolute top-2 right-2 h-2 w-2 rounded-full bg-primary animate-pulse" />
                </Button>

                {/* User Profile */}
                <DropdownMenu>
                    <DropdownMenuTrigger asChild>
                        <Button variant="ghost" className="relative h-9 w-9 rounded-full ring-2 ring-primary/20 hover:ring-primary/50 transition-all">
                            <Avatar className="h-9 w-9">
                                <AvatarImage src={avatarUrl} alt={displayName} />
                                <AvatarFallback className="bg-primary/10 text-primary">{initials}</AvatarFallback>
                            </Avatar>
                        </Button>
                    </DropdownMenuTrigger>
                    <DropdownMenuContent className="w-56" align="end" forceMount>
                        <DropdownMenuLabel className="font-normal">
                            <div className="flex flex-col space-y-1">
                                <p className="text-sm font-medium leading-none">{displayName}</p>
                                <p className="text-xs leading-none text-muted-foreground">
                                    {displayEmail}
                                </p>
                            </div>
                        </DropdownMenuLabel>
                        <DropdownMenuSeparator />
                        <DropdownMenuItem className="cursor-pointer" asChild>
                            <Link href="/settings">
                                <User className="mr-2 h-4 w-4" />
                                <span>Profile</span>
                            </Link>
                        </DropdownMenuItem>
                        <DropdownMenuItem className="cursor-pointer" asChild>
                            <Link href="/settings">
                                <Settings className="mr-2 h-4 w-4" />
                                <span>Settings</span>
                            </Link>
                        </DropdownMenuItem>

                        {!isDemoMode && (
                            <>
                                <DropdownMenuSeparator />
                                <DropdownMenuItem
                                    className="cursor-pointer text-destructive focus:bg-destructive/10 focus:text-destructive"
                                    onClick={handleSignOut}
                                >
                                    <LogOut className="mr-2 h-4 w-4" />
                                    <span>Log out</span>
                                </DropdownMenuItem>
                            </>
                        )}
                    </DropdownMenuContent>
                </DropdownMenu>
            </div>
        </div>
    );
};
