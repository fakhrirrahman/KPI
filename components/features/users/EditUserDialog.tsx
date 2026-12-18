"use client";

import * as React from "react";
import { Loader2 } from "lucide-react";
import type { UnitDto } from "@/app/api/units/payload/unit.payload";
import { RoleCheckboxList } from "@/components/features/users/RoleCheckboxList";
import { UnitCheckboxList } from "@/components/features/users/UnitCheckboxList";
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
import { DEFAULT_ROLE_CODES, SUPERADMIN_ROLE_CODE } from "@/lib/auth/permissions";
import type { RoleDto, UserDto } from "@/types";

interface EditUserDialogProps {
  user: UserDto | null;
  roles: RoleDto[];
  units: UnitDto[];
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

function buildRoleAssignments(
  roleIds: number[],
  unitIds: number[],
  roles: RoleDto[]
): Array<{ roleId: number; unitId: number | null }> {
  const roleById = new Map(roles.map((r) => [r.id, r]));
  const assignments: Array<{ roleId: number; unitId: number | null }> = [];

  for (const roleId of roleIds) {
    const role = roleById.get(roleId);
    const isGlobalRole =
      role?.code === SUPERADMIN_ROLE_CODE ||
      role?.code === DEFAULT_ROLE_CODES.ADMIN ||
      role?.code === DEFAULT_ROLE_CODES.STAKEHOLDER;

    if (isGlobalRole || unitIds.length === 0) {
      assignments.push({ roleId, unitId: null });
    } else {
      for (const unitId of unitIds) {
        assignments.push({ roleId, unitId });
      }
    }
  }

  return assignments;
}

export function EditUserDialog({
  user,
  roles,
  units,
  currentUserId,
  isSuperadmin,
  onClose,
  onUpdated,
}: EditUserDialogProps) {
  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [nik, setNik] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [isActive, setIsActive] = React.useState(true);
  const [roleIds, setRoleIds] = React.useState<number[]>([]);
  const [unitIds, setUnitIds] = React.useState<number[]>([]);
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
    setNik(user.nik ?? "");
    setPassword("");
    setIsActive(user.isActive);
    setRoleIds(user.roles.map((r) => r.id));
    const existingUnitIds = Array.from(
      new Set(
        user.unitAssignments
          .map((ua) => ua.unitId)
          .filter((id): id is number => id !== null)
      )
    );
    setUnitIds(existingUnitIds);
    setFieldErrors({});
  } else if (!user && syncedUserId !== null) {
    setSyncedUserId(null);
  }

  const isSelf = user?.id === currentUserId;
  const selectedRoles = roles.filter((r) => roleIds.includes(r.id));
  const hasGlobalRole = selectedRoles.some(
    (r) =>
      r.code === SUPERADMIN_ROLE_CODE ||
      r.code === DEFAULT_ROLE_CODES.ADMIN ||
      r.code === DEFAULT_ROLE_CODES.STAKEHOLDER
  );
  const hasUnitRole = selectedRoles.some(
    (r) => r.code === DEFAULT_ROLE_CODES.LEADER
  );
  const showUnitPicker = !hasGlobalRole || hasUnitRole;

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (!user) return;

    if (hasUnitRole && !hasGlobalRole && units.length > 0 && unitIds.length === 0) {
      toast.add({
        title: "Unit kerja wajib dipilih",
        description:
          "Pilih minimal 1 unit kerja agar akun role Leader dapat melihat dan mengisi KPI unitnya.",
        type: "error",
      });
      return;
    }

    setIsPending(true);
    setFieldErrors({});

    const payload: Record<string, unknown> = {
      name: name.trim() || null,
      email: email.trim(),
      username: username.trim() || null,
      nik: nik.trim() || null,
      isActive,
      roleAssignments: buildRoleAssignments(roleIds, unitIds, roles),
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
        description: `Perubahan role & unit untuk ${body.data.email} tersimpan.`,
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Edit User, Role &amp; Unit Kerja</DialogTitle>
          <DialogDescription>
            Perbarui profil, password, status akun, role, atau unit kerja untuk{" "}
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
            </div>

            <Field data-invalid={Boolean(fieldErrors.nik?.length)}>
              <FieldLabel htmlFor="edit-user-nik">
                NIK (Untuk TL / Supervisor / Agent Pembinaan SDM)
              </FieldLabel>
              <Input
                id="edit-user-nik"
                value={nik}
                onChange={(e) => setNik(e.target.value)}
                placeholder="Opsional, mis. 920145"
                className="font-mono"
                disabled={isPending}
              />
              {fieldErrors.nik?.[0] && (
                <FieldError>{fieldErrors.nik[0]}</FieldError>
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

            {showUnitPicker ? (
              <Field>
                <FieldLabel>
                  Grup &amp; Unit Kerja yang Dipegang{" "}
                  {hasUnitRole && !hasGlobalRole ? "(Wajib)" : "(Opsional)"}
                </FieldLabel>
                <p className="text-xs text-muted-foreground">
                  Centang nama grup untuk memilih seluruh unit di dalam grup
                  tersebut sekaligus, atau pilih unit satu per satu.
                </p>
                <UnitCheckboxList
                  units={units}
                  selectedUnitIds={unitIds}
                  disabled={isPending}
                  onChange={setUnitIds}
                />
              </Field>
            ) : (
              <div className="rounded-lg border border-border bg-muted/30 px-3 py-2.5 text-xs text-muted-foreground">
                Role{" "}
                <strong className="text-foreground">
                  Super Admin / Admin / Stakeholder
                </strong>{" "}
                otomatis memiliki cakupan seluruh unit kerja.
              </div>
            )}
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
            <Button
              type="submit"
              disabled={isPending}
              className="pulse-btn-primary border-0"
            >
              {isPending && <Loader2 className="size-4 animate-spin" />}
              {isPending ? "Menyimpan..." : "Simpan Perubahan"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
