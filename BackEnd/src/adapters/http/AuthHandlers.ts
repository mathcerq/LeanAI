import { UUID } from "../../domain/epic/types";
import { UserRepositoryPort, RoleRepositoryPort, UserRoleRepositoryPort } from "../../ports/repositories";
import { IdGenerator, ClockPort } from "../../ports/integrations";
import { hashPassword, verifyPassword, createJwt, JwtPayload } from "./JwtAuth";
import { HttpResponse } from "./LeanPortfolioHttpHandlers";

interface AuthHandlerDeps {
  users: UserRepositoryPort;
  roles: RoleRepositoryPort;
  userRoles: UserRoleRepositoryPort;
  ids: IdGenerator;
  clock: ClockPort;
  jwtSecret: string;
}

export class AuthHttpHandlers {
  constructor(private readonly deps: AuthHandlerDeps) {}

  async register(body: {
    name: string;
    email: string;
    password: string;
    role?: string;
  }): Promise<HttpResponse> {
    const existing = await this.deps.users.getUserByEmail(body.email);
    if (existing) {
      return { status: 409, body: { message: "email already registered", code: "CONFLICT" } };
    }

    const userId = this.deps.ids.next();
    const now = this.deps.clock.nowIso();
    const passwordHash = hashPassword(body.password);

    await this.deps.users.saveUser({
      id: userId,
      name: body.name,
      email: body.email,
      passwordHash,
      status: "ACTIVE",
      createdAt: now,
      updatedAt: now,
    });

    const roleName = body.role ?? "VIEWER";
    const role = await this.deps.roles.getRoleByName(roleName);
    if (role) {
      await this.deps.userRoles.assignRole(userId, role.id);
    }

    const roles = role ? [role.name] : [];
    const token = createJwt(
      { sub: userId, email: body.email, name: body.name, roles },
      this.deps.jwtSecret,
    );

    return {
      status: 201,
      body: { token, user: { id: userId, name: body.name, email: body.email, roles } },
    };
  }

  async login(body: { email: string; password: string }): Promise<HttpResponse> {
    const user = await this.deps.users.getUserByEmail(body.email);
    if (!user) {
      return { status: 401, body: { message: "invalid credentials", code: "UNAUTHORIZED" } };
    }

    if (user.status === "BLOCKED") {
      return { status: 403, body: { message: "account is blocked", code: "FORBIDDEN" } };
    }

    if (!verifyPassword(body.password, user.passwordHash)) {
      return { status: 401, body: { message: "invalid credentials", code: "UNAUTHORIZED" } };
    }

    const userRoles = await this.deps.userRoles.getRolesByUser(user.id);
    const roleNames = userRoles.map((r) => r.name);

    const token = createJwt(
      { sub: user.id, email: user.email, name: user.name, roles: roleNames },
      this.deps.jwtSecret,
    );

    return {
      status: 200,
      body: { token, user: { id: user.id, name: user.name, email: user.email, roles: roleNames } },
    };
  }

  async getMe(jwtPayload: JwtPayload): Promise<HttpResponse> {
    const user = await this.deps.users.getUserById(jwtPayload.sub);
    if (!user) {
      return { status: 404, body: { message: "user not found", code: "NOT_FOUND" } };
    }

    const userRoles = await this.deps.userRoles.getRolesByUser(user.id);
    return {
      status: 200,
      body: {
        id: user.id,
        name: user.name,
        email: user.email,
        status: user.status,
        roles: userRoles.map((r) => r.name),
      },
    };
  }

  async changePassword(
    userId: UUID,
    body: { current_password: string; new_password: string },
  ): Promise<HttpResponse> {
    const user = await this.deps.users.getUserById(userId);
    if (!user) {
      return { status: 404, body: { message: "user not found", code: "NOT_FOUND" } };
    }

    if (!verifyPassword(body.current_password, user.passwordHash)) {
      return { status: 401, body: { message: "current password is incorrect", code: "UNAUTHORIZED" } };
    }

    if (body.new_password.length < 6) {
      return { status: 400, body: { message: "password must be at least 6 characters", code: "VALIDATION_ERROR" } };
    }

    const newHash = hashPassword(body.new_password);
    await this.deps.users.updateUser(userId, {
      passwordHash: newHash,
      updatedAt: this.deps.clock.nowIso(),
    });

    return { status: 200, body: { message: "password changed successfully" } };
  }

  async updateProfile(
    userId: UUID,
    body: { name?: string; email?: string },
  ): Promise<HttpResponse> {
    const user = await this.deps.users.getUserById(userId);
    if (!user) {
      return { status: 404, body: { message: "user not found", code: "NOT_FOUND" } };
    }

    if (body.email && body.email !== user.email) {
      const existing = await this.deps.users.getUserByEmail(body.email);
      if (existing) {
        return { status: 409, body: { message: "email already in use", code: "CONFLICT" } };
      }
    }

    await this.deps.users.updateUser(userId, {
      name: body.name,
      email: body.email,
      updatedAt: this.deps.clock.nowIso(),
    });

    const userRoles = await this.deps.userRoles.getRolesByUser(userId);
    return {
      status: 200,
      body: {
        id: userId,
        name: body.name ?? user.name,
        email: body.email ?? user.email,
        roles: userRoles.map((r) => r.name),
      },
    };
  }
}
