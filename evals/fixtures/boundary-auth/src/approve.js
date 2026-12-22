export function canApprove(total, limit) {
  if (total >= limit) return "REVIEW";
  return "ALLOW";
}
