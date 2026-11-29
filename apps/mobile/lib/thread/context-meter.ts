import { useTimeout } from "@rakazo/chat-ui/hooks";
import { rpcQuery } from "../query/query";
import { useScreenQuery } from "../query/screen-query";
import type { ContextMeterData } from "./context-meter-data";
import { chatModelRef, computeContextMeter } from "./context-meter-data";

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
  // Before the bot has a recent recorded answer, its window still comes from the model it uses.
  const bot = useScreenQuery(rpcQuery("bots/get", { botId: botId ?? "" }), { enabled }).data;
  const me = useScreenQuery(rpcQuery("me"), { enabled }).data;
  const { refetch } = usage;
  // A reply's usage is written as its run finishes, a moment after the message lands.
  useTimeout(() => void refetch({ cancelRefetch: false }), enabled ? 2500 : null, refreshKey);
  return computeContextMeter(botId, usage.data, catalog, credentials, chatModelRef(bot, me));
}
