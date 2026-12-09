"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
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
import { Switch } from "@/components/ui/switch";
import { toast } from "@/components/ui/toast";
import type { RoleDto, UserDto } from "@/types";

interface EditUserDialogProps {
  user: UserDto | null;
  roles: RoleDto[];
  currentUserId: number;
  isSuperadmin: boolean;
  onClose: () => void;
  onUpdated: (user: UserDto) => void;
}

interface ApiErrorPayload {
  ok: false;
  error?: {
    message?: string;
    details?: Record<string, string[]>;
  };
}

export function EditUserDialog({
  user,
  roles,
  currentUserId,
  isSuperadmin,
  onClose,
  onUpdated,
}: EditUserDialogProps) {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);
  const [roleIds, setRoleIds] = React.useState<number[]>([]);
  const [fieldErrors, setFieldErrors] = React.useState<
    Record<string, string[]>
  >({});
  const [isPending, setIsPending] = React.useState(false);

  const [syncedUserId, setSyncedUserId] = React.useState<number | null>(null);
  if (user && user.id !== syncedUserId) {
    setSyncedUserId(user.id);
    setName(user.name ?? "");
    setEmail(user.email);
    setUsername(user.username ?? "");
    setPassword("");
    setIsActive(user.isActive);
    setRoleIds(user.roles.map((r) => r.id));
    setFieldErrors({});
  } else if (!user && syncedUserId !== null) {
    setSyncedUserId(null);
  }

  const isSelf = user?.id === currentUserId;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;

    setIsPending(true);
    setFieldErrors({});

    const payload: Record<string, unknown> = {
      name: name.trim() || null,
      email: email.trim(),
      username: username.trim() || null,
      isActive,
      roleIds,
    };

    if (password.length > 0) {
      payload.password = password;
    }

    try {
      const res = await fetch(`/api/users/${user.id}`, {
        method: "PATCH",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });

      const body = (await res.json()) as
        | { ok: true; data: UserDto }
        | ApiErrorPayload;

      if (!res.ok || !body.ok) {
        if (!body.ok && body.error?.details) {
          setFieldErrors(body.error.details);
        }
        toast.add({
          title: "Gagal memperbarui user",
          description:
            (!body.ok && body.error?.message) || "Periksa kembali data user.",
          type: "error",
        });
        return;
      }

      onUpdated(body.data);
      onClose();
      toast.add({
        title: "User diperbarui",
        description: `Perubahan untuk ${body.data.email} tersimpan.`,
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
      open={user !== null}
      onOpenChange={(open) => {
        if (!open) onClose();
      }}
    >
      <DialogContent className="sm:max-w-md">
        <DialogHeader>
          <DialogTitle>Edit User &amp; Role</DialogTitle>
          <DialogDescription>
            Perbarui profil, password, status akun, atau role untuk{" "}
            <span className="font-mono">{user?.email}</span>.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <FieldGroup>
            <Field data-invalid={Boolean(fieldErrors.name?.length)}>
              <FieldLabel htmlFor="edit-user-name">Nama</FieldLabel>
              <Input
                id="edit-user-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                disabled={isPending}
              />
              {fieldErrors.name?.[0] && (
                <FieldError>{fieldErrors.name[0]}</FieldError>
              )}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.email?.length)}>
              <FieldLabel htmlFor="edit-user-email">Email</FieldLabel>
              <Input
                id="edit-user-email"
                type="email"
                value={email}
                onChange={(e) => setEmail(e.target.value)}
                disabled={isPending}
                required
              />
              {fieldErrors.email?.[0] && (
                <FieldError>{fieldErrors.email[0]}</FieldError>
              )}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.username?.length)}>
              <FieldLabel htmlFor="edit-user-username">Username</FieldLabel>
              <Input
                id="edit-user-username"
                value={username}
                onChange={(e) => setUsername(e.target.value)}
                placeholder="Opsional"
                className="font-mono"
                disabled={isPending}
              />
              {fieldErrors.username?.[0] && (
                <FieldError>{fieldErrors.username[0]}</FieldError>
              )}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.password?.length)}>
              <FieldLabel htmlFor="edit-user-password">
                Password Baru (Opsional)
              </FieldLabel>
              <Input
                id="edit-user-password"
                type="password"
                value={password}
                onChange={(e) => setPassword(e.target.value)}
                placeholder="Kosongkan jika tidak diganti"
                disabled={isPending}
              />
              {fieldErrors.password?.[0] && (
                <FieldError>{fieldErrors.password[0]}</FieldError>
              )}
            </Field>

            <div className="flex items-center justify-between rounded-lg border px-3 py-2.5">
              <div className="space-y-0.5">
                <p className="text-sm font-medium">Status Akun Aktif</p>
                <p className="text-xs text-muted-foreground">
                  Akun nonaktif tidak dapat login atau mengakses API.
                </p>
              </div>
              <Switch
                checked={isActive}
                disabled={isPending || isSelf}
                onCheckedChange={(checked) => setIsActive(checked)}
              />
            </div>

            <Field>
              <FieldLabel>Roles</FieldLabel>
              <RoleCheckboxList
                roles={roles}
                selectedRoleIds={roleIds}
                isSuperadmin={isSuperadmin}
                lockOwnSuperadmin={isSelf && isSuperadmin}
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
              onClick={onClose}
            >
              Batal
            </Button>
            <Button type="submit" disabled={isPending}>
              {isPending && <Loader2 className="size-4 animate-spin" />}
              {isPending ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
