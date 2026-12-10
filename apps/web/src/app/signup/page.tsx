import { Suspense } from "react";
import { AuthForm, AuthFormSkeleton } from "@/components/auth/AuthForm";

export default function SignupPage() {
  return (
    <Suspense fallback={<AuthFormSkeleton mode="signup" />}>
      <AuthForm mode="signup" />
    </Suspense>
  );
}
