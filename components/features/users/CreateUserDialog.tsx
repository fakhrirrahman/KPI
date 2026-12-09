"use client";

import * as React from "react";
import { Loader2, UserPlus } from "lucide-react";
import { RoleCheckboxList } from "@/components/features/users/RoleCheckboxList";
import { Button } from "@/components/ui/button";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from "@/components/ui/dialog";
import {
  Field,
  FieldError,
  FieldGroup,
  FieldLabel,
} from "@/components/ui/field";
import { Input } from "@/components/ui/input";
import { toast } from "@/components/ui/toast";
import { DEFAULT_ROLE_CODES } from "@/lib/auth/permissions";
import type { RoleDto, UserDto } from "@/types";

interface CreateUserDialogProps {
  open: boolean;
  roles: RoleDto[];
  isSuperadmin: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (user: UserDto) => void;
}

interface ApiErrorPayload {
  ok: false;
  error?: {
    message?: string;
    details?: Record<string, string[]>;
  };
}

export function CreateUserDialog({
  open,
  roles,
  isSuperadmin,
  onOpenChange,
  onCreated,
}: CreateUserDialogProps) {
  const defaultRoleId =
    roles.find((r) => r.code === DEFAULT_ROLE_CODES.EMPLOYEE)?.id ?? null;

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [roleIds, setRoleIds] = React.useState<number[]>(
    defaultRoleId ? [defaultRoleId] : []
  );
  const [fieldErrors, setFieldErrors] = React.useState<
    Record<string, string[]>
  >({});
  const [isPending, setIsPending] = React.useState(false);

  function reset() {
    setName("");
    setEmail("");
    setUsername("");
    setPassword("");
    setRoleIds(defaultRoleId ? [defaultRoleId] : []);
    setFieldErrors({});
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setFieldErrors({});

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || null,
          email: email.trim(),
          username: username.trim() || null,
          password,
          isActive: true,
          roleIds,
        }),
      });

      const body = (await res.json()) as
        | { ok: true; data: UserDto }
        | ApiErrorPayload;

      if (!res.ok || !body.ok) {
        if (!body.ok && body.error?.details) {
          setFieldErrors(body.error.details);
        }
        toast.add({
          title: "Gagal menambahkan user",
          description:
            (!body.ok && body.error?.message) || "Periksa kembali data user.",
          type: "error",
        });
        return;
      }

      onCreated(body.data);
      reset();
      onOpenChange(false);
      toast.add({
        title: "User berhasil dibuat",
        description: `Akun ${body.data.email} siap digunakan.`,
        type: "success",
      });
    } catch {
      toast.add({
        title: "Kesalahan jaringan",
        description: "Tidak dapat terhubung ke server.",
        type: "error",
      });
    } finally {
      setIsPending(false);
    }
  }

  return (
    <Dialog
      open={open}
      onOpenChange={(next) => {
        if (!next) reset();
        onOpenChange(next);
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Tambah User Baru</DialogTitle>
          <DialogDescription>
            Buat akun pengguna baru dan tetapkan satu atau lebih role RBAC.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <FieldGroup>
            <Field data-invalid={Boolean(fieldErrors.name?.length)}>
              <FieldLabel htmlFor="create-user-name">Nama</FieldLabel>
              <Input
                id="create-user-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="Nama lengkap"
                disabled={isPending}
                required
              />
              {fieldErrors.name?.[0] && (
                <FieldError>{fieldErrors.name[0]}</FieldError>
              )}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.email?.length)}>
              <FieldLabel htmlFor="create-user-email">Email</FieldLabel>
              <Input
                id="create-user-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                placeholder="user@kpi.local"
                disabled={isPending}
                required
              />
              {fieldErrors.email?.[0] && (
                <FieldError>{fieldErrors.email[0]}</FieldError>
              )}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.username?.length)}>
              <FieldLabel htmlFor="create-user-username">
                Username (Opsional)
              </FieldLabel>
              <Input
                id="create-user-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="mis. budi.santoso"
                className="font-mono"
                disabled={isPending}
              />
              {fieldErrors.username?.[0] && (
                <FieldError>{fieldErrors.username[0]}</FieldError>
              )}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.password?.length)}>
              <FieldLabel htmlFor="create-user-password">Password</FieldLabel>
              <Input
                id="create-user-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Minimal 8 karakter"
                disabled={isPending}
                required
              />
              {fieldErrors.password?.[0] && (
                <FieldError>{fieldErrors.password[0]}</FieldError>
              )}
            </Field>

            <Field>
              <FieldLabel>Roles</FieldLabel>
              <RoleCheckboxList
                roles={roles}
                selectedRoleIds={roleIds}
                isSuperadmin={isSuperadmin}
                disabled={isPending}
                onChange={setRoleIds}
              />
            </Field>
          </FieldGroup>

          <DialogFooter>
            <Button
              type="button"
              variant="outline"
              disabled={isPending}
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending ? (
                <Loader2 className="size-4 animate-spin" />
              ) : (
                <UserPlus className="size-4" />
              )}
              {isPending ? "Menyimpan..." : "Simpan User"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
