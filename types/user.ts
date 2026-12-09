import type { RoleSummary } from "@/lib/auth/rbac";

export interface UserDto {
  id: number;
  email: string;
  username: string | null;
  name: string | null;
  isActive: boolean;
  roles: RoleSummary[];
  createdAt: string;
  updatedAt: string;
}
