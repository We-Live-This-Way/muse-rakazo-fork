import { useEffect } from "react";
import { rpcQuery } from "../query/query";
import { useScreenQuery } from "../query/screen-query";
import type { ContextMeterData } from "./context-meter-data";
import { computeContextMeter } from "./context-meter-data";

export type { ContextMeterData } from "./context-meter-data";
export { formatTokenCount } from "./context-meter-data";

/**
 * The meter for a one-to-one bot chat. `refreshKey` changes when the chat gets a new message,
 * so a finished reply is counted without waiting for the next screen focus.
 */
export function useContextMeter(
  botId: string | undefined,
  refreshKey: string | number,
): ContextMeterData | null {
  const enabled = Boolean(botId);
  const usage = useScreenQuery(rpcQuery("usage/list"), { enabled });
  const catalog = useScreenQuery(rpcQuery("models/list"), { enabled }).data;
  const credentials = useScreenQuery(rpcQuery("models/credentials"), { enabled }).data;
  const { refetch } = usage;
  useEffect(() => {
    if (!enabled) return;
    // A reply's usage is written as its run finishes, a moment after the message lands.
    const timer = setTimeout(() => void refetch({ cancelRefetch: false }), 2500);
    return () => clearTimeout(timer);
  }, [enabled, refreshKey, refetch]);
  return computeContextMeter(botId, usage.data, catalog, credentials);
}
