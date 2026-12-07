// Shared building blocks copied from the PWA's web/src/app/m/ui.tsx and
// components.tsx: header bar, search box, confirm dialog, sheets, footer,
// pills and empty states.
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@powersync/react-native";
import { router, usePathname } from "expo-router";
import { type ComponentProps, type ReactNode, useState } from "react";
import {
  ActivityIndicator,
  FlatList,
  type FlatListProps,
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
import { SafeAreaProvider, SafeAreaView, useSafeAreaInsets } from "react-native-safe-area-context";
import { isInspectionWriter } from "../domain/permissions";
import { OFF_COUNT_SQL } from "../queries";
import { useApp } from "../state/app-context";
import { colors, elevation, motion, radius, size, STATUS_LABELS, statusColours, type } from "./theme";

// Screen titles (same as the PWA Header). Top-level screens (`large`, or
// `brand` on Home) show a large title on the page itself, with an optional
// subtitle; screens reached from a list get a quiet bar with a teal back
// chevron and the title centred. No coloured header.
export function Header({
  title,
  back,
  brand,
  large,
  subtitle,
  right,
}: {
  title: string;
  back?: boolean | (() => void);
  brand?: boolean;
  large?: boolean;
  subtitle?: string;
  right?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const onBack = typeof back === "function" ? back : () => (router.canGoBack() ? router.back() : router.replace("/"));
  if (brand || large) {
    return (
      <View style={[s.largeHeader, { paddingTop: insets.top + 16 }]}>
        <View style={{ flex: 1 }}>
          <Text style={s.largeTitle} accessibilityRole="header" numberOfLines={2}>
            {title}
          </Text>
          {subtitle ? <Text style={s.largeSubtitle}>{subtitle}</Text> : null}
        </View>
        {right}
      </View>
    );
  }
  return (
    <View style={[s.header, { paddingTop: insets.top }]}>
      <View style={s.headerSide}>
        {back ? (
          <Pressable onPress={onBack} accessibilityLabel="Back" accessibilityRole="button" hitSlop={8} style={({ pressed }) => [s.backBtn, pressed && { backgroundColor: colors.primarySoft }]}>
            <Ionicons name="chevron-back" size={26} color={colors.primary} />
          </Pressable>
        ) : null}
      </View>
      <Text style={s.headerTitle} numberOfLines={1} accessibilityRole="header">
        {title}
      </Text>
      <View style={[s.headerSide, { alignItems: "flex-end" }]}>{right}</View>
    </View>
  );
}

// The bottom tab bar (same as the PWA's web/src/app/m/tab-bar.tsx): Home,
// Inspect, Incidents, Stock, Sites one tap from anywhere. Active tab teal;
// Sites carries a red count while locations are off. Inspect only for
// inspection writers (the same rule as the Home tile).
const TABS: { href: "/" | "/inspections" | "/incidents" | "/stock" | "/location-status"; label: string; icon: keyof typeof Ionicons.glyphMap; match: string[] }[] = [
  { href: "/", label: "Home", icon: "home-outline", match: [] },
  { href: "/inspections", label: "Inspect", icon: "search", match: ["/inspections", "/instructions"] },
  { href: "/incidents", label: "Incidents", icon: "warning-outline", match: ["/incidents"] },
  { href: "/stock", label: "Stock", icon: "cube-outline", match: ["/stock"] },
  { href: "/location-status", label: "Sites", icon: "business-outline", match: ["/location-status"] },
];

export function TabBar() {
  const insets = useSafeAreaInsets();
  const path = usePathname();
  const { roles } = useApp();
  const { data: off } = useQuery<{ n: number }>(OFF_COUNT_SQL);
  const sitesOff = off[0]?.n ?? 0;
  const tabs = TABS.filter((t) => t.href !== "/inspections" || isInspectionWriter(roles));
  const go = (href: (typeof TABS)[number]["href"]) => {
    if (href === "/") return router.dismissTo("/");
    // Keep the stack shallow: back to Home, then open the tab.
    if (router.canDismiss()) router.dismissAll();
    router.push(href);
  };
  return (
    <View style={[s.tabBar, { paddingBottom: Math.max(insets.bottom, 6) }]} accessibilityRole="tablist">
      {tabs.map((t) => {
        const active = t.href === "/" ? path === "/" : t.match.some((m) => path.startsWith(m));
        const count = t.href === "/location-status" ? sitesOff : 0;
        const tint = active ? colors.primary : colors.muted;
        return (
          <Pressable
            key={t.href}
            onPress={() => !(active && path === t.href) && go(t.href)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={count ? `${t.label}, ${count} off` : t.label}
            style={({ pressed }) => [s.tab, pressed && { backgroundColor: colors.primarySoft }]}
          >
            <Ionicons name={t.icon} size={24} color={tint} />
            <Text style={[s.tabText, { color: tint }]}>{t.label}</Text>
            {count > 0 && (
              <View style={s.tabDot}>
                <Text style={s.tabDotText}>{count}</Text>
              </View>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

// Old name: every screen that had the lone Home bar now gets the tab bar.
export const HomeBar = TabBar;

// A muted label above a card or list ("Work", "Not operational").
export function Section({ children }: { children: ReactNode }) {
  return <Text style={s.section}>{children}</Text>;
}

// A white card with a 1 px line and 16 px corners.
export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

// A home tile: card with an icon chip, label and a short line of detail;
// optional count (red when something is wrong).
export function Tile({
  label,
  meta,
  icon,
  badge,
  alert,
  onPress,
}: {
  label: string;
  meta?: string;
  icon: keyof typeof Ionicons.glyphMap;
  badge?: number;
  alert?: boolean;
  onPress: () => void;
}) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, ${badge}` : label}
      style={({ pressed }) => [s.card, s.tile, pressed && { backgroundColor: colors.hover, transform: [{ scale: motion.pressScale }] }]}
    >
      <View style={{ flexDirection: "row", alignItems: "flex-start", alignSelf: "stretch" }}>
        <View style={s.chip}>
          <Ionicons name={icon} size={24} color={colors.primarySoftInk} />
        </View>
        {badge ? (
          <View style={[s.count, { backgroundColor: alert ? colors.dangerSolid : colors.primary }]}>
            <Text style={[s.countText, { color: alert ? colors.white : colors.onPrimary }]}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <View>
        <Text style={s.tileLabel}>{label}</Text>
        {meta ? <Text style={s.tileMeta}>{meta}</Text> : null}
      </View>
    </Pressable>
  );
}

// A FlatList drawn as one grouped card: rows share a white card with
// dividers between them, first and last rows take the rounded corners.
export function CardList<T>(props: FlatListProps<T>) {
  const { renderItem, data, contentContainerStyle, ...rest } = props;
  const n = data ? (data as ArrayLike<T>).length : 0;
  return (
    <FlatList
      {...rest}
      data={data}
      contentContainerStyle={[{ paddingTop: 4, paddingBottom: 24 }, contentContainerStyle]}
      renderItem={(info) => (
        <View style={[s.cardRow, info.index === 0 && s.cardRowFirst, info.index === n - 1 && s.cardRowLast]}>
          {renderItem ? renderItem(info) : null}
        </View>
      )}
    />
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
  const bg = { primary: colors.primary, strong: colors.ink, secondary: colors.card, danger: colors.dangerSolid }[k];
  const fg = { primary: colors.onPrimary, strong: colors.page, secondary: colors.ink, danger: colors.white }[k];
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

// The floating New button above the tab bar.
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

// Fixed Cancel / Save bar at the bottom of a form. Form screens have no tab
// bar, so the footer itself clears the Android navigation buttons / iOS home
// indicator (the inset follows the device: 3-button, gesture bar or none).
export function FormFooter({ children }: { children: ReactNode }) {
  const insets = useSafeAreaInsets();
  return <View style={[s.footer, { paddingBottom: 12 + insets.bottom }]}>{children}</View>;
}

// A Modal is its own window on Android and draws edge-to-edge (the app has
// edge-to-edge on), so it gets its own SafeAreaProvider to measure the
// insets of that window rather than borrowing the screen's.
export function SafeModal({ children, ...props }: ComponentProps<typeof Modal>) {
  return (
    <Modal statusBarTranslucent navigationBarTranslucent {...props}>
      <SafeAreaProvider>{children}</SafeAreaProvider>
    </Modal>
  );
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
    <SafeModal visible={open} transparent animationType="fade" onRequestClose={onCancel}>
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
    </SafeModal>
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
  return (
    <SafeModal visible={open} animationType="slide" onRequestClose={onClose}>
      <SheetBody title={title} onClose={onClose} footer={footer} scroll={scroll}>
        {children}
      </SheetBody>
    </SafeModal>
  );
}

// Inside the modal's own SafeAreaProvider, so the insets are the sheet's.
function SheetBody({
  title,
  onClose,
  footer,
  children,
  scroll,
}: {
  title: string;
  onClose: () => void;
  footer?: ReactNode;
  children: ReactNode;
  scroll: boolean;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: colors.page, paddingLeft: insets.left, paddingRight: insets.right }}>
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
      <View style={[s.sheetFoot, { paddingBottom: 12 + insets.bottom }]}>
        {footer ?? <Button title="Close" kind="light" onPress={onClose} style={{ flex: 1 }} />}
      </View>
    </View>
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
    backgroundColor: colors.page,
    flexDirection: "row",
    alignItems: "center",
    paddingHorizontal: 8,
    minHeight: size.header,
    borderBottomWidth: 1,
    borderBottomColor: colors.border,
  },
  headerSide: { width: 56, height: 56, justifyContent: "center" },
  backBtn: { width: size.tapField, height: size.tapField, borderRadius: radius.pill, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", color: colors.ink, ...type.lead, fontWeight: "600" },
  largeHeader: { flexDirection: "row", alignItems: "flex-end", paddingHorizontal: 16, paddingBottom: 4, backgroundColor: colors.page },
  largeTitle: { ...type.display, fontWeight: "700", letterSpacing: -0.5, color: colors.ink },
  largeSubtitle: { marginTop: 2, ...type.fieldMeta, color: colors.muted },
  tabBar: { flexDirection: "row", borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card, paddingTop: 6, paddingHorizontal: 6 },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: size.tapField, paddingVertical: 2, gap: 2, borderRadius: radius.field },
  tabText: { fontSize: 12, fontWeight: "500" },
  tabDot: {
    position: "absolute",
    top: 0,
    left: "50%",
    marginLeft: 6,
    minWidth: 18,
    height: 18,
    borderRadius: 9,
    paddingHorizontal: 4,
    backgroundColor: colors.dangerSolid,
    borderWidth: 2,
    borderColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  tabDotText: { color: colors.white, fontSize: 10, fontWeight: "700" },
  section: { marginHorizontal: 20, marginTop: 20, marginBottom: 8, ...type.fieldMeta, fontWeight: "600", color: colors.muted },
  card: { backgroundColor: colors.card, borderRadius: radius.tile, borderWidth: 1, borderColor: colors.border },
  tile: { width: "48.5%", minHeight: 124, padding: 16, gap: 12, alignItems: "flex-start" },
  chip: { width: size.chip, height: size.chip, borderRadius: radius.card, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  count: { marginLeft: "auto", borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 2 },
  countText: { fontSize: 14, fontWeight: "600" },
  tileLabel: { ...type.field, fontWeight: "600", color: colors.ink },
  tileMeta: { marginTop: 2, fontSize: 14, color: colors.muted },
  cardRow: { marginHorizontal: 16, backgroundColor: colors.card, borderLeftWidth: 1, borderRightWidth: 1, borderColor: colors.border, borderTopWidth: 1, borderTopColor: colors.divider, overflow: "hidden" },
  cardRowFirst: { borderTopColor: colors.border, borderTopLeftRadius: radius.tile, borderTopRightRadius: radius.tile },
  cardRowLast: { borderBottomWidth: 1, borderBottomLeftRadius: radius.tile, borderBottomRightRadius: radius.tile },
  search: {
    marginHorizontal: 16,
    marginTop: 12,
    marginBottom: 8,
    height: 50,
    flexDirection: "row",
    alignItems: "center",
    borderRadius: radius.field,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
  },
  searchInput: { flex: 1, fontSize: 17, color: colors.ink, paddingRight: 12, height: "100%" },
  empty: { alignItems: "center", paddingHorizontal: 24, paddingVertical: 56, gap: 12 },
  emptyIcon: { width: 56, height: 56, borderRadius: 28, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  emptyText: { fontSize: 19, fontWeight: "500", color: colors.muted, textAlign: "center" },
  btn: { height: size.fieldButton, minWidth: 110, borderRadius: radius.field, paddingHorizontal: 24, alignItems: "center", justifyContent: "center", flexDirection: "row" },
  btnText: { ...type.field },
  fab: {
    position: "absolute",
    right: 16,
    bottom: 16,
    height: 52,
    paddingLeft: 20,
    paddingRight: 24,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    ...elevation.dialog,
  },
  fabText: { color: colors.onPrimary, fontSize: 17, fontWeight: "600" },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingHorizontal: 16,
    paddingVertical: 12,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
  },
  error: { marginTop: 6, fontSize: 15, color: colors.danger },
  errorBox: { marginTop: 12, borderRadius: radius.control, borderWidth: 1, borderColor: colors.danger, backgroundColor: colors.dangerBg, paddingHorizontal: 12, paddingVertical: 8, fontSize: 16, color: colors.danger },
  label: { marginBottom: 6, ...type.lead, fontWeight: "600", color: colors.ink },
  input: {
    minHeight: size.fieldInput,
    borderRadius: radius.field,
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
  pill: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, alignSelf: "flex-start" },
  pillDot: { width: 8, height: 8, borderRadius: 4 },
  pillText: { fontSize: 14, fontWeight: "600" },
  grading: { borderRadius: radius.pill, paddingHorizontal: 10, paddingVertical: 3, alignSelf: "flex-start" },
  gradingText: { color: colors.white, fontSize: 14, fontWeight: "600" },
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
  dialogProceed: { height: size.fieldButton, minWidth: 110, borderRadius: radius.field, backgroundColor: colors.primary, paddingHorizontal: 24, alignItems: "center", justifyContent: "center" },
  dialogCancel: { height: size.fieldButton, borderRadius: radius.field, alignItems: "center", borderWidth: 1, borderColor: colors.borderStrong, paddingHorizontal: 24, justifyContent: "center" },
  sheetHead: { backgroundColor: colors.card, minHeight: 56, justifyContent: "center", alignItems: "center", borderBottomWidth: 1, borderBottomColor: colors.border },
  sheetFoot: { flexDirection: "row", gap: 12, borderTopWidth: 1, borderTopColor: colors.border, backgroundColor: colors.card, paddingHorizontal: 16, paddingTop: 12 },
  option: { minHeight: size.tapField, justifyContent: "center", paddingHorizontal: 16, paddingVertical: 16, borderBottomWidth: 1, borderBottomColor: colors.divider, backgroundColor: colors.card },
  optionText: { fontSize: 19, color: colors.ink },
  row: { paddingHorizontal: 16, paddingVertical: 14 },
});
