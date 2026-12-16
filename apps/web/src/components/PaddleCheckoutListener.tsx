"use client";

import { useEffect } from "react";
import { getPaddle } from "@/lib/paddle";

export function PaddleCheckoutListener() {
  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("_ptxn")) {
      void getPaddle();
    }
  }, []);

  return null;
}
