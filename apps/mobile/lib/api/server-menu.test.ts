import { describe, expect, it } from "vitest";
import type { SavedServer } from "./saved-servers";
import { serverEntryTitle, serverMenuActions, serverMenuEntries } from "./server-menu";

describe("server menu", () => {
  const saved: SavedServer[] = [
    { apiBase: "https://rakazo.example.com", headers: {}, label: "Home server" },
    { apiBase: "https://laptop.example.net", headers: { "x-a": "1" } },
  ];

  it("puts the current server first and lists the rest once", () => {
    expect(serverMenuEntries("https://laptop.example.net", saved).map((s) => s.apiBase)).toEqual([
      "https://laptop.example.net",
      "https://rakazo.example.com",
    ]);
  });

  it("lists a current server that is not saved yet", () => {
    const entries = serverMenuEntries("https://new.example.org", saved, { "x-b": "2" });
    expect(entries[0]).toEqual({ apiBase: "https://new.example.org", headers: { "x-b": "2" } });
    expect(entries).toHaveLength(3);
  });

  it("checks the current server and ends with Add server", () => {
    const entries = serverMenuEntries("https://rakazo.example.com", saved);
    const actions = serverMenuActions("https://rakazo.example.com", entries, "Add server…");
    expect(actions[0]?.subactions?.map((a) => [a.title, a.state])).toEqual([
      ["Home server", "on"],
      [serverEntryTitle(saved[1]!), "off"],
    ]);
    expect(actions[1]).toMatchObject({ id: "add-server", title: "Add server…" });
  });
});
