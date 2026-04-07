'use client';

import { Card, CardContent } from "@/components/ui/card";
import { Smartphone } from "lucide-react";

export default function MobileClient() {
  return (
    <div className="flex-1 space-y-6 p-8 fade-in">
      <div className="flex items-center justify-between space-y-2">
        <div>
          <h2 className="text-3xl font-bold tracking-tight">Mobile Application Testing</h2>
          <p className="text-muted-foreground">
            Perform security and functional testing on iOS and Android binaries.
          </p>
        </div>
      </div>
      
      <Card className="border-white/10 bg-black/20 backdrop-blur backdrop-filter">
        <CardContent className="flex flex-col items-center justify-center p-12 text-center">
          <Smartphone className="h-12 w-12 text-muted-foreground mb-4 opacity-50" />
          <h3 className="text-lg font-medium">No Mobile Scans Active</h3>
          <p className="text-sm text-muted-foreground mt-2 max-w-sm">
            Upload an APK or IPA file to run static analysis (MobSF) and dynamic instrumentation.
          </p>
        </CardContent>
      </Card>
    </div>
  );
}
