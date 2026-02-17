import { ShieldCheck, Lock, Fingerprint, Eye } from "lucide-react";

export default function AuthLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    return (
        <div className="min-h-screen grid lg:grid-cols-2">
            {/* Left Branding Panel */}
            <div className="hidden lg:flex flex-col relative overflow-hidden bg-gradient-to-br from-background via-background to-primary/10">
                {/* Animated Grid Pattern */}
                <div className="absolute inset-0 grid-pattern opacity-30" />

                {/* Gradient Overlay */}
                <div className="absolute inset-0 gradient-mesh" />

                {/* Floating Security Icons */}
                <div className="absolute inset-0 overflow-hidden">
                    <div className="absolute top-1/4 left-1/4 opacity-10">
                        <Lock className="w-32 h-32 text-primary animate-pulse" />
                    </div>
                    <div className="absolute bottom-1/4 right-1/4 opacity-10">
                        <Fingerprint className="w-40 h-40 text-primary animate-pulse animation-delay-300" />
                    </div>
                    <div className="absolute top-1/2 right-1/3 opacity-10">
                        <Eye className="w-24 h-24 text-primary animate-pulse animation-delay-500" />
                    </div>
                </div>

                {/* Content */}
                <div className="relative z-10 flex flex-col justify-between h-full p-12">
                    {/* Logo */}
                    <div className="flex items-center gap-3">
                        <div className="relative">
                            <div className="absolute inset-0 bg-primary/50 blur-xl rounded-full" />
                            <div className="relative h-12 w-12 bg-primary rounded-xl flex items-center justify-center glow-sm">
                                <ShieldCheck className="h-7 w-7 text-primary-foreground" />
                            </div>
                        </div>
                        <span className="text-2xl font-bold tracking-tight">SilentOps</span>
                    </div>

                    {/* Main Content */}
                    <div className="space-y-8">
                        <div className="space-y-4">
                            <h1 className="text-4xl lg:text-5xl font-bold leading-tight">
                                Secure Enterprise
                                <br />
                                <span className="text-gradient">Testing Platform</span>
                            </h1>
                            <p className="text-lg text-muted-foreground max-w-md">
                                Comprehensive security testing suite for modern enterprises.
                                Detect vulnerabilities before they become threats.
                            </p>
                        </div>

                        {/* Feature Pills */}
                        <div className="flex flex-wrap gap-3">
                            {['SAST', 'DAST', 'API Security', 'E2E Testing'].map((feature) => (
                                <div
                                    key={feature}
                                    className="px-4 py-2 rounded-full glass text-sm font-medium"
                                >
                                    {feature}
                                </div>
                            ))}
                        </div>
                    </div>

                    {/* Footer */}
                    <div className="text-sm text-muted-foreground">
                        <p>Enterprise-grade security for your software.</p>
                        <p className="mt-1">© 2026 SilentOps. All rights reserved.</p>
                    </div>
                </div>
            </div>

            {/* Right Auth Panel */}
            <div className="flex items-center justify-center p-6 lg:p-12 relative">
                {/* Mobile Logo */}
                <div className="absolute top-6 left-6 lg:hidden flex items-center gap-2">
                    <div className="h-8 w-8 bg-primary rounded-lg flex items-center justify-center">
                        <ShieldCheck className="h-5 w-5 text-primary-foreground" />
                    </div>
                    <span className="font-bold">SilentOps</span>
                </div>

                {/* Subtle Background Pattern */}
                <div className="absolute inset-0 grid-pattern opacity-10" />

                {/* Auth Content */}
                <div className="relative z-10 w-full max-w-md">
                    {children}
                </div>
            </div>
        </div>
    );
}
