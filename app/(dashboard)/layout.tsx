import { Navbar } from "@/components/navbar";
import Sidebar from "@/components/sidebar";
import { createClient } from "@/lib/supabase/server";
import { redirect } from "next/navigation";
import { DEMO_MODE, getDemoAuthUser } from "@/lib/demo";

export default async function DashboardLayout({
    children,
}: {
    children: React.ReactNode;
}) {
    let user: any;

    if (DEMO_MODE) {
        // Skip all auth & org checks – use demo user
        user = getDemoAuthUser();
    } else {
        // ── PRODUCTION AUTH ──
        const supabase = createClient();

        const { data: { user: authUser }, error: authError } = await supabase.auth.getUser();
        if (authError || !authUser) {
            redirect('/auth/login');
        }

        user = authUser;

        // Verify Organization Membership
        const { data: membership } = await supabase
            .from('organization_members')
            .select('organization_id')
            .eq('user_id', authUser.id)
            .maybeSingle();

        if (!membership) {
            redirect('/auth/onboarding');
        }
    }

    return (
        <div className="h-full relative bg-background">
            {/* Background Effects */}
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
                    {children}
                </div>
            </main>
        </div>
    );
}
