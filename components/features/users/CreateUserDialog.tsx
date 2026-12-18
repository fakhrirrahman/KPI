"use client";

import * as React from "react";
import { Loader2, UserPlus } from "lucide-react";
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
import { toast } from "@/components/ui/toast";
import { DEFAULT_ROLE_CODES, SUPERADMIN_ROLE_CODE } from "@/lib/auth/permissions";
import type { RoleDto, UserDto } from "@/types";

interface CreateUserDialogProps {
  open: boolean;
  roles: RoleDto[];
  units: UnitDto[];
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

export function CreateUserDialog({
  open,
  roles,
  units,
  isSuperadmin,
  onOpenChange,
  onCreated,
}: CreateUserDialogProps) {
  const defaultRoleId =
    roles.find((r) => r.code === DEFAULT_ROLE_CODES.LEADER)?.id ?? null;

  const [name, setName] = React.useState("");
  const [email, setEmail] = React.useState("");
  const [username, setUsername] = React.useState("");
  const [nik, setNik] = React.useState("");
  const [password, setPassword] = React.useState("");
  const [roleIds, setRoleIds] = React.useState<number[]>(
    defaultRoleId ? [defaultRoleId] : []
  );
  const [unitIds, setUnitIds] = React.useState<number[]>(
    units[0] ? [units[0].id] : []
  );
  const [fieldErrors, setFieldErrors] = React.useState<
    Record<string, string[]>
  >({});
  const [isPending, setIsPending] = React.useState(false);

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

  function reset() {
    setName("");
    setEmail("");
    setUsername("");
    setNik("");
    setPassword("");
    setRoleIds(defaultRoleId ? [defaultRoleId] : []);
    setUnitIds(units[0] ? [units[0].id] : []);
    setFieldErrors({});
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();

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

    const roleAssignments = buildRoleAssignments(roleIds, unitIds, roles);

    try {
      const res = await fetch("/api/users", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          name: name.trim() || null,
          email: email.trim(),
          username: username.trim() || null,
          nik: nik.trim() || null,
          password,
          isActive: true,
          roleAssignments,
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
        description: `Akun ${body.data.email} siap digunakan untuk login & input KPI.`,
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
      <DialogContent className="max-h-[90vh] overflow-y-auto sm:max-w-xl">
        <DialogHeader>
          <DialogTitle>Tambah User Baru</DialogTitle>
          <DialogDescription>
            Buat akun personel, tetapkan role RBAC, dan pilih unit kerja yang
            akan diisi KPI-nya.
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

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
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
                  placeholder="mis. budi.nim"
                  className="font-mono"
                  disabled={isPending}
                />
                {fieldErrors.username?.[0] && (
                  <FieldError>{fieldErrors.username[0]}</FieldError>
                )}
              </Field>
            </div>

            <Field data-invalid={Boolean(fieldErrors.nik?.length)}>
              <FieldLabel htmlFor="create-user-nik">
                NIK (Opsional, untuk TL / Supervisor / Agent Pembinaan SDM)
              </FieldLabel>
              <Input
                id="create-user-nik"
                value={nik}
                onChange={(e) => setNik(e.target.value)}
                placeholder="mis. 920145"
                className="font-mono"
                disabled={isPending}
              />
              {fieldErrors.nik?.[0] && (
                <FieldError>{fieldErrors.nik[0]}</FieldError>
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
              onClick={() => onOpenChange(false)}
            >
              Batal
            </Button>
            <Button
              type="submit"
              disabled={isPending}
              className="pulse-btn-primary border-0"
            >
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
