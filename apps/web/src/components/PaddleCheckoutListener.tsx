"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";
import { getPaddle } from "@/lib/paddle";

export function PaddleCheckoutListener() {
  const router = useRouter();

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    if (params.has("_ptxn")) {
      void getPaddle();
    }

    const handleCompleted = () => {
      void fetch("/api/usage", {
        credentials: "include",
        cache: "no-store",
      }).finally(() => {
        router.refresh();
      });
    };

    window.addEventListener("paddle:checkout-completed", handleCompleted);
    return () => {
      window.removeEventListener("paddle:checkout-completed", handleCompleted);
    };
  }, [router]);

  return null;
}
