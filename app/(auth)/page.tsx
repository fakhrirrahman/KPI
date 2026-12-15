import { Suspense } from "react";
import { LoginForm } from "@/components/features/auth/LoginForm";

export default function RootLoginPage() {
  return (
    <Suspense>
      <LoginForm />
    </Suspense>
  );
}
