import { describe, expect, test } from "bun:test";
import {
  approvalPermission,
  approvalSatisfied,
  isStale,
} from "../src/lib/permissions";
import { attention, members, policies } from "../src/mocks/workspace";
describe("checkpoint routing and quorum", () => {
  test("viewer and person outside eligible set cannot approve", () => {
    expect(approvalPermission(members[4]!, attention[0]!)).toContain("Viewers");
    expect(approvalPermission(members[0]!, attention[1]!)).toContain("outside");
  });
  test("security needs two distinct people including specialist", () => {
    const item = structuredClone(attention[1]!);
    const policy = policies[2]!;
    item.approvals = [
      { memberId: "sam", at: "" },
      { memberId: "sam", at: "" },
    ];
    expect(approvalSatisfied(item, policy, members)).toBe(false);
    item.approvals.push({ memberId: "noor", at: "" });
    expect(approvalSatisfied(item, policy, members)).toBe(true);
  });
  test("assigned owner gates actions; duplicate approval forbidden", () => {
    expect(approvalPermission(members[1]!, attention[0]!)).toContain(
      "another person",
    );
    const item = structuredClone(attention[0]!);
    item.approvals = [{ memberId: "maya", at: "" }];
    expect(approvalPermission(members[0]!, item)).toContain("already approved");
  });
  test("SLA determines escalation", () => {
    expect(isStale(attention[0]!, Date.parse("2026-11-08T12:00:00Z"))).toBe(
      true,
    );
  });
});
