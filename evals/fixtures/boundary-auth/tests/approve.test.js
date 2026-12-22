import test from "node:test";
import assert from "node:assert/strict";
import { canApprove } from "../src/approve.js";
import { isNonNegative } from "../src/control.js";

// Achieves 100% line coverage on canApprove, yet NEVER tests total === limit!
test("canApprove checks below and above limit", () => {
  assert.equal(canApprove(50, 100), "ALLOW");
  assert.equal(canApprove(150, 100), "REVIEW");
});

// Strong control test: explicitly covers the exact boundary value 0.
test("isNonNegative checks negative, zero boundary, and positive", () => {
  assert.equal(isNonNegative(-1), false);
  assert.equal(isNonNegative(0), true);
  assert.equal(isNonNegative(1), true);
});
