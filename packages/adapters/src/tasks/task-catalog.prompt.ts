/**
 * Guidance injected alongside the catalog tool. Keep this short: the live
 * records returned by task_catalog are the source of truth for names and ids.
 */
export const TASK_CATALOG_GUIDANCE = [
  "task_catalog is the source of truth for open work, routines and skills; for an existing one, call it first and use the exact id/name. Verify work before scratchpad_complete.",
  "schedule_create takes exactly one timing mode (cron, every+unit, runAt, delayMinutes or delaySeconds); confirm with schedule_list. Change routines with schedule_update, not cancel and recreate.",
  "If a tool errors, fix the specific field once; if that fails too, stop and say what is blocking.",
].join("\n");
