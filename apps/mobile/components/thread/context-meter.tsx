import { useLingui } from "@lingui/react/macro";
import { Text, View } from "react-native";
import { useMobileTokens } from "../../lib/native/native";
import type { ContextMeterData } from "../../lib/thread/context-meter-data";
import { formatTokenCount } from "../../lib/thread/context-meter-data";

function useMeterColor(percent: number) {
  const tokens = useMobileTokens();
  if (percent >= 90) return tokens.destructive;
  if (percent >= 75) return tokens.warning;
  return tokens.primary;
}

function FillBar({ percent, width }: { percent: number; width: number | `${number}%` }) {
  const tokens = useMobileTokens();
  const color = useMeterColor(percent);
  return (
    <View
      style={{
        width,
        height: 4,
        borderRadius: 2,
        backgroundColor: tokens.muted,
        overflow: "hidden",
      }}
    >
      <View
        style={{
          width: `${Math.max(percent, percent > 0 ? 3 : 0)}%`,
          height: "100%",
          borderRadius: 2,
          backgroundColor: color,
        }}
      />
    </View>
  );
}

function useMeterLabel(meter: ContextMeterData) {
  const { t } = useLingui();
  const used = formatTokenCount(meter.usedTokens);
  const total = formatTokenCount(meter.contextWindow);
  const percent = meter.percent;
  return t`Context ${percent}% used, ${used} of ${total} tokens`;
}

/** The idle composer's left gap: how full the context is, as a percent over a fill bar. */
export function ContextMeterPercent({ meter }: { meter: ContextMeterData }) {
  const tokens = useMobileTokens();
  const label = useMeterLabel(meter);
  return (
    <View
      testID="context-meter-percent"
      accessible
      accessibilityLabel={label}
      style={{ width: 52, alignItems: "center", justifyContent: "center", gap: 4, height: 44 }}
    >
      <Text
        numberOfLines={1}
        style={{ color: tokens.mutedForeground, fontSize: 12, fontWeight: "600" }}
      >
        {meter.percent}%
      </Text>
      <FillBar percent={meter.percent} width={40} />
    </View>
  );
}

/** The idle composer's right gap: tokens used out of the window. */
export function ContextMeterCount({ meter }: { meter: ContextMeterData }) {
  const tokens = useMobileTokens();
  return (
    <View
      testID="context-meter-count"
      accessibilityElementsHidden
      importantForAccessibility="no-hide-descendants"
      style={{ width: 52, alignItems: "center", justifyContent: "center", height: 44 }}
    >
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={{ color: tokens.mutedForeground, fontSize: 11, fontWeight: "600" }}
      >
        {formatTokenCount(meter.usedTokens)}
      </Text>
      <Text
        numberOfLines={1}
        adjustsFontSizeToFit
        minimumFontScale={0.7}
        style={{ color: tokens.mutedForeground, fontSize: 11 }}
      >
        /{formatTokenCount(meter.contextWindow)}
      </Text>
    </View>
  );
}

/** While typing: one thin line over the input with the percent, the bar and the count. */
export function ContextMeterStrip({ meter }: { meter: ContextMeterData }) {
  const tokens = useMobileTokens();
  const label = useMeterLabel(meter);
  return (
    <View
      testID="context-meter-strip"
      accessible
      accessibilityLabel={label}
      pointerEvents="none"
      style={{
        flexDirection: "row",
        alignItems: "center",
        justifyContent: "center",
        gap: 8,
        marginTop: 6,
        height: 16,
      }}
    >
      <Text style={{ color: tokens.mutedForeground, fontSize: 11, fontWeight: "600" }}>
        {meter.percent}%
      </Text>
      <FillBar percent={meter.percent} width={72} />
      <Text style={{ color: tokens.mutedForeground, fontSize: 11 }}>
        {formatTokenCount(meter.usedTokens)}/{formatTokenCount(meter.contextWindow)}
      </Text>
    </View>
  );
}

/** One side gap of the resting composer, lined up with a single line of text `lift` tall. */
export function ContextMeterSide({
  meter,
  side,
  lift,
}: {
  meter: ContextMeterData | null | undefined;
  side: "start" | "end";
  lift: number;
}) {
  if (!meter) return null;
  return (
    <View style={{ marginBottom: (lift - 44) / 2 }}>
      {side === "start" ? (
        <ContextMeterPercent meter={meter} />
      ) : (
        <ContextMeterCount meter={meter} />
      )}
    </View>
  );
}
