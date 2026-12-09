"use client";

import { useEffect } from "react";
import { usePathname } from "next/navigation";
import { capturePageview, initAnalytics } from "@/lib/analytics";

export function Analytics() {
  const pathname = usePathname();

  useEffect(() => {
    initAnalytics();
  }, []);

  useEffect(() => {
    if (pathname) {
      capturePageview();
    }
  }, [pathname]);

  return null;
}
