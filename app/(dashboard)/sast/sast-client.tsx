'use client';

import { Card, CardContent } from "@/components/ui/card";
import { Code2 } from "lucide-react";

export default function SastClient() {
  return (
    <div className="flex-1 space-y-6 p-8 fade-in">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Static Analysis (SAST)</h2>
          <p className="text-muted-foreground">
            Analyze source code for vulnerabilities.
          </p>
        </div>
      </div>
      
      <Card className="border-white/10 bg-black/20 backdrop-blur backdrop-filter">
        <CardContent className="flex flex-col items-center justify-center p-12 text-center">
          <Code2 className="h-12 w-12 text-muted-foreground mb-4 opacity-50" />
          <h3 className="text-lg font-medium">No active SAST scans</h3>
          <p className="text-sm text-muted-foreground mt-2 max-w-sm">
            Connect a repository or upload source code to start identifying statically determinable vulnerabilities.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
