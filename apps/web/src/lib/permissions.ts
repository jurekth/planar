import type {
  Approver,
  AttentionItem,
  Member,
  Policy,
} from "@/types/workspace";
export function matchesApprover(member: Member, approver: Approver) {
  return approver.kind === "person"
    ? member.id === approver.id
    : approver.kind === "team"
      ? member.teamIds.includes(approver.id)
      : member.approverRoles.some((r) => r === approver.id);
}
export function approvalPermission(
  member: Member,
  item: AttentionItem,
): string | undefined {
  if (member.role === "Viewer") return "Viewers cannot approve work.";
  if (item.status !== "waiting") return "This item is no longer waiting.";
  if (item.approvals.some((a) => a.memberId === member.id))
    return "You have already approved. Another eligible person must approve.";
  if (item.routing.ownerId && item.routing.ownerId !== member.id)
    return "This checkpoint is assigned to another person. Ask for a handoff.";
  if (!item.routing.eligible.some((a) => matchesApprover(member, a)))
    return "You are outside the eligible approver set.";
  return undefined;
}
export function approvalSatisfied(
  item: AttentionItem,
  policy: Policy,
  members: Member[],
) {
  const approved = members.filter(
    (m) =>
      item.approvals.some((a) => a.memberId === m.id) &&
      m.role !== "Viewer" &&
      item.routing.eligible.some((a) => matchesApprover(m, a)),
  );
  return (
    approved.length >= policy.requiredCount &&
    policy.requiredRoles.every((role) =>
      approved.some((m) => m.approverRoles.includes(role)),
    )
  );
}
export function isStale(item: AttentionItem, now = Date.now()) {
  return now - Date.parse(item.createdAt) > item.routing.slaHours * 3600000;
}
