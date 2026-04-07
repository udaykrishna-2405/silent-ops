'use client';

import { Card, CardContent } from "@/components/ui/card";
import { Image as ImageIcon } from "lucide-react";

export default function VisualClient() {
  return (
    <div className="flex-1 space-y-6 p-8 fade-in">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Visual Regression Testing</h2>
          <p className="text-muted-foreground">
            Detect pixel-level unintended UI modifications across your web app.
          </p>
        </div>
      </div>
      
      <Card className="border-white/10 bg-black/20 backdrop-blur backdrop-filter">
        <CardContent className="flex flex-col items-center justify-center p-12 text-center">
          <ImageIcon className="h-12 w-12 text-muted-foreground mb-4 opacity-50" />
          <h3 className="text-lg font-medium">No Visual Diff Configurations</h3>
          <p className="text-sm text-muted-foreground mt-2 max-w-sm">
            Set baseline snapshots and execute cross-browser pixel comparisons to catch unintended CSS overrides.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
