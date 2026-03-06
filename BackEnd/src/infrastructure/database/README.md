# Infrastructure Database

Configuração de conexão, migrations e transações.

Migrations atuais:

- `db/migrations/001_mpc_1_0_init.sql`
- `db/migrations/002_resource_registry_prism.sql`
- `db/migrations/003_governance_and_learning_enhancements.sql`

Adapters PostgreSQL:

- `src/infrastructure/database/PostgresClient.ts`
- `src/adapters/database/postgres/PostgresRepositories.ts`
