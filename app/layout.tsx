import type { Metadata } from "next";
import { Inter } from "next/font/google";
import "./globals.css";
import { Toaster } from "@/components/ui/sonner";

const inter = Inter({ subsets: ["latin"] });

export const metadata: Metadata = {
    title: "SilentOps | Enterprise Security Platform",
    description: "Advanced SAST/DAST/API Testing Platform",
};

export default function RootLayout({
    children,
}: Readonly<{
    children: React.ReactNode;
}>) {
    return (
        <html lang="en" className="dark">
            <body className={inter.className}>
                {/* Custom Title Bar Drag Region */}
                <div className="h-[30px] w-full bg-background/90 backdrop-blur fixed top-0 left-0 z-50 flex items-center pl-4 select-none" style={{ WebkitAppRegion: 'drag' } as any}>
                    <span className="text-xs font-medium text-muted-foreground/60 tracking-wider">SILENT OPS <span className="text-primary/60">ENTERPRISE</span></span>
                </div>
                <div className="pt-[30px] h-screen overflow-auto">
                    {children}
                    <Toaster />
                </div>
            </body>
        </html>
    );
}
