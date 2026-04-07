import Link from 'next/link';
import { Shield, Github, Zap, Eye, Activity, Network, Smartphone, MonitorPlay, BarChart, Lock, CheckCircle2, ArrowRight } from 'lucide-react';
import { DEMO_MODE, getDemoStats, getDemoAuthUser } from '@/lib/demo';
import { Navbar } from '@/components/navbar';
import Sidebar from '@/components/sidebar';
import { DashboardClient } from './(dashboard)/dashboard-client';

export const metadata = {
    title: 'SilentOps — Unified Security Testing & QA Platform',
    description: 'The all-in-one platform for SAST, DAST, API testing, E2E, performance, and security scanning. Replace Snyk, Checkmarx, Postman, JMeter, and BrowserStack with one tool.',
};

const FEATURES = [
    { icon: Shield, name: 'SAST', desc: 'Static code analysis with Semgrep — OWASP Top 10, CWE Top 25', color: 'from-blue-500/20' },
    { icon: Zap, name: 'DAST', desc: 'Dynamic scanning with OWASP ZAP against live environments', color: 'from-red-500/20' },
    { icon: Network, name: 'API Testing', desc: 'OpenAPI-driven security testing — BOLA, auth, rate limiting', color: 'from-green-500/20' },
    { icon: MonitorPlay, name: 'E2E Testing', desc: 'Playwright across Chromium, Firefox & WebKit', color: 'from-purple-500/20' },
    { icon: Smartphone, name: 'Mobile', desc: 'iOS & Android via Appium — gestures, network throttling', color: 'from-orange-500/20' },
    { icon: Activity, name: 'Performance', desc: 'Load & stress testing with Autocannon — p95/p99 metrics', color: 'from-yellow-500/20' },
    { icon: Eye, name: 'Visual Regression', desc: 'Pixel-level screenshot diffs with Pixelmatch', color: 'from-pink-500/20' },
    { icon: BarChart, name: 'SCA & Secrets', desc: 'Trivy CVE database + Gitleaks full git history scanning', color: 'from-cyan-500/20' },
];

const TRUST_ITEMS = [
    'SOC 2 Type II Compliant',
    'GDPR Ready',
    'Zero Code Persistence',
    'Data Isolation via RLS',
    'OWASP Top 10 Covered',
];

export default function Home() {
    if (DEMO_MODE) {
        const stats = getDemoStats();
        const user = getDemoAuthUser();
        return (
            <div className="h-full relative bg-background">
                <div className="fixed inset-0 z-0">
                    <div className="absolute inset-0 bg-gradient-to-br from-background via-background to-primary/5" />
                    <div className="absolute inset-0 bg-[url('https://grainy-gradients.vercel.app/noise.svg')] opacity-20" />
                </div>
                <div className="hidden h-full md:flex md:w-72 md:flex-col md:fixed md:inset-y-0 z-[80] shadow-2xl">
                    <Sidebar />
                </div>
                <main className="md:pl-72 relative z-10 h-full flex flex-col">
                    <Navbar user={user} />
                    <div className="flex-1 p-8 overflow-y-auto">
                        <DashboardClient stats={stats} user={user} />
                    </div>
                </main>
            </div>
        );
    }

    return (
        <main className="min-h-screen bg-background text-foreground overflow-x-hidden">
            {/* ── Nav ── */}
            <header className="fixed top-0 inset-x-0 z-50 border-b border-border/40 backdrop-blur-xl bg-background/70">
                <div className="max-w-7xl mx-auto px-6 h-16 flex items-center justify-between">
                    <div className="flex items-center gap-2.5">
                        <div className="h-8 w-8 rounded-lg bg-primary/10 flex items-center justify-center">
                            <Shield className="h-4 w-4 text-primary" />
                        </div>
                        <span className="font-bold text-lg tracking-tight">SilentOps</span>
                    </div>
                    <nav className="hidden md:flex items-center gap-8">
                        {['Features', 'Security', 'Enterprise', 'Pricing'].map(item => (
                            <a key={item} href={`#${item.toLowerCase()}`}
                                className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                                {item}
                            </a>
                        ))}
                    </nav>
                    <div className="flex items-center gap-3">
                        <Link href="/auth/login"
                            className="text-sm text-muted-foreground hover:text-foreground transition-colors">
                            Sign in
                        </Link>
                        <Link href="/auth/signup"
                            className="inline-flex items-center gap-2 px-4 py-2 text-sm font-semibold rounded-lg bg-primary text-primary-foreground hover:bg-primary/90 transition-colors shadow-sm shadow-primary/30">
                            Get started free
                            <ArrowRight className="h-4 w-4" />
                        </Link>
                    </div>
                </div>
            </header>

            {/* ── Hero ── */}
            <section className="pt-32 pb-24 px-6 relative">
                <div className="absolute inset-0 -z-10">
                    <div className="absolute inset-0 bg-gradient-to-b from-primary/5 via-transparent to-transparent" />
                    <div className="absolute top-20 left-1/2 -translate-x-1/2 w-[800px] h-[400px] bg-primary/10 blur-3xl rounded-full opacity-40" />
                </div>
                <div className="max-w-5xl mx-auto text-center">
                    <div className="inline-flex items-center gap-2 px-3 py-1.5 rounded-full border border-primary/20 bg-primary/5 text-xs text-primary font-medium mb-8">
                        <span className="h-1.5 w-1.5 rounded-full bg-primary animate-pulse" />
                        Production-grade · Multi-tenant · Open scan engines
                    </div>
                    <h1 className="text-5xl md:text-7xl font-black tracking-tighter mb-6 bg-clip-text text-transparent bg-gradient-to-b from-foreground via-foreground to-foreground/40">
                        One platform.<br />All your security.
                    </h1>
                    <p className="text-xl text-muted-foreground max-w-2xl mx-auto leading-relaxed mb-10">
                        SilentOps replaces Snyk, Checkmarx, Postman, JMeter, and BrowserStack with a single, unified
                        platform for SAST, DAST, API security, E2E, performance, and compliance testing.
                    </p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                        <Link href="/auth/signup"
                            className="inline-flex items-center gap-2 px-8 py-4 text-base font-bold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-all shadow-lg shadow-primary/30 hover:shadow-primary/50 hover:scale-105">
                            Start for free
                            <ArrowRight className="h-5 w-5" />
                        </Link>
                        <Link href="/auth/login"
                            className="inline-flex items-center gap-2 px-8 py-4 text-base font-medium rounded-xl border border-border hover:border-primary/40 hover:bg-primary/5 transition-all">
                            <Shield className="h-5 w-5 text-primary" />
                            View live demo
                        </Link>
                    </div>
                    <div className="flex items-center justify-center gap-6 mt-8 flex-wrap">
                        {TRUST_ITEMS.map(item => (
                            <div key={item} className="flex items-center gap-1.5 text-xs text-muted-foreground">
                                <CheckCircle2 className="h-3.5 w-3.5 text-emerald-500" />
                                {item}
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── Features Grid ── */}
            <section id="features" className="py-24 px-6">
                <div className="max-w-7xl mx-auto">
                    <div className="text-center mb-16">
                        <h2 className="text-4xl font-bold tracking-tight mb-4">Every test type. One platform.</h2>
                        <p className="text-muted-foreground max-w-xl mx-auto">
                            All powered by open-source scan engines — no vendor lock-in, no external API calls for core scans.
                        </p>
                    </div>
                    <div className="grid gap-5 md:grid-cols-2 lg:grid-cols-4">
                        {FEATURES.map(({ icon: Icon, name, desc, color }) => (
                            <div key={name}
                                className="relative group rounded-2xl border border-border/50 bg-card/30 backdrop-blur p-6 hover:border-primary/30 hover:bg-card/60 transition-all hover:-translate-y-1 hover:shadow-xl hover:shadow-primary/5">
                                <div className={`absolute inset-0 rounded-2xl bg-gradient-to-b ${color} to-transparent opacity-0 group-hover:opacity-100 transition-opacity`} />
                                <div className="relative">
                                    <div className="h-11 w-11 rounded-xl bg-primary/10 flex items-center justify-center mb-4 group-hover:scale-110 transition-transform">
                                        <Icon className="h-5 w-5 text-primary" />
                                    </div>
                                    <h3 className="font-bold text-lg mb-2">{name}</h3>
                                    <p className="text-sm text-muted-foreground leading-relaxed">{desc}</p>
                                </div>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── Security Section ── */}
            <section id="security" className="py-24 px-6 bg-muted/20 border-y border-border/30">
                <div className="max-w-5xl mx-auto text-center">
                    <div className="h-16 w-16 rounded-2xl bg-primary/10 flex items-center justify-center mx-auto mb-6">
                        <Lock className="h-8 w-8 text-primary" />
                    </div>
                    <h2 className="text-4xl font-bold tracking-tight mb-4">Security-first by design</h2>
                    <p className="text-muted-foreground max-w-2xl mx-auto mb-12">
                        SilentOps is built with the same standards we demand from your code. Every feature is designed around zero trust.
                    </p>
                    <div className="grid md:grid-cols-3 gap-6 text-left">
                        {[
                            { title: 'Ephemeral Compute', desc: 'Code is cloned into isolated containers, scanned, and destroyed. Your source code never persists in our infrastructure.' },
                            { title: 'Row Level Security', desc: 'PostgreSQL RLS policies enforce complete data isolation. One org\'s data is cryptographically invisible to another.' },
                            { title: 'Zero Trust RBAC', desc: 'Every API call re-validates auth server-side. Five-tier role system (Owner → Viewer) enforced at the database layer.' },
                        ].map(item => (
                            <div key={item.title} className="p-6 rounded-xl bg-background/50 border border-border/50">
                                <CheckCircle2 className="h-5 w-5 text-emerald-500 mb-3" />
                                <h3 className="font-bold mb-1">{item.title}</h3>
                                <p className="text-sm text-muted-foreground leading-relaxed">{item.desc}</p>
                            </div>
                        ))}
                    </div>
                </div>
            </section>

            {/* ── CTA ── */}
            <section className="py-32 px-6">
                <div className="max-w-3xl mx-auto text-center">
                    <h2 className="text-5xl font-black tracking-tighter mb-6">
                        Ready to ship securely?
                    </h2>
                    <p className="text-muted-foreground text-lg mb-10">
                        Start free. No credit card required. Full platform access from day one.
                    </p>
                    <div className="flex flex-col sm:flex-row items-center justify-center gap-4">
                        <Link href="/auth/signup"
                            className="inline-flex items-center gap-2 px-10 py-5 text-lg font-bold rounded-xl bg-primary text-primary-foreground hover:bg-primary/90 transition-all shadow-lg shadow-primary/30 hover:scale-105">
                            Create free account
                            <ArrowRight className="h-5 w-5" />
                        </Link>
                        <Link href="/auth/login"
                            className="flex items-center gap-2 text-muted-foreground hover:text-foreground transition-colors">
                            <Github className="h-5 w-5" />
                            Sign in with GitHub
                        </Link>
                    </div>
                </div>
            </section>

            {/* ── Footer ── */}
            <footer className="border-t border-border/30 py-8 px-6 text-center text-xs text-muted-foreground">
                <p>© 2026 SilentOps. Built with Next.js 14 · Supabase · Open-source scan engines.</p>
            </footer>
        </main>
    );
}
