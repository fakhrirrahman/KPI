import { Suspense } from "react";
import { redirect } from "next/navigation";
import { ShieldAlert } from "lucide-react";
import { roleService } from "@/app/api/roles/service/role.service";
import { userService } from "@/app/api/users/service/user.service";
import { UsersManager } from "@/components/features/users/UsersManager";
import {
  Card,
  CardContent,
  CardDescription,
  CardHeader,
  CardTitle,
} from "@/components/ui/card";
import { PERMISSIONS } from "@/lib/auth/permissions";
import { getCurrentUserAccess, hasPermission } from "@/lib/auth/rbac";

async function UsersPageContent() {
  const access = await getCurrentUserAccess();
  if (!access) {
    redirect("/login");
  }

  if (!hasPermission(access, PERMISSIONS.USERS_READ)) {
    return (
      <Card className="max-w-lg">
        <CardHeader>
          <CardTitle className="flex items-center gap-2 text-base text-destructive">
            <ShieldAlert className="size-4" />
            Akses Ditolak (403)
          </CardTitle>
          <CardDescription>
            Kamu tidak memiliki izin <code>users:read</code> untuk membuka
            halaman manajemen pengguna.
          </CardDescription>
        </CardHeader>
        <CardContent className="text-xs text-muted-foreground">
          Hubungi Super Admin jika kamu membutuhkan akses ini.
        </CardContent>
      </Card>
    );
  }

  const [users, roles] = await Promise.all([
    userService.list(),
    roleService.list(),
  ]);

  return (
    <UsersManager
      initialUsers={users}
      roles={roles}
      currentUserId={access.userId}
      userPermissions={access.permissions}
      isSuperadmin={access.isSuperadmin}
    />
  );
}

export default function UsersPage() {
  return (
    <section className="flex flex-col gap-6">
      <div>
        <h1 className="text-2xl font-semibold">Users Management</h1>
        <p className="text-sm text-muted-foreground">
          Tambah akun baru, atur status aktif, dan tetapkan role pengguna.
        </p>
      </div>
      <Suspense
        fallback={
          <div className="text-sm text-muted-foreground">
            Memuat data pengguna...
          </div>
        }
      >
        <UsersPageContent />
      </Suspense>
    </section>
  );
}
