import { UUID } from "../../domain/epic/types";
import { UserRepositoryPort, RoleRepositoryPort, UserRoleRepositoryPort } from "../../ports/repositories";
import { IdGenerator, ClockPort } from "../../ports/integrations";
import { hashPassword } from "./JwtAuth";
import { HttpResponse } from "./LeanPortfolioHttpHandlers";

interface IdentityDeps {
  users: UserRepositoryPort;
  roles: RoleRepositoryPort;
  userRoles: UserRoleRepositoryPort;
  ids: IdGenerator;
  clock: ClockPort;
}

export class IdentityHttpHandlers {
  constructor(private readonly deps: IdentityDeps) {}

  // --- Users CRUD ---

  async listUsers(): Promise<HttpResponse> {
    return { status: 200, body: await this.deps.users.listUsers() };
  }

  async createUser(body: {
    name: string;
    email: string;
    password: string;
    role?: string;
    status?: string;
  }): Promise<HttpResponse> {
    const existing = await this.deps.users.getUserByEmail(body.email);
    if (existing) {
      return { status: 409, body: { message: "email already registered", code: "CONFLICT" } };
    }

    const userId = this.deps.ids.next();
    const now = this.deps.clock.nowIso();

    await this.deps.users.saveUser({
      id: userId,
      name: body.name,
      email: body.email,
      passwordHash: hashPassword(body.password),
      status: (body.status as any) ?? "INVITED",
      createdAt: now,
      updatedAt: now,
    });

    if (body.role) {
      const role = await this.deps.roles.getRoleByName(body.role);
      if (role) await this.deps.userRoles.assignRole(userId, role.id);
    }

    return {
      status: 201,
      body: { id: userId, name: body.name, email: body.email, status: body.status ?? "INVITED", roles: body.role ? [body.role] : [] },
    };
  }

  async updateUser(userId: UUID, body: {
    name?: string;
    email?: string;
    status?: string;
  }): Promise<HttpResponse> {
    const user = await this.deps.users.getUserById(userId);
    if (!user) return { status: 404, body: { message: "user not found" } };

    await this.deps.users.updateUser(userId, {
      name: body.name,
      email: body.email,
      status: body.status as any,
      updatedAt: this.deps.clock.nowIso(),
    });

    return { status: 200, body: { message: "user updated" } };
  }

  async deleteUser(userId: UUID): Promise<HttpResponse> {
    await this.deps.users.deleteUser(userId);
    return { status: 200, body: { message: "user deleted" } };
  }

  // --- Roles CRUD ---

  async listRoles(): Promise<HttpResponse> {
    return { status: 200, body: await this.deps.roles.listRoles() };
  }

  async createRole(body: { name: string; permissions: string[] }): Promise<HttpResponse> {
    const existing = await this.deps.roles.getRoleByName(body.name);
    if (existing) {
      return { status: 409, body: { message: "role already exists", code: "CONFLICT" } };
    }

    const roleId = this.deps.ids.next();
    await this.deps.roles.saveRole({
      id: roleId,
      name: body.name.toUpperCase(),
      permissions: body.permissions,
      createdAt: this.deps.clock.nowIso(),
    });

    return { status: 201, body: { id: roleId, name: body.name.toUpperCase(), permissions: body.permissions } };
  }

  async deleteRole(roleId: UUID): Promise<HttpResponse> {
    await this.deps.roles.deleteRole(roleId);
    return { status: 200, body: { message: "role deleted" } };
  }

  // --- User-Role assignment ---

  async assignRole(userId: UUID, body: { role_name: string }): Promise<HttpResponse> {
    const role = await this.deps.roles.getRoleByName(body.role_name);
    if (!role) return { status: 404, body: { message: "role not found" } };

    await this.deps.userRoles.assignRole(userId, role.id);
    const roles = await this.deps.userRoles.getRolesByUser(userId);
    return { status: 200, body: { roles: roles.map((r) => r.name) } };
  }

  async removeUserRole(userId: UUID, body: { role_name: string }): Promise<HttpResponse> {
    const role = await this.deps.roles.getRoleByName(body.role_name);
    if (!role) return { status: 404, body: { message: "role not found" } };

    await this.deps.userRoles.removeRole(userId, role.id);
    const roles = await this.deps.userRoles.getRolesByUser(userId);
    return { status: 200, body: { roles: roles.map((r) => r.name) } };
  }

  async getUserRoles(userId: UUID): Promise<HttpResponse> {
    const roles = await this.deps.userRoles.getRolesByUser(userId);
    return { status: 200, body: roles };
  }
}
