"use client";

import * as React from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { Loader2 } from "lucide-react";
import { cn } from "@/lib/utils";
import { Button } from "@/components/ui/button";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import {
  Field,
  FieldDescription,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";

interface ApiErrorPayload {
  ok: false;
  error?: {
    message?: string;
    details?: Record<string, string[]>;
  };
}

export function RegisterForm({
  className,
  ...props
}: React.ComponentProps<"div">) {
  const router = useRouter();
  const [isPending, setIsPending] = React.useState(false);
  const [fieldErrors, setFieldErrors] = React.useState<
    Record<string, string[]>
  >({});

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setFieldErrors({});

    const formData = new FormData(event.currentTarget);
    const name = String(formData.get("name") ?? "");
    const email = String(formData.get("email") ?? "");
    const password = String(formData.get("password") ?? "");
    const confirmPassword = String(formData.get("confirmPassword") ?? "");

    try {
      const res = await fetch("/api/auth/register", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ name, email, password, confirmPassword }),
      });

      const body = (await res.json()) as
        | { ok: true; message?: string }
        | ApiErrorPayload;

      if (!res.ok || !body.ok) {
        const message =
          (!body.ok && body.error?.message) || "Gagal mendaftar. Coba lagi.";
        if (!body.ok && body.error?.details) {
          setFieldErrors(body.error.details);
        }
        toast.add({
          title: "Registrasi gagal",
          description: message,
          type: "error",
        });
        return;
      }

      toast.add({
        title: "Akun berhasil dibuat",
        description: "Kamu sudah otomatis masuk.",
        type: "success",
      });

      router.push("/dashboard");
      router.refresh();
    } catch {
      toast.add({
        title: "Terjadi kesalahan jaringan",
        description: "Tidak dapat terhubung ke server.",
        type: "error",
      });
    } finally {
      setIsPending(false);
    }
  }

  return (
    <div className={cn("flex flex-col gap-6", className)} {...props}>
      <Card>
        <CardHeader className="text-center">
          <CardTitle className="text-xl">Create an account</CardTitle>
          <CardDescription>
            Masukkan data di bawah untuk membuat akun baru
          </CardDescription>
        </CardHeader>
        <CardContent>
          <form onSubmit={handleSubmit}>
            <FieldGroup>
              <Field data-invalid={Boolean(fieldErrors.name?.length)}>
                <FieldLabel htmlFor="name">Nama</FieldLabel>
                <Input
                  id="name"
                  name="name"
                  type="text"
                  placeholder="Nama lengkap"
                  autoComplete="name"
                  disabled={isPending}
                  required
                />
                {fieldErrors.name?.[0] && (
                  <FieldError>{fieldErrors.name[0]}</FieldError>
                )}
              </Field>
              <Field data-invalid={Boolean(fieldErrors.email?.length)}>
                <FieldLabel htmlFor="email">Email</FieldLabel>
                <Input
                  id="email"
                  name="email"
                  type="email"
                  placeholder="m@example.com"
                  autoComplete="email"
                  disabled={isPending}
                  required
                />
                {fieldErrors.email?.[0] && (
                  <FieldError>{fieldErrors.email[0]}</FieldError>
                )}
              </Field>
              <Field data-invalid={Boolean(fieldErrors.password?.length)}>
                <FieldLabel htmlFor="password">Password</FieldLabel>
                <Input
                  id="password"
                  name="password"
                  type="password"
                  autoComplete="new-password"
                  disabled={isPending}
                  required
                />
                {fieldErrors.password?.[0] && (
                  <FieldError>{fieldErrors.password[0]}</FieldError>
                )}
              </Field>
              <Field
                data-invalid={Boolean(fieldErrors.confirmPassword?.length)}
              >
                <FieldLabel htmlFor="confirmPassword">
                  Konfirmasi Password
                </FieldLabel>
                <Input
                  id="confirmPassword"
                  name="confirmPassword"
                  type="password"
                  autoComplete="new-password"
                  disabled={isPending}
                  required
                />
                {fieldErrors.confirmPassword?.[0] && (
                  <FieldError>{fieldErrors.confirmPassword[0]}</FieldError>
                )}
              </Field>
              <Field>
                <Button type="submit" disabled={isPending}>
                  {isPending && <Loader2 className="size-4 animate-spin" />}
                  {isPending ? "Creating account..." : "Sign up"}
                </Button>
                <FieldDescription className="text-center">
                  Already have an account? <Link href="/login">Login</Link>
                </FieldDescription>
              </Field>
            </FieldGroup>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
