"use client";

import * as React from "react";
import { Loader2, Plus } from "lucide-react";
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
import type { RoleDto } from "@/types";

interface CreateRoleDialogProps {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  onCreated: (role: RoleDto) => void;
}

interface ApiErrorPayload {
  ok: false;
  error?: {
    message?: string;
    details?: Record<string, string[]>;
  };
}

export function CreateRoleDialog({
  open,
  onOpenChange,
  onCreated,
}: CreateRoleDialogProps) {
  const [code, setCode] = React.useState("");
  const [name, setName] = React.useState("");
  const [description, setDescription] = React.useState("");
  const [fieldErrors, setFieldErrors] = React.useState<
    Record<string, string[]>
  >({});
  const [isPending, setIsPending] = React.useState(false);

  function reset() {
    setCode("");
    setName("");
    setDescription("");
    setFieldErrors({});
  }

  async function handleSubmit(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setIsPending(true);
    setFieldErrors({});

    try {
      const res = await fetch("/api/roles", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({
          code: code.trim(),
          name: name.trim(),
          description: description.trim() || null,
        }),
      });

      const body = (await res.json()) as
        | { ok: true; data: RoleDto }
        | ApiErrorPayload;

      if (!res.ok || !body.ok) {
        if (!body.ok && body.error?.details) {
          setFieldErrors(body.error.details);
        }
        toast.add({
          title: "Gagal membuat role",
          description:
            (!body.ok && body.error?.message) || "Periksa kembali input role.",
          type: "error",
        });
        return;
      }

      onCreated(body.data);
      reset();
      onOpenChange(false);
      toast.add({
        title: "Role dibuat",
        description: `Role '${body.data.name}' siap diatur hak aksesnya.`,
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
          <DialogTitle>Buat Role Baru</DialogTitle>
          <DialogDescription>
            Tambahkan role kustom baru, lalu atur izin aksesnya di matriks.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="flex flex-col gap-4">
          <FieldGroup>
            <Field data-invalid={Boolean(fieldErrors.code?.length)}>
              <FieldLabel htmlFor="create-role-code">Kode Role</FieldLabel>
              <Input
                id="create-role-code"
                value={code}
                onChange={(e) => setCode(e.target.value)}
                placeholder="mis. hr_viewer"
                className="font-mono"
                disabled={isPending}
                required
              />
              {fieldErrors.code?.[0] && (
                <FieldError>{fieldErrors.code[0]}</FieldError>
              )}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.name?.length)}>
              <FieldLabel htmlFor="create-role-name">Nama Role</FieldLabel>
              <Input
                id="create-role-name"
                value={name}
                onChange={(e) => setName(e.target.value)}
                placeholder="mis. HR Viewer"
                disabled={isPending}
                required
              />
              {fieldErrors.name?.[0] && (
                <FieldError>{fieldErrors.name[0]}</FieldError>
              )}
            </Field>

            <Field data-invalid={Boolean(fieldErrors.description?.length)}>
              <FieldLabel htmlFor="create-role-desc">
                Deskripsi (Opsional)
              </FieldLabel>
              <Input
                id="create-role-desc"
                value={description}
                onChange={(e) => setDescription(e.target.value)}
                placeholder="Ringkasan tanggung jawab role ini"
                disabled={isPending}
              />
              {fieldErrors.description?.[0] && (
                <FieldError>{fieldErrors.description[0]}</FieldError>
              )}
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
                <Plus className="size-4" />
              )}
              {isPending ? "Menyimpan..." : "Buat Role"}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
