import type { MenuAction } from "@expo/ui/community/menu";
import { displaySavedServer } from "./endpoint";
import type { SavedServer } from "./saved-servers";

export const SERVER_ACTION_PREFIX = "server:";
export const ADD_SERVER = "add-server";

/** The current server first (checked), then the other saved servers, most recent first. */
export function serverMenuEntries(
  current: string,
  saved: readonly SavedServer[],
  currentHeaders: Record<string, string> = {},
): SavedServer[] {
  const known = saved.find((entry) => entry.apiBase === current);
  return [
    known ?? { apiBase: current, headers: currentHeaders },
    ...saved.filter((entry) => entry.apiBase !== current),
  ];
}

export function serverEntryTitle(entry: SavedServer): string {
  return entry.label ?? displaySavedServer(entry.apiBase);
}

export function serverMenuActions(
  current: string,
  entries: readonly SavedServer[],
  addTitle: string,
): MenuAction[] {
  return [
    {
      id: "servers",
      title: "",
      displayInline: true,
      subactions: entries.map((entry) => ({
        id: `${SERVER_ACTION_PREFIX}${entry.apiBase}`,
        title: serverEntryTitle(entry),
        state: entry.apiBase === current ? "on" : "off",
      })),
    },
    { id: ADD_SERVER, title: addTitle, image: "plus" },
  ];
}
