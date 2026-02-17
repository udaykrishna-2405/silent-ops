import { cn } from "@/lib/utils";
import { Loader2 } from "lucide-react";

export function Icons({ className, ...props }: React.ComponentProps<"svg">) {
    return <Loader2 className={cn("h-4 w-4 animate-spin", className)} {...props} />
}

export const Spinner = ({ className }: { className?: string }) => {
    return <Loader2 className={cn("h-4 w-4 animate-spin", className)} />;
};
