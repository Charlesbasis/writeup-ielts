import { Suspense } from "react";
import { AuthForm, AuthFormSkeleton } from "@/components/auth/AuthForm";

export default function LoginPage() {
  return (
    <Suspense fallback={<AuthFormSkeleton mode="signin" />}>
      <AuthForm mode="signin" />
    </Suspense>
  );
}
