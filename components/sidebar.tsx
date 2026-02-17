'use client';

import { LayoutDashboard, Shield, BarChart, Settings, PlayCircle, Network, Smartphone, MonitorPlay, Clock, Eye, Activity } from 'lucide-react';
import { usePathname } from 'next/navigation';
import Link from 'next/link';

const navigation = [
    { name: 'Dashboard', icon: LayoutDashboard, href: '/' },
    { name: 'API Testing', icon: Network, href: '/api-testing' },
    { name: 'E2E Testing', icon: MonitorPlay, href: '/e2e-testing' },
    { name: 'Mobile Testing', icon: Smartphone, href: '/mobile' },
    { name: 'SAST Scans', icon: Shield, href: '/sast' },
    { name: 'DAST Scans', icon: Shield, href: '/dast' },
    { name: 'Reports', icon: BarChart, href: '/reports' },
    { name: 'Scheduling', icon: Clock, href: '/scheduling' },
    { name: 'Visual Testing', icon: Eye, href: '/visual' },
    { name: 'Performance', icon: Activity, href: '/performance' },
    { name: 'Settings', icon: Settings, href: '/settings' },
];

export default function Sidebar() {
    const pathname = usePathname();

    return (
        <div className="w-64 border-r border-border bg-sidebar text-sidebar-foreground flex flex-col h-full animate-slide-in-from-left">
            <div className="h-16 flex items-center px-6 border-b border-border">
                <Shield className="h-6 w-6 text-primary mr-2 animate-pulse-slow" />
                <span className="font-bold text-lg tracking-wider">SilentOps</span>
            </div>
            <nav className="flex-1 p-4 space-y-1 overflow-y-auto">
                {navigation.map((item) => {
                    const isActive = pathname === item.href;
                    return (
                        <Link
                            key={item.name}
                            href={item.href}
                            className={`
                                flex items-center px-4 py-3 text-sm font-medium rounded-lg transition-all duration-200 group
                                ${isActive
                                    ? 'bg-primary text-primary-foreground shadow-md shadow-primary/20 scale-[1.02]'
                                    : 'text-muted-foreground hover:bg-muted hover:text-foreground hover:translate-x-1'
                                }
                            `}
                        >
                            <item.icon
                                className={`mr-3 h-5 w-5 transition-transform duration-300 ${isActive ? 'scale-110' : 'group-hover:scale-110'}`}
                            />
                            {item.name}
                        </Link>
                    );
                })}
            </nav>
            <div className="p-4 border-t border-border">
                <div className="px-4 py-3 rounded-lg bg-muted/50 border border-border/50">
                    <p className="text-xs font-medium text-muted-foreground">Version</p>
                    <p className="text-sm font-mono text-foreground/80">v1.2.0-Enterprise</p>
                </div>
            </div>
        </div>
    );
}
