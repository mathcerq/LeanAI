# Testing Patterns

**Analysis Date:** 2026-03-06

## Test Framework

**Runner:**
- Node.js built-in test runner (`node:test`) - no external test framework
- Executed via `tsx` for TypeScript support
- Config: No config file needed; runs via `package.json` script

**Assertion Library:**
- `node:assert/strict` (built-in strict assertions)

**Run Commands:**
```bash
cd BackEnd
npm test                        # Run all tests: tsx --test tests/**/*.test.ts
```

No watch mode or coverage commands are configured.

## Test File Organization

**Location:**
- Separate `tests/` directory at the BackEnd project root: `BackEnd/tests/`
- Organized by layer:
  - `BackEnd/tests/application/` - Use case and service unit tests
  - `BackEnd/tests/http/` - HTTP integration tests

**Naming:**
- Files match the module being tested: `StructureEpicUseCase.test.ts`, `PrismPolicyService.test.ts`
- Suffix: `.test.ts` (no `.spec.ts` convention)

**Structure:**
```
BackEnd/
  tests/
    application/
      StructureEpicUseCase.test.ts
      PublishInitiativeUseCase.test.ts
      RegisterTeamUseCase.test.ts
      ProvideAiFeedbackUseCase.test.ts
      RecordResourceAccessUseCase.test.ts
      ConfigureGatePolicyUseCase.test.ts
      PrismPolicyService.test.ts
      GatePolicyEnforcementService.test.ts
    http/
      NodeHttpServerAdapter.test.ts
```

**Frontend tests:** None exist. Neither `AdminConsole` nor `LeanAIProduct` have test files or test dependencies configured.

## Test Structure

**Suite Organization:**

Tests use flat `test()` calls at the top level (no `describe()` nesting):

```typescript
// BackEnd/tests/application/StructureEpicUseCase.test.ts
import assert from "node:assert/strict";
import test from "node:test";

test("StructureEpicUseCase updates structure fields and moves stage to STRUCTURE", async () => {
  // Arrange: create repos, seed data
  const epics = new InMemoryEpicRepository();
  await epics.saveEpic({ ... });

  // Act: construct use case, execute
  const useCase = new StructureEpicUseCase(new FixedClock(), epics);
  const result = await useCase.execute({ epicId: "...", marketOpportunity: "..." });

  // Assert
  assert.equal(result.stage, EpicStage.STRUCTURE);
  assert.equal(result.marketOpportunity, "Large market opportunity");
});
```

**Test naming:** Descriptive sentence describing the behavior:
- `"StructureEpicUseCase updates structure fields and moves stage to STRUCTURE"`
- `"PrismPolicyService blocks ALLOW with CRITICAL risk"`
- `"RegisterTeamUseCase creates and persists team"`

## Mocking

**Framework:** No mocking library. All mocking is done through manual interface implementations.

**Patterns:**

Create test doubles by implementing port interfaces directly:

```typescript
// Fixed value stub
class FixedClock implements ClockPort {
  nowIso(): string {
    return "2026-03-05T12:00:00.000Z";
  }
}

// Fixed ID generator
class FixedId implements IdGenerator {
  next(): string {
    return "00000000-0000-0000-0000-000000000001";
  }
}

// Sequence ID generator for tests needing multiple IDs
class SequenceIdGenerator implements IdGenerator {
  private index = 1;
  next(): UUID {
    const suffix = String(this.index++).padStart(12, "0");
    return `00000000-0000-0000-0000-${suffix}`;
  }
}

// No-op event bus
class NoopEventBus implements EventBusPort {
  async publishEvent<TPayload>(_event: { name: string; occurredAt: string; payload: TPayload }): Promise<void> {}
}

// Collecting spy
class CollectingEventBus implements EventBusPort {
  public readonly events: Array<{ name: string }> = [];
  async publishEvent<TPayload>(event: { name: string; occurredAt: string; payload: TPayload }): Promise<void> {
    this.events.push({ name: event.name });
  }
}

// Spy adapter with call counters
class SpyJiraAdapter implements JiraIntegrationPort {
  public epicCalls = 0;
  public storyCalls = 0;
  async createEpic(_input: { ... }): Promise<{ externalId: string }> {
    this.epicCalls += 1;
    return { externalId: "JIRA-123" };
  }
}
```

**What to Mock:**
- Infrastructure ports: `ClockPort`, `IdGenerator`, `EventBusPort`, `JiraIntegrationPort`
- Always use `InMemory*Repository` implementations (provided by the codebase) instead of mocking repos

**What NOT to Mock:**
- Repositories - use the provided `InMemory*` implementations from `BackEnd/src/adapters/database/inmemory/InMemoryRepositories.ts`
- Domain logic / use cases under test
- Pure services like `PrismPolicyService`

## Fixtures and Factories

**Test Data:**

Tests construct data inline using fixed UUIDs with recognizable patterns:

```typescript
// Fixed UUIDs for clarity
const SERVICE_ID = "11111111-1111-1111-1111-111111111111";
const RESOURCE_ID = "22222222-2222-2222-2222-222222222222";
const USER_ID = "33333333-3333-3333-3333-333333333333";

// Inline entity creation
await epics.saveEpic({
  id: "aaaaaaaa-aaaa-aaaa-aaaa-aaaaaaaaaaaa",
  title: "New Product",
  description: "desc",
  stage: EpicStage.IDEA,
  maturityScore: 0,
  createdBy: "bbbbbbbb-bbbb-bbbb-bbbb-bbbbbbbbbbbb",
  createdAt: "2026-03-05T10:00:00.000Z",
  updatedAt: "2026-03-05T10:00:00.000Z",
});
```

**Helper functions for complex test setups:**

```typescript
// BackEnd/tests/application/RecordResourceAccessUseCase.test.ts
const createUseCase = async (resourceStatus: "ACTIVE" | "INACTIVE" = "ACTIVE") => {
  const services = new InMemoryServiceRegistryRepository();
  const resources = new InMemoryResourceRepository();
  // ... seed data ...
  const useCase = new RecordResourceAccessUseCase(/* deps */);
  return { useCase, accessLogs };
};
```

**Location:**
- No dedicated fixtures directory
- Test doubles and helpers are defined at the top of each test file
- Common patterns (FixedClock, SequenceId, NoopEventBus) are repeated across test files

## Coverage

**Requirements:** None enforced. No coverage tool configured.

**View Coverage:** Not available. Add `c8` or `--experimental-test-coverage` to enable:
```bash
# Potential future command:
npx c8 tsx --test tests/**/*.test.ts
```

## Test Types

**Unit Tests (application layer):**
- Test individual use cases and services in isolation
- Use in-memory repository implementations
- Verify state changes, return values, and error conditions
- Files: `BackEnd/tests/application/*.test.ts`
- 7 test files covering use cases and services

**Integration Tests (HTTP layer):**
- Spin up the full Node.js HTTP server on a random port
- Make real HTTP requests using `fetch()`
- Test full request lifecycle: routing, validation, auth, business logic, response
- Use `try/finally` to ensure server cleanup
- File: `BackEnd/tests/http/NodeHttpServerAdapter.test.ts`
- 1 test file with 6 test cases covering health, auth, validation, errors, and full workflows

**E2E Tests:** Not implemented.

**Frontend Tests:** Not implemented. No test framework configured for `AdminConsole` or `LeanAIProduct`.

## Common Patterns

**Async Testing:**
```typescript
// All tests are async
test("name", async () => {
  const result = await useCase.execute({ ... });
  assert.equal(result.stage, EpicStage.STRUCTURE);
});
```

**Error Testing:**
```typescript
// Using assert.rejects for async errors
await assert.rejects(
  () => useCase.execute({ ... }),
  /expected error message pattern/i,
);

// Using assert.throws for sync errors
assert.throws(
  () => policy.enforce({ ... }),
  /PRiSM policy violation/,
);
```

**Verifying persistence:**
```typescript
// After executing a use case, verify data was persisted
const saved = await teams.getTeamById(team.id);
assert.ok(saved);
assert.equal(saved?.name, "Marketing");
```

**Verifying events were published:**
```typescript
const events = new CollectingEventBus();
// ... execute use case ...
assert.equal(events.events.some((event) => event.name === "InitiativePublished"), true);
```

**HTTP Integration Test Pattern:**
```typescript
// BackEnd/tests/http/NodeHttpServerAdapter.test.ts
test("description", async () => {
  const { baseUrl, close } = await startServer();
  try {
    const result = await callJson(baseUrl, "/path", { method: "POST", body: JSON.stringify({...}) }, API_KEY);
    assert.equal(result.response.status, 201);
    assert.ok((result.body as { id?: string }).id);
  } finally {
    await close();
  }
});
```

**Auth-guarded endpoint testing:**
```typescript
// Test unauthorized (no key)
const withoutAuth = await callJson(baseUrl, "/path", { method: "POST", body: payload });
assert.equal(withoutAuth.response.status, 401);

// Test forbidden (wrong role)
const forbidden = await callJson(baseUrl, "/path", { method: "POST", body: payload }, SERVICE_KEY);
assert.equal(forbidden.response.status, 403);

// Test success (correct role)
const created = await callJson(baseUrl, "/path", { method: "POST", body: payload }, ADMIN_KEY);
assert.equal(created.response.status, 201);
```

## Adding New Tests

**For a new use case:**
1. Create `BackEnd/tests/application/YourUseCaseUseCase.test.ts`
2. Import `node:assert/strict` and `node:test`
3. Implement needed test doubles (FixedClock, SequenceId, etc.) at the top of the file
4. Use `InMemory*Repository` implementations for data storage
5. Seed required data, construct the use case, call `execute()`, assert results

**For a new HTTP endpoint:**
1. Add test cases to `BackEnd/tests/http/NodeHttpServerAdapter.test.ts`
2. Follow the `startServer()` / `callJson()` / `finally { await close() }` pattern
3. Test auth enforcement, validation rejection, and happy path

**For frontend components:**
- No testing infrastructure exists yet
- Would need to add a test framework (Vitest recommended for Next.js projects)
- Would need to add `@testing-library/react` for component tests

---

*Testing analysis: 2026-03-06*
