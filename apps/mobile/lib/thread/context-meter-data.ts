import type { ModelCatalogEntry, ModelCredential, RpcOutput } from "@rakazo/contracts";

/**
 * How full a chat's model context is, from the server's own usage records: the prompt the
 * model last read for this bot (uncached input + cache read + cache write) plus the reply it
 * wrote, against that model's context window. Nothing here is estimated: when either number is
 * missing the meter is not shown.
 */
export type ContextMeterData = {
  usedTokens: number;
  contextWindow: number;
  /** 0–100, rounded; a full window reads 100 even when the count runs past it. */
  percent: number;
  model: string;
};

type UsageRecord = RpcOutput<"usage/list">[number];

type UsageLike = Pick<
  UsageRecord,
  | "botId"
  | "provider"
  | "model"
  | "inputTokens"
  | "outputTokens"
  | "cacheReadTokens"
  | "cacheWriteTokens"
  | "operationKind"
  | "createdAt"
>;

type CatalogLike = Pick<ModelCatalogEntry, "provider" | "id" | "contextWindow">;
type CredentialLike = Pick<
  ModelCredential,
  "provider" | "modelId" | "contextWindow" | "modelSettings"
>;

/** Calls that answered in the chat; setup, retrieval, subagent and compaction calls read other prompts. */
function isAnswer(record: UsageLike): boolean {
  return record.operationKind === undefined || record.operationKind === "answer";
}

/** The newest answering call recorded for the bot, or null when the server has none. */
export function latestBotAnswer<T extends UsageLike>(
  records: readonly T[],
  botId: string,
): T | null {
  let latest: T | null = null;
  for (const record of records) {
    if (record.botId !== botId || !isAnswer(record) || record.inputTokens === null) continue;
    if (!latest || record.createdAt > latest.createdAt) latest = record;
  }
  return latest;
}

/** Tokens that call put in the context: its whole prompt and the reply it added. */
export function contextTokensOf(record: UsageLike): number | null {
  if (record.inputTokens === null) return null;
  return (
    record.inputTokens +
    (record.cacheReadTokens ?? 0) +
    (record.cacheWriteTokens ?? 0) +
    (record.outputTokens ?? 0)
  );
}

/**
 * The window the model runs with: a per-model setting on one of the provider's connections
 * first (what the runtime uses), then the connection's own limit for its model, then the
 * catalog's model card. Undefined when none of them says.
 */
export function contextWindowFor(
  provider: string,
  model: string,
  catalog: readonly CatalogLike[],
  credentials: readonly CredentialLike[],
): number | undefined {
  for (const credential of credentials) {
    if (credential.provider !== provider) continue;
    const setting = credential.modelSettings?.[model]?.contextWindow;
    if (setting) return setting;
  }
  for (const credential of credentials) {
    if (
      credential.provider === provider &&
      credential.modelId === model &&
      credential.contextWindow
    )
      return credential.contextWindow;
  }
  return catalog.find((entry) => entry.provider === provider && entry.id === model)?.contextWindow;
}

export function computeContextMeter(
  botId: string | undefined,
  records: readonly UsageLike[] | undefined,
  catalog: readonly CatalogLike[] | undefined,
  credentials: readonly CredentialLike[] | undefined,
): ContextMeterData | null {
  if (!botId || !records || !catalog) return null;
  const latest = latestBotAnswer(records, botId);
  if (!latest) return null;
  const usedTokens = contextTokensOf(latest);
  const contextWindow = contextWindowFor(latest.provider, latest.model, catalog, credentials ?? []);
  if (usedTokens === null || !contextWindow) return null;
  const percent = Math.min(100, Math.max(0, Math.round((usedTokens / contextWindow) * 100)));
  return { usedTokens, contextWindow, percent, model: latest.model };
}

/** "81k", "1000k", "950", "1.2M" style counts, short enough for the composer's side gaps. */
export function formatTokenCount(tokens: number): string {
  if (tokens < 1000) return String(Math.max(0, Math.round(tokens)));
  if (tokens < 10_000_000) return `${Math.round(tokens / 1000)}k`;
  return `${(tokens / 1_000_000).toFixed(1).replace(/\.0$/, "")}M`;
}
