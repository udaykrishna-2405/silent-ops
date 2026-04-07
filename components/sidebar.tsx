'use client';

import { usePathname, useRouter } from 'next/navigation';
import Link from 'next/link';
import { useState, useTransition } from 'react';
import {
    LayoutDashboard, Shield, BarChart, Settings, Network, Smartphone,
    MonitorPlay, Clock, Eye, Activity, Layers, ClipboardCheck,
    Bug, Plug, ChevronDown, Building2, Key, Users, FileText, LogOut, ChevronUp,
    ChevronsUpDown,
} from 'lucide-react';
import { createClient } from '@/lib/supabase/client';
import { Avatar, AvatarFallback } from '@/components/ui/avatar';

const scanningNav = [
    { name: 'SAST', icon: Shield, href: '/sast', color: 'text-blue-400' },
    { name: 'DAST', icon: Shield, href: '/dast', color: 'text-red-400' },
    { name: 'API Testing', icon: Network, href: '/api-testing', color: 'text-green-400' },
    { name: 'E2E Testing', icon: MonitorPlay, href: '/e2e', color: 'text-purple-400' },
    { name: 'Mobile', icon: Smartphone, href: '/mobile', color: 'text-orange-400' },
    { name: 'Visual', icon: Eye, href: '/visual', color: 'text-pink-400' },
    { name: 'Performance', icon: Activity, href: '/performance', color: 'text-yellow-400' },
];

const settingsNav = [
    { name: 'General', icon: Settings, href: '/settings' },
    { name: 'Members', icon: Users, href: '/settings/members' },
    { name: 'API Keys', icon: Key, href: '/settings/api-keys' },
    { name: 'Audit Log', icon: ClipboardCheck, href: '/settings/audit-log' },
];

// Mock org data — in production, loaded from parent layout cookie/context
const DEMO_ORGS = [
    { id: 'demo-org-001', name: 'SilentOps Labs', slug: 'silentops-labs' },
    { id: 'demo-org-002', name: 'Acme Corp', slug: 'acme-corp' },
];

export default function Sidebar() {
    const pathname = usePathname();
    const router = useRouter();
    const [settingsOpen, setSettingsOpen] = useState(pathname.startsWith('/settings'));
    const [orgOpen, setOrgOpen] = useState(false);
    const [currentOrg, setCurrentOrg] = useState(DEMO_ORGS[0]);
    const [isPending, startTransition] = useTransition();

    const isActive = (href: string) =>
        href === '/' ? pathname === '/' : pathname.startsWith(href);

    const switchOrg = (org: typeof DEMO_ORGS[0]) => {
        setCurrentOrg(org);
        setOrgOpen(false);
        // Set org cookie
        document.cookie = `current_org=${org.id};path=/;max-age=86400`;
        router.refresh();
    };

    const handleSignOut = async () => {
        const supabase = createClient();
        await supabase.auth.signOut();
        router.push('/');
    };

    const NavLink = ({ href, icon: Icon, name, color, indent = false }: any) => (
        <Link
            href={href}
            className={`
                flex items-center px-3 py-2.5 text-sm font-medium rounded-lg transition-all duration-200 group
                ${indent ? 'ml-3 pl-5 border-l border-border/40' : ''}
                ${isActive(href)
                    ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20'
                    : 'text-muted-foreground hover:bg-muted/80 hover:text-foreground hover:translate-x-0.5'
                }
            `}
        >
            <Icon className={`mr-2.5 h-4 w-4 shrink-0 transition-transform group-hover:scale-110 ${isActive(href) ? '' : (color ?? '')}`} />
            {name}
        </Link>
    );

    return (
        <div className="w-72 border-r border-border bg-sidebar text-sidebar-foreground flex flex-col h-full">
            {/* Org Switcher */}
            <div className="h-16 flex items-center px-4 border-b border-border gap-2.5 shrink-0 relative">
                <button
                    onClick={() => setOrgOpen(o => !o)}
                    className="flex items-center gap-3 flex-1 min-w-0 rounded-lg hover:bg-muted/50 px-2 py-1.5 transition-colors group"
                >
                    <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center shrink-0">
                        <Shield className="h-4 w-4 text-primary" />
                    </div>
                    <div className="flex-1 min-w-0 text-left">
                        <p className="font-bold text-sm tracking-tight truncate">{currentOrg.name}</p>
                        <p className="text-[10px] text-muted-foreground">Enterprise</p>
                    </div>
                    <ChevronsUpDown className="h-4 w-4 text-muted-foreground shrink-0 group-hover:text-foreground transition-colors" />
                </button>

                {/* Org Dropdown */}
                {orgOpen && (
                    <div className="absolute top-14 left-4 right-4 z-50 bg-background border border-border rounded-xl shadow-xl overflow-hidden">
                        <div className="p-2 border-b border-border/60">
                            <p className="text-[10px] font-semibold text-muted-foreground uppercase tracking-wider px-2 py-1">Switch Organization</p>
                        </div>
                        {DEMO_ORGS.map(org => (
                            <button
                                key={org.id}
                                onClick={() => switchOrg(org)}
                                className={`flex items-center gap-3 w-full px-3 py-2.5 text-sm hover:bg-muted/50 transition-colors ${org.id === currentOrg.id ? 'text-primary font-semibold' : 'text-muted-foreground'}`}
                            >
                                <div className="h-7 w-7 rounded-md bg-primary/10 flex items-center justify-center">
                                    <Building2 className="h-3.5 w-3.5 text-primary" />
                                </div>
                                <div className="text-left">
                                    <p className="font-medium text-sm">{org.name}</p>
                                    <p className="text-[10px] text-muted-foreground">/{org.slug}</p>
                                </div>
                                {org.id === currentOrg.id && (
                                    <div className="ml-auto h-2 w-2 rounded-full bg-primary" />
                                )}
                            </button>
                        ))}
                        <div className="p-2 border-t border-border/60">
                            <Link href="/settings" onClick={() => setOrgOpen(false)} className="flex items-center gap-2 w-full px-3 py-2 text-xs text-muted-foreground hover:text-foreground transition-colors rounded-lg hover:bg-muted/50">
                                <Settings className="h-3.5 w-3.5" /> Organization Settings
                            </Link>
                        </div>
                    </div>
                )}
            </div>

            <nav className="flex-1 p-3 space-y-0.5 overflow-y-auto">
                {/* Main */}
                <NavLink href="/" icon={LayoutDashboard} name="Dashboard" />
                <NavLink href="/projects" icon={Layers} name="Projects" />
                <NavLink href="/findings" icon={Bug} name="Findings" />

                {/* Scanning */}
                <div className="pt-3 pb-1 px-3">
                    <p className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-widest">Security</p>
                </div>
                {scanningNav.map(item => <NavLink key={item.href} {...item} />)}

                {/* Operations */}
                <div className="pt-3 pb-1 px-3">
                    <p className="text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-widest">Operations</p>
                </div>
                <NavLink href="/reports" icon={BarChart} name="Reports" />
                <NavLink href="/scheduling" icon={Clock} name="Scheduling" />
                <NavLink href="/integrations" icon={Plug} name="Integrations" />
                <NavLink href="/audit" icon={ClipboardCheck} name="Audit Log" />

                {/* Settings */}
                <div className="pt-3 pb-1 px-3">
                    <button
                        onClick={() => setSettingsOpen(o => !o)}
                        className="flex items-center justify-between w-full text-[10px] font-semibold text-muted-foreground/60 uppercase tracking-widest hover:text-muted-foreground transition-colors"
                    >
                        Settings
                        <ChevronDown className={`h-3 w-3 transition-transform ${settingsOpen ? 'rotate-180' : ''}`} />
                    </button>
                </div>
                {settingsOpen && settingsNav.map(item => (
                    <NavLink key={item.href} {...item} indent={item.href !== '/settings'} />
                ))}
            </nav>

            {/* User footer */}
            <div className="p-3 border-t border-border shrink-0">
                <div className="flex items-center gap-3 px-3 py-2 rounded-lg hover:bg-muted/40 transition-colors group cursor-pointer">
                    <Avatar className="h-8 w-8 shrink-0">
                        <AvatarFallback className="bg-primary/10 text-primary text-xs font-bold">DA</AvatarFallback>
                    </Avatar>
                    <div className="flex-1 min-w-0">
                        <p className="text-sm font-medium truncate">Demo Admin</p>
                        <p className="text-[10px] text-muted-foreground truncate">demo@silentops.ai</p>
                    </div>
                    <button
                        onClick={handleSignOut}
                        className="opacity-0 group-hover:opacity-100 text-muted-foreground hover:text-destructive transition-all"
                        title="Log out"
                    >
                        <LogOut className="h-4 w-4" />
                    </button>
                </div>
            </div>
        </div>
    );
}
