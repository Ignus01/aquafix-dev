// Shared building blocks copied from the PWA's web/src/app/m/ui.tsx and
// components.tsx: header bar, search box, confirm dialog, sheets, footer,
// pills and empty states.
import { Ionicons } from "@expo/vector-icons";
import { router } from "expo-router";
import { type ReactNode, useState } from "react";
import {
  ActivityIndicator,
  Modal,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  type TextInputProps,
  View,
  type ViewStyle,
} from "react-native";
import { SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { colors, elevation, motion, radius, size, STATUS_LABELS, statusColours, type } from "./theme";

// The navy title bar (chrome token, as the web sidebar and the PWA). `brand` shows the Aquafix mark (home screens); other
// screens get a back arrow.
export function Header({ title, back, brand, right }: { title: string; back?: boolean | (() => void); brand?: boolean; right?: ReactNode }) {
  const insets = useSafeAreaInsets();
  const onBack = typeof back === "function" ? back : () => (router.canGoBack() ? router.back() : router.replace("/"));
  return (
    <View style={[s.header, { paddingTop: insets.top }]}>
      <View style={s.headerSide}>
        {brand ? (
          <Text style={s.brand}>Aquafix</Text>
        ) : back ? (
          <Pressable onPress={onBack} accessibilityLabel="Back" accessibilityRole="button" hitSlop={8} style={({ pressed }) => [s.backBtn, pressed && { backgroundColor: colors.chromeActive }]}>
            <Ionicons name="chevron-back" size={26} color={colors.chromeInk} />
          </Pressable>
        ) : null}
      </View>
      <Text style={s.headerTitle} numberOfLines={1}>
        {title}
      </Text>
      <View style={[s.headerSide, { alignItems: "flex-end" }]}>{right}</View>
    </View>
  );
}

// The bottom Home bar every /m page has.
export function HomeBar() {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.homeBar, { paddingBottom: Math.max(insets.bottom, 6) }]}>
      <Pressable onPress={() => router.dismissTo("/")} style={({ pressed }) => [s.homeBtn, pressed && { backgroundColor: colors.hover }]}>
        <Ionicons name="home" size={26} color={colors.primary} />
        <Text style={s.homeText}>Home</Text>
      </Pressable>
    </View>
  );
}

export function Screen({ children, bg = colors.page }: { children: ReactNode; bg?: string }) {
  return (
    <SafeAreaView edges={["left", "right"]} style={{ flex: 1, backgroundColor: bg }}>
      {children}
    </SafeAreaView>
  );
}

export function SearchBox({ value, onChange, placeholder }: { value: string; onChange: (v: string) => void; placeholder: string }) {
  return (
    <View style={s.search}>
      <Ionicons name="search" size={20} color={colors.muted} style={{ marginHorizontal: 16 }} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.faint}
        style={s.searchInput}
        autoCorrect={false}
        clearButtonMode="while-editing"
        returnKeyType="search"
      />
    </View>
  );
}

export function Empty({ icon = "ban", children }: { icon?: keyof typeof Ionicons.glyphMap; children: ReactNode }) {
  return (
    <View style={s.empty}>
      <View style={s.emptyIcon}>
        <Ionicons name={icon} size={24} color={colors.primary} />
      </View>
      <Text style={s.emptyText}>{children}</Text>
    </View>
  );
}

export function Loading() {
  return (
    <View style={{ padding: 40, alignItems: "center" }}>
      <ActivityIndicator color={colors.primary} />
    </View>
  );
}

// primary: the one main action (Save). strong: a firm action that is not the
// save (Add note). secondary: Cancel / Close. "green", "dark" and "light" are
// the old names for the same three.
type BtnKind = "primary" | "strong" | "secondary" | "danger" | "green" | "dark" | "light";
export function Button({
  title,
  onPress,
  kind = "primary",
  disabled,
  style,
  icon,
}: {
  title: string;
  onPress: () => void;
  kind?: BtnKind;
  disabled?: boolean;
  style?: ViewStyle;
  icon?: keyof typeof Ionicons.glyphMap;
}) {
  const k = kind === "green" ? "primary" : kind === "dark" ? "strong" : kind === "light" ? "secondary" : kind;
  const bg = { primary: colors.primary, strong: colors.chrome, secondary: colors.card, danger: colors.dangerSolid }[k];
  const fg = { primary: colors.onPrimary, strong: colors.chromeInk, secondary: colors.ink, danger: colors.white }[k];
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={({ pressed }) => [
        s.btn,
        { backgroundColor: bg, opacity: disabled ? 0.6 : 1, transform: [{ scale: pressed ? motion.pressScale : 1 }] },
        k === "secondary" && { borderWidth: 1, borderColor: colors.borderStrong },
        style,
      ]}
    >
      {icon && <Ionicons name={icon} size={18} color={fg} style={{ marginRight: 6 }} />}
      <Text style={[s.btnText, { color: fg, fontWeight: k === "secondary" ? "500" : "600" }]}>{title}</Text>
    </Pressable>
  );
}

// The green floating New button.
export function NewButton({ onPress, disabled }: { onPress: () => void; disabled?: boolean }) {
  return (
    <Pressable
      onPress={onPress}
      disabled={disabled}
      style={({ pressed }) => [s.fab, { opacity: disabled ? 0.5 : 1, transform: [{ scale: pressed ? 0.95 : 1 }] }]}
      accessibilityLabel="New"
    >
      <Ionicons name="add" size={22} color={colors.onPrimary} />
      <Text style={s.fabText}>New</Text>
    </Pressable>
  );
}

// Fixed Cancel / Save bar above the Home bar.
export function FormFooter({ children }: { children: ReactNode }) {
  return <View style={s.footer}>{children}</View>;
}

export function ErrorLine({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <Text style={s.error}>{children}</Text>;
}

export function ErrorBox({ children }: { children?: ReactNode }) {
  if (!children) return null;
  return <Text style={s.errorBox}>{children}</Text>;
}

export function Label({ children, style }: { children: ReactNode; style?: object }) {
  return <Text style={[s.label, style]}>{children}</Text>;
}

export function Input(props: TextInputProps & { invalid?: boolean }) {
  const { style, invalid, editable, ...rest } = props;
  return (
    <TextInput
      placeholderTextColor={colors.faint}
      editable={editable}
      {...rest}
      style={[s.input, editable === false && s.inputDisabled, invalid && { borderColor: colors.danger }, props.multiline && s.textarea, style]}
    />
  );
}

// Soft chip with a dot: the same tones as the web StatusChip.
export function StatusPill({ status }: { status: string }) {
  const t = statusColours(status);
  return (
    <View style={[s.pill, { backgroundColor: t.bg }]}>
      <View style={[s.pillDot, { backgroundColor: t.fg }]} />
      <Text style={[s.pillText, { color: t.fg }]}>{STATUS_LABELS[status] ?? status}</Text>
    </View>
  );
}

export function GradingPill({ name, hex, small }: { name: string; hex: string | null; small?: boolean }) {
  return (
    <View style={[s.grading, { backgroundColor: hex ?? colors.neutralSolid }, small && { paddingHorizontal: 8, paddingVertical: 3 }]}>
      <Text style={[s.gradingText, small && { fontSize: 13 }]}>{name}</Text>
    </View>
  );
}

export function Badge({ count, tone = "info" }: { count: number; tone?: "info" | "danger" }) {
  if (!count) return null;
  return (
    <View style={[s.badge, { backgroundColor: tone === "danger" ? colors.dangerSolid : colors.infoSolid }]}>
      <Text style={s.badgeText}>{count}</Text>
    </View>
  );
}

// "Are you sure?" with Proceed / Cancel — the PWA's Confirmation dialog.
export function ConfirmDialog({
  open,
  title = "Confirmation",
  message = "Are you sure?",
  proceedLabel = "Proceed",
  onProceed,
  onCancel,
}: {
  open: boolean;
  title?: string;
  message?: string;
  proceedLabel?: string;
  onProceed: () => void;
  onCancel: () => void;
}) {
  return (
    <Modal visible={open} transparent animationType="fade" onRequestClose={onCancel}>
      <View style={s.dialogBackdrop}>
        <View style={s.dialog}>
          <View style={s.dialogHead}>
            <Text style={s.dialogTitle}>{title}</Text>
            <Pressable onPress={onCancel} accessibilityLabel="Close" accessibilityRole="button" style={s.dialogClose}>
              <Ionicons name="close" size={22} color={colors.ink} />
            </Pressable>
          </View>
          <Text style={s.dialogMessage}>{message}</Text>
          <View style={{ flexDirection: "row", gap: 12, padding: 20, paddingTop: 0 }}>
            <Pressable onPress={onProceed} accessibilityRole="button" style={({ pressed }) => [s.dialogProceed, pressed && { transform: [{ scale: motion.pressScale }] }]}>
              <Text style={{ color: colors.onPrimary, fontSize: 17, fontWeight: "600" }}>{proceedLabel}</Text>
            </Pressable>
            <Pressable onPress={onCancel} accessibilityRole="button" style={({ pressed }) => [s.dialogCancel, pressed && { backgroundColor: colors.hover }]}>
              <Text style={{ color: colors.ink, fontSize: 17, fontWeight: "500" }}>Cancel</Text>
            </Pressable>
          </View>
        </View>
      </View>
    </Modal>
  );
}

// A full-screen sheet over the page (photos, pick lists, popups).
export function Sheet({
  open,
  title,
  onClose,
  footer,
  children,
  scroll = true,
}: {
  open: boolean;
  title: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
  scroll?: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <Modal visible={open} animationType="slide" onRequestClose={onClose}>
      <View style={{ flex: 1, backgroundColor: colors.page }}>
        <View style={[s.sheetHead, { paddingTop: insets.top }]}>
          <Text style={s.headerTitle}>{title}</Text>
        </View>
        {scroll ? (
          <ScrollView style={{ flex: 1 }} keyboardShouldPersistTaps="handled">
            {children}
          </ScrollView>
        ) : (
          <View style={{ flex: 1 }}>{children}</View>
        )}
        <View style={[s.sheetFoot, { paddingBottom: Math.max(insets.bottom, 12) }]}>
          {footer ?? <Button title="Close" kind="light" onPress={onClose} style={{ flex: 1 }} />}
        </View>
      </View>
    </Modal>
  );
}

// A select input: shows the chosen label, opens a pick list.
export function SelectField({
  value,
  options,
  onChange,
  placeholder = "Select…",
  disabled,
  invalid,
  title,
}: {
  value: string;
  options: { value: string; label: string }[];
  onChange: (v: string) => void;
  placeholder?: string;
  disabled?: boolean;
  invalid?: boolean;
  title: string;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const chosen = options.find((o) => o.value === value);
  const q = query.trim().toLowerCase();
  const rows = q ? options.filter((o) => o.label.toLowerCase().includes(q)) : options;
  return (
    <>
      <Pressable
        disabled={disabled}
        onPress={() => setOpen(true)}
        style={[s.input, s.select, disabled && s.inputDisabled, invalid && { borderColor: colors.danger }]}
      >
        <Text style={{ flex: 1, fontSize: 17, color: chosen ? colors.ink : colors.faint }} numberOfLines={1}>
          {chosen?.label ?? placeholder}
        </Text>
        <Ionicons name="chevron-down" size={18} color={colors.muted} />
      </Pressable>
      <Sheet open={open} title={title} onClose={() => setOpen(false)}>
        {options.length > 8 && <SearchBox value={query} onChange={setQuery} placeholder="Search" />}
        <Pressable
          onPress={() => {
            onChange("");
            setOpen(false);
          }}
          style={s.option}
        >
          <Text style={[s.optionText, { color: colors.faint }]}>{placeholder}</Text>
        </Pressable>
        {rows.map((o) => (
          <Pressable
            key={o.value}
            onPress={() => {
              onChange(o.value);
              setOpen(false);
              setQuery("");
            }}
            style={({ pressed }) => [s.option, pressed && { backgroundColor: colors.hover }]}
          >
            <Text style={[s.optionText, o.value === value && { fontWeight: "700", color: colors.primary }]}>{o.label}</Text>
          </Pressable>
        ))}
      </Sheet>
    </>
  );
}


export function Row({ children, onPress, style }: { children: ReactNode; onPress?: () => void; style?: ViewStyle }) {
  if (!onPress) return <View style={[s.row, style]}>{children}</View>;
  return (
    <Pressable onPress={onPress} style={({ pressed }) => [s.row, pressed && { backgroundColor: colors.hover }, style]}>
      {children}
    </Pressable>
  );
}

export const s = StyleSheet.create({
  header: {
    backgroundColor: colors.chrome,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 12,
    minHeight: size.header,
    ...elevation.popover,
  },
  headerSide: { width: 88, height: 56, justifyContent: "center" },
  backBtn: { width: size.tapField, height: size.tapField, marginLeft: -4, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  brand: { color: colors.chromeInk, fontSize: 22, fontWeight: "600", fontStyle: "italic" },
  headerTitle: { flex: 1, textAlign: "center", color: colors.chromeInk, ...type.fieldTitle, fontWeight: "600" },
  homeBar: { borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card, alignItems: "center", paddingTop: 6 },
  homeBtn: { alignItems: "center", justifyContent: "center", minWidth: 96, minHeight: size.tapField, paddingHorizontal: 16, paddingVertical: 4, borderRadius: radius.control },
  homeText: { fontSize: 14, fontWeight: "600", color: colors.primary },
  search: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    height: 54,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
    ...elevation.raised,
  },
  searchInput: { flex: 1, fontSize: 18, color: colors.ink, paddingRight: 12, height: "100%" },
  empty: { alignItems: "center", paddingHorizontal: 24, paddingVertical: 56, gap: 12 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: 19, fontWeight: "500", color: colors.muted, textAlign: "center" },
  btn: { height: size.fieldButton, minWidth: 110, borderRadius: radius.card, paddingHorizontal: 24, alignItems: "center", justifyContent: "center", flexDirection: "row" },
  btnText: { ...type.field },
  fab: {
    position: "absolute",
    right: 16,
    bottom: 20,
    height: 56,
    paddingHorizontal: 24,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    ...elevation.dialog,
  },
  fabText: { color: colors.onPrimary, fontSize: 19, fontWeight: "600" },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    ...elevation.popover,
  },
  error: { marginTop: 6, fontSize: 15, color: colors.danger },
  errorBox: { marginTop: 12, borderRadius: radius.control, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.dangerBg, paddingHorizontal: 12, paddingVertical: 8, fontSize: 16, color: colors.danger },
  label: { marginBottom: 6, ...type.lead, fontWeight: "600", color: colors.ink },
  input: {
    minHeight: size.fieldInput,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
    paddingHorizontal: 16,
    fontSize: type.field.fontSize,
    color: colors.ink,
  },
  inputDisabled: { backgroundColor: colors.sunken, borderColor: colors.border, color: colors.muted },
  textarea: { minHeight: 110, paddingTop: 12, textAlignVertical: "top" },
  select: { flexDirection: "row", alignItems: "center" },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4, alignSelf: "flex-start" },
  pillDot: { width: 8, height: 8, borderRadius: 4 },
  pillText: { fontSize: 15, fontWeight: "600" },
  grading: { borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 2, alignSelf: "flex-start" },
  gradingText: { color: colors.white, fontSize: 15, fontWeight: "600" },
  badge: {
    position: "absolute",
    top: -4,
    right: -12,
    borderWidth: 2,
    borderColor: colors.card,
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    backgroundColor: colors.infoSolid,
    alignItems: "center",
    justifyContent: "center",
    paddingHorizontal: 6,
  },
  badgeText: { color: colors.white, fontSize: 15, fontWeight: "600" },
  dialogBackdrop: { flex: 1, backgroundColor: colors.overlay, paddingHorizontal: 16, paddingTop: "40%", alignItems: "center" },
  dialog: { width: "100%", maxWidth: 440, borderRadius: radius.sheet, backgroundColor: colors.card, ...elevation.dialog },
  dialogHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", borderBottomWidth: 1, borderBottomColor: colors.border, paddingHorizontal: 20, paddingVertical: 12 },
  dialogClose: { width: size.tap, height: size.tap, marginRight: -10, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  dialogTitle: { fontSize: 20, fontWeight: "700", color: colors.ink },
  dialogMessage: { padding: 20, fontSize: 19, color: colors.ink },
  dialogProceed: { height: size.fieldButton, minWidth: 110, borderRadius: radius.card, backgroundColor: colors.primary, paddingHorizontal: 24, alignItems: "center", justifyContent: "center" },
  dialogCancel: { height: size.fieldButton, borderRadius: radius.card, alignItems: "center", borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: 24, justifyContent: "center" },
  sheetHead: { backgroundColor: colors.chrome, minHeight: 56, justifyContent: "center", alignItems: "center" },
  sheetFoot: { flexDirection: "row", gap: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card, paddingHorizontal: 16, paddingTop: 12 },
  option: { minHeight: size.tapField, justifyContent: "center", paddingHorizontal: 16, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.divider, backgroundColor: colors.card },
  optionText: { fontSize: 19, color: colors.ink },
  row: { borderBottomWidth: 1, borderBottomColor: colors.divider, paddingHorizontal: 16, paddingVertical: 14, backgroundColor: colors.card },
});
