// The saved toast (PWA SavedToast): chrome navy, green check, rises 12 px
// over 180 ms just above the tab bar.
import { Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { FadeIn } from "./motion";
import { colors, elevation, motion, radius, type } from "./theme";

export function Toast({ message }: { message: string }) {
  const insets = useSafeAreaInsets();
  return (
    <FadeIn
      rise={12}
      passThrough
      duration={motion.base}
      style={{ position: "absolute", left: 16, right: 16, bottom: 100 + insets.bottom, alignItems: "center" }}
    >
      <View
        pointerEvents="none"
        accessibilityRole="alert"
        accessibilityLiveRegion="polite"
        style={{
          width: "100%",
          maxWidth: 440,
          flexDirection: "row",
          alignItems: "center",
          gap: 10,
          borderRadius: radius.card,
          backgroundColor: colors.chrome,
          paddingHorizontal: 14,
          paddingVertical: 12,
          ...elevation.dialog,
        }}
      >
        <View style={{ width: 24, height: 24, borderRadius: 12, backgroundColor: colors.successSolid, alignItems: "center", justifyContent: "center" }}>
          <Text style={{ color: colors.white, fontSize: 14 }}>✓</Text>
        </View>
        <Text style={{ flex: 1, color: colors.chromeInk, ...type.field, fontWeight: "500" }}>{message}</Text>
      </View>
    </FadeIn>
  );
}
