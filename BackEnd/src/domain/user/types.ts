import { UUID } from "../epic/types";

export type UserStatus = "ACTIVE" | "INVITED" | "BLOCKED";

export interface User {
  id: UUID;
  name: string;
  email: string;
  passwordHash: string;
  status: UserStatus;
  createdAt: string;
  updatedAt: string;
}

export interface Role {
  id: UUID;
  name: string;
  permissions: string[];
  createdAt: string;
}

export interface UserWithRoles extends Omit<User, "passwordHash"> {
  roles: string[];
}
