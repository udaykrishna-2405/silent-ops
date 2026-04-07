'use client';

import { Card, CardContent } from "@/components/ui/card";
import { Workflow } from "lucide-react";

export default function E2EClient() {
  return (
    <div className="flex-1 space-y-6 p-8 fade-in">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">End-to-End (E2E) Testing</h2>
          <p className="text-muted-foreground">
            Automate functional testing of critical user journeys in modern browsers.
          </p>
        </div>
      </div>
      
      <Card className="border-white/10 bg-black/20 backdrop-blur backdrop-filter">
        <CardContent className="flex flex-col items-center justify-center p-12 text-center">
          <Workflow className="h-12 w-12 text-muted-foreground mb-4 opacity-50" />
          <h3 className="text-lg font-medium">No E2E tests configured</h3>
          <p className="text-sm text-muted-foreground mt-2 max-w-sm">
            Create Playwright or Selenium test suites to simulate user flows and prevent functional regressions.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
