export const codStatuses = ["PENDING_APPROVAL", "CONFIRMED", "REJECTED", "CANCELLED", "COMPLETED"] as const;
export const codOperations = ["accept", "reject", "cancel", "complete"] as const;
export type CodOperation = (typeof codOperations)[number];
export type CodStatus = (typeof codStatuses)[number];
