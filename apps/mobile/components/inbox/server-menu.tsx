import { MenuView } from "@expo/ui/community/menu";
import { useLingui } from "@lingui/react/macro";
import { typeScale } from "@rakazo/ui-tokens";
import { useRouter } from "expo-router";
import { useRef, useState } from "react";
import { ActivityIndicator, Alert, StyleSheet, Text, View } from "react-native";
import { currentApiBase } from "../../lib/api/api";
import { saveApiBase } from "../../lib/api/api-server";
import { probeApiBase } from "../../lib/api/endpoint";
import type { SavedServer } from "../../lib/api/saved-servers";
import { savedServers } from "../../lib/api/saved-servers";
import { serverHeaders } from "../../lib/api/server-headers";
import {
  ADD_SERVER,
  SERVER_ACTION_PREFIX,
  serverEntryTitle,
  serverMenuActions,
  serverMenuEntries,
} from "../../lib/api/server-menu";
import { resolveMobileAppearance } from "../../lib/appearance/appearance";
import { native, useThemedStyles } from "../../lib/native/native";
import { confirmUnsentSendLoss } from "../../lib/thread/send/unsent-send-warning";
import { NativeSymbol } from "../native/native-symbol";

/**
 * The inbox's top-left title: which server the app is on. Tapping it lists the saved servers
 * and switches in one tap (each server keeps its own sign-in), or opens the server screen to
 * add another.
 */
export function ServerTitleMenu() {
  const { t } = useLingui();
  const router = useRouter();
  const styles = useThemedStyles(createStyles);
  const [switching, setSwitching] = useState(false);
  const busy = useRef(false);
  const current = currentApiBase();
  const entries = serverMenuEntries(current, savedServers(), serverHeaders(current));
  const active = entries[0]!;

  async function switchTo(target: SavedServer) {
    if (busy.current || target.apiBase === current) return;
    busy.current = true;
    setSwitching(true);
    try {
      const probed = await probeApiBase(target.apiBase, fetch, target.headers);
      if (!probed.ok) {
        Alert.alert(t`Could not reach ${serverEntryTitle(target)}`, probed.error);
        return;
      }
      if (!(await confirmUnsentSendLoss("server-switch"))) return;
      const saved = await saveApiBase(probed.url, target.headers);
      if (!saved.ok) Alert.alert(t`Could not switch servers`, saved.error);
    } finally {
      busy.current = false;
      setSwitching(false);
    }
  }

  return (
    <MenuView
      actions={serverMenuActions(current, entries, t`Add server…`)}
      colorScheme={resolveMobileAppearance()}
      style={styles.anchor}
      onPressAction={({ nativeEvent }) => {
        const action = nativeEvent.event;
        if (action === ADD_SERVER) {
          router.push("/server");
          return;
        }
        if (!action.startsWith(SERVER_ACTION_PREFIX)) return;
        const apiBase = action.slice(SERVER_ACTION_PREFIX.length);
        const target = entries.find((entry) => entry.apiBase === apiBase);
        if (target) void switchTo(target);
      }}
    >
      <View
        accessible
        accessibilityRole="button"
        accessibilityLabel={t`Server: ${serverEntryTitle(active)}`}
        accessibilityHint={t`Switch servers`}
        testID="server-menu"
        style={styles.title}
      >
        <NativeSymbol
          ios="server.rack"
          android="server-outline"
          size={14}
          color={native.secondaryLabel}
        />
        <Text numberOfLines={1} style={styles.name}>
          {serverEntryTitle(active)}
        </Text>
        {switching ? (
          <ActivityIndicator size="small" />
        ) : (
          <NativeSymbol
            ios="chevron.down"
            android="chevron-down"
            size={12}
            weight="semibold"
            color={native.secondaryLabel}
          />
        )}
      </View>
    </MenuView>
  );
}

function createStyles() {
  return StyleSheet.create({
    anchor: { flexShrink: 1, minWidth: 0, maxWidth: "100%" },
    title: {
      flexDirection: "row",
      alignItems: "center",
      gap: 6,
      maxWidth: 220,
      flexShrink: 1,
      minWidth: 0,
      minHeight: 44,
      paddingHorizontal: 8,
    },
    name: {
      color: native.label,
      ...typeScale.body,
      fontWeight: "600",
      flexShrink: 1,
    },
  });
}
