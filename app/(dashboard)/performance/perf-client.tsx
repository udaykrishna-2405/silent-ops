'use client';

import { Card, CardContent } from "@/components/ui/card";
import { Activity } from "lucide-react";

export default function PerfClient() {
  return (
    <div className="flex-1 space-y-6 p-8 fade-in">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Performance Testing</h2>
          <p className="text-muted-foreground">
            Execute load, stress, and spike tests to evaluate system scaling & resiliency.
          </p>
        </div>
      </div>
      
      <Card className="border-white/10 bg-black/20 backdrop-blur backdrop-filter">
        <CardContent className="flex flex-col items-center justify-center p-12 text-center">
          <Activity className="h-12 w-12 text-muted-foreground mb-4 opacity-50" />
          <h3 className="text-lg font-medium">No Performance Tests Found</h3>
          <p className="text-sm text-muted-foreground mt-2 max-w-sm">
            Define load generation scripts (k6, JMeter) or configure simple endpoint stress tests to measure p95/p99 latency under load.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
