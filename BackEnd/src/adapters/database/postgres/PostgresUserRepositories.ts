import { PostgresClient } from "../../../infrastructure/database/PostgresClient";
import { UUID } from "../../../domain/epic/types";
import { User, Role, UserWithRoles } from "../../../domain/user/types";
import {
  UserRepositoryPort,
  RoleRepositoryPort,
  UserRoleRepositoryPort,
} from "../../../ports/repositories";

export class PostgresUserRepository implements UserRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async saveUser(user: User): Promise<void> {
    await this.db.query(
      `INSERT INTO users (id, name, email, password_hash, status, created_at, updated_at)
       VALUES ($1, $2, $3, $4, $5, $6, $7)
       ON CONFLICT (id) DO UPDATE SET
         name = EXCLUDED.name, email = EXCLUDED.email,
         password_hash = EXCLUDED.password_hash, status = EXCLUDED.status,
         updated_at = EXCLUDED.updated_at`,
      [user.id, user.name, user.email, user.passwordHash, user.status, user.createdAt, user.updatedAt],
    );
  }

  async getUserById(id: UUID): Promise<User | null> {
    const { rows } = await this.db.query(
      `SELECT id, name, email, password_hash, status, created_at, updated_at FROM users WHERE id = $1`,
      [id],
    );
    return rows[0] ? this.toUser(rows[0]) : null;
  }

  async getUserByEmail(email: string): Promise<User | null> {
    const { rows } = await this.db.query(
      `SELECT id, name, email, password_hash, status, created_at, updated_at FROM users WHERE LOWER(email) = LOWER($1)`,
      [email],
    );
    return rows[0] ? this.toUser(rows[0]) : null;
  }

  async listUsers(): Promise<UserWithRoles[]> {
    const { rows } = await this.db.query(
      `SELECT u.id, u.name, u.email, u.status, u.created_at, u.updated_at,
              COALESCE(array_agg(r.name) FILTER (WHERE r.name IS NOT NULL), '{}') AS roles
       FROM users u
       LEFT JOIN user_roles ur ON ur.user_id = u.id
       LEFT JOIN roles r ON r.id = ur.role_id
       GROUP BY u.id
       ORDER BY u.created_at DESC`,
    );
    return rows.map((row: any) => ({
      id: row.id,
      name: row.name,
      email: row.email,
      status: row.status,
      roles: row.roles,
      createdAt: row.created_at?.toISOString?.() ?? row.created_at,
      updatedAt: row.updated_at?.toISOString?.() ?? row.updated_at,
    }));
  }

  async updateUser(
    id: UUID,
    fields: Partial<Pick<User, "name" | "email" | "status" | "passwordHash" | "updatedAt">>,
  ): Promise<void> {
    const sets: string[] = [];
    const values: unknown[] = [];
    let idx = 1;

    if (fields.name !== undefined) { sets.push(`name = $${idx++}`); values.push(fields.name); }
    if (fields.email !== undefined) { sets.push(`email = $${idx++}`); values.push(fields.email); }
    if (fields.status !== undefined) { sets.push(`status = $${idx++}`); values.push(fields.status); }
    if (fields.passwordHash !== undefined) { sets.push(`password_hash = $${idx++}`); values.push(fields.passwordHash); }
    sets.push(`updated_at = $${idx++}`);
    values.push(fields.updatedAt ?? new Date().toISOString());
    values.push(id);

    await this.db.query(`UPDATE users SET ${sets.join(", ")} WHERE id = $${idx}`, values);
  }

  async deleteUser(id: UUID): Promise<void> {
    await this.db.query(`DELETE FROM users WHERE id = $1`, [id]);
  }

  private toUser(row: any): User {
    return {
      id: row.id,
      name: row.name,
      email: row.email,
      passwordHash: row.password_hash,
      status: row.status,
      createdAt: row.created_at?.toISOString?.() ?? row.created_at,
      updatedAt: row.updated_at?.toISOString?.() ?? row.updated_at,
    };
  }
}

export class PostgresRoleRepository implements RoleRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async saveRole(role: Role): Promise<void> {
    await this.db.query(
      `INSERT INTO roles (id, name, permissions, created_at)
       VALUES ($1, $2, $3, $4)
       ON CONFLICT (id) DO UPDATE SET name = EXCLUDED.name, permissions = EXCLUDED.permissions`,
      [role.id, role.name, role.permissions, role.createdAt],
    );
  }

  async getRoleById(id: UUID): Promise<Role | null> {
    const { rows } = await this.db.query(`SELECT * FROM roles WHERE id = $1`, [id]);
    return rows[0] ? this.toRole(rows[0]) : null;
  }

  async getRoleByName(name: string): Promise<Role | null> {
    const { rows } = await this.db.query(`SELECT * FROM roles WHERE UPPER(name) = UPPER($1)`, [name]);
    return rows[0] ? this.toRole(rows[0]) : null;
  }

  async listRoles(): Promise<Role[]> {
    const { rows } = await this.db.query(`SELECT * FROM roles ORDER BY created_at`);
    return rows.map((row: any) => this.toRole(row));
  }

  async deleteRole(id: UUID): Promise<void> {
    await this.db.query(`DELETE FROM roles WHERE id = $1`, [id]);
  }

  private toRole(row: any): Role {
    return {
      id: row.id,
      name: row.name,
      permissions: row.permissions ?? [],
      createdAt: row.created_at?.toISOString?.() ?? row.created_at,
    };
  }
}

export class PostgresUserRoleRepository implements UserRoleRepositoryPort {
  constructor(private readonly db: PostgresClient) {}

  async assignRole(userId: UUID, roleId: UUID): Promise<void> {
    await this.db.query(
      `INSERT INTO user_roles (user_id, role_id) VALUES ($1, $2) ON CONFLICT DO NOTHING`,
      [userId, roleId],
    );
  }

  async removeRole(userId: UUID, roleId: UUID): Promise<void> {
    await this.db.query(`DELETE FROM user_roles WHERE user_id = $1 AND role_id = $2`, [userId, roleId]);
  }

  async getRolesByUser(userId: UUID): Promise<Role[]> {
    const { rows } = await this.db.query(
      `SELECT r.* FROM roles r JOIN user_roles ur ON ur.role_id = r.id WHERE ur.user_id = $1`,
      [userId],
    );
    return rows.map((row: any) => ({
      id: row.id,
      name: row.name,
      permissions: row.permissions ?? [],
      createdAt: row.created_at?.toISOString?.() ?? row.created_at,
    }));
  }
}
