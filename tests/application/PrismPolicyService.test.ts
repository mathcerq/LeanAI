import assert from "node:assert/strict";
import test from "node:test";
import { PrismPolicyService } from "../../src/application/services/PrismPolicyService";

test("PrismPolicyService forces denied when decision is DENY", () => {
  const policy = new PrismPolicyService();

  const output = policy.enforce({
    decision: "DENY",
    riskLevel: "LOW",
    result: "SUCCESS",
  });

  assert.equal(output.result, "DENIED");
  assert.deepEqual(output.flags, ["forced_denial_by_policy"]);
});

test("PrismPolicyService blocks ALLOW with CRITICAL risk", () => {
  const policy = new PrismPolicyService();

  assert.throws(
    () =>
      policy.enforce({
        decision: "ALLOW",
        riskLevel: "CRITICAL",
        result: "SUCCESS",
      }),
    /PRiSM policy violation/,
  );
});

test("PrismPolicyService keeps original result when policy does not override", () => {
  const policy = new PrismPolicyService();

  const output = policy.enforce({
    decision: "REVIEW",
    riskLevel: "HIGH",
    result: "ERROR",
  });

  assert.equal(output.result, "ERROR");
  assert.deepEqual(output.flags, []);
});
