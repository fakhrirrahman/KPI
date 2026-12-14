import type { RoleSummary, UserUnitAssignment } from "@/lib/auth/rbac";

export interface UserDto {
  id: number;
  email: string;
  username: string | null;
  name: string | null;
  isActive: boolean;
  roles: RoleSummary[];
  unitAssignments: UserUnitAssignment[];
  createdAt: string;
  updatedAt: string;
}
