// Shared building blocks, the native twins of the PWA's web/src/app/m/ui.tsx,
// components.tsx and tab-bar.tsx (restyled to the approved field mockup,
// docs/mockups/pwa-field-ui.html): navy title bar, tab bar, tiles, one list
// row layout, chips, buttons, inputs, dialogs, sheets, empty and loading.
import { Ionicons } from "@expo/vector-icons";
import { useQuery } from "@powersync/react-native";
import { router, usePathname } from "expo-router";
import { Children, type ComponentProps, type ReactNode, useState } from "react";
import {
  FlatList,
  type FlatListProps,
  KeyboardAvoidingView,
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
import { FadeIn, PressScale, Pulse } from "./motion";
import { colors, elevation, fonts, motion, radius, size, STATUS_LABELS, TONES, toneOf, type, type Tone } from "./theme";

type IconName = keyof typeof Ionicons.glyphMap;

// The title bar (PWA Header): chrome navy, 56 px under the status bar.
// `brand` shows the AquaFix wordmark (Home); `back` a 48 px back button
// (true: go back, or a function for forms that confirm first). Tab screens
// have neither. `right` sits at the right edge (Home: the sync state).
export function Header({
  title,
  back,
  brand,
  right,
}: {
  title: string;
  back?: boolean | (() => void);
  brand?: boolean;
  right?: ReactNode;
}) {
  const insets = useSafeAreaInsets();
  const onBack = typeof back === "function" ? back : () => (router.canGoBack() ? router.back() : router.replace("/"));
  return (
    <View style={[s.header, { paddingTop: insets.top }]}>
      <View style={s.headerBar}>
        {brand ? (
          <Text style={s.wordmark} accessibilityRole="header" accessibilityLabel={`AquaFix, ${title}`}>
            AquaFix
          </Text>
        ) : null}
        <View style={s.headerSide}>
          {back && !brand ? (
            <PressScale
              onPress={onBack}
              accessibilityLabel="Back"
              accessibilityRole="button"
              style={s.backBtn}
              pressedStyle={{ backgroundColor: colors.chromeActive }}
            >
              <Ionicons name="chevron-back" size={24} color={colors.chromeInk} />
            </PressScale>
          ) : null}
        </View>
        {brand ? (
          <View style={{ flex: 1 }} />
        ) : (
          <Text style={s.headerTitle} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
        )}
        <View style={s.headerSide} />
        {right ? <View style={s.headerRight}>{right}</View> : null}
      </View>
    </View>
  );
}

// The bottom tab bar (PWA web/src/app/m/tab-bar.tsx): Home, Inspect,
// Incidents, Stock, Sites one tap from anywhere. The active tab sits in a
// soft aqua pill; Sites carries a red count while locations are off. Inspect
// only for inspection writers (the same rule as the Home tile). Form screens
// don't render it, so it is never up while a form footer is.
const TABS: { href: "/" | "/inspections" | "/incidents" | "/stock" | "/location-status"; label: string; icon: IconName; match: string[] }[] = [
  { href: "/", label: "Home", icon: "home-outline", match: [] },
  { href: "/inspections", label: "Inspect", icon: "clipboard-outline", match: ["/inspections", "/instructions"] },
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
    // Clears the Android navigation buttons / iOS home indicator: the inset
    // follows the device (3-button, gesture bar or none).
    <View style={[s.tabBar, { paddingBottom: Math.max(insets.bottom, 8) }]} accessibilityRole="tablist">
      {tabs.map((t) => {
        const active = t.href === "/" ? path === "/" : t.match.some((m) => path.startsWith(m));
        const count = t.href === "/location-status" ? sitesOff : 0;
        const tint = active ? colors.primarySoftInk : colors.muted;
        return (
          <Pressable
            key={t.href}
            onPress={() => !(active && path === t.href) && go(t.href)}
            accessibilityRole="tab"
            accessibilityState={{ selected: active }}
            accessibilityLabel={count ? `${t.label}, ${count} off` : t.label}
            style={s.tab}
          >
            {({ pressed }) => (
              <>
                <View style={[s.tabPip, (active || pressed) && { backgroundColor: colors.primarySoft }]}>
                  <Ionicons name={t.icon} size={24} color={tint} />
                </View>
                <Text style={[s.tabText, { color: tint, fontWeight: active ? "600" : "500" }]}>{t.label}</Text>
                {count > 0 && (
                  <View style={s.tabDot}>
                    <Text style={s.tabDotText}>{count}</Text>
                  </View>
                )}
              </>
            )}
          </Pressable>
        );
      })}
    </View>
  );
}

// Old name: every screen that had the lone Home bar now gets the tab bar.
export const HomeBar = TabBar;

// Section overline ("WORK", "NOT OPERATIONAL").
export function Section({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return (
    <Text style={[s.section, style]} accessibilityRole="header">
      {children}
    </Text>
  );
}
export const Overline = Section;

// A white card on the page background.
export function Card({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  return <View style={[s.card, style]}>{children}</View>;
}

// A Home tile (PWA FieldTile): icon in a 72 px soft disc, 19 px label,
// optional count on the disc (red when something is wrong). The count is
// part of the accessible name ("Instructions, 3 waiting").
export function Tile({
  label,
  icon,
  badge,
  badgeLabel,
  alert,
  onPress,
}: {
  label: string;
  icon: IconName;
  badge?: number;
  badgeLabel?: string;
  alert?: boolean;
  onPress: () => void;
}) {
  return (
    <PressScale
      onPress={onPress}
      accessibilityRole="button"
      accessibilityLabel={badge ? `${label}, ${badge}${badgeLabel ? ` ${badgeLabel}` : ""}` : label}
      style={s.tile}
      pressedStyle={{ backgroundColor: colors.hover }}
    >
      <View style={s.disc}>
        <Ionicons name={icon} size={40} color={colors.primarySoftInk} />
        {badge ? (
          <View style={[s.discBadge, { backgroundColor: alert ? colors.dangerSolid : colors.infoSolid }]}>
            <Text style={s.discBadgeText}>{badge}</Text>
          </View>
        ) : null}
      </View>
      <Text style={s.tileLabel}>{label}</Text>
    </PressScale>
  );
}

// A soft banner under the today card (PWA sites-off banner): tone tint,
// tone icon, ink text; a chevron when it opens something.
export function Banner({
  tone,
  icon,
  title,
  children,
  onPress,
}: {
  tone: Tone;
  icon: IconName;
  title: string;
  children?: ReactNode;
  onPress?: () => void;
}) {
  const t = TONES[tone];
  const body = (
    <>
      <Ionicons name={icon} size={24} color={t.fg} />
      <View style={{ flex: 1 }}>
        <Text style={s.bannerTitle}>{title}</Text>
        {children ? (
          <Text style={s.bannerText} numberOfLines={2}>
            {children}
          </Text>
        ) : null}
      </View>
      {onPress ? <Ionicons name="chevron-forward" size={20} color={colors.muted} /> : null}
    </>
  );
  if (!onPress) return <View style={[s.banner, { backgroundColor: t.bg }]}>{body}</View>;
  return (
    <PressScale onPress={onPress} accessibilityRole="button" style={[s.banner, { backgroundColor: t.bg }]}>
      {body}
    </PressScale>
  );
}

// A FlatList drawn as the PWA FieldList: full width, white, a line above
// and below, dividers between rows. Fades in on first draw.
export function CardList<T>(props: FlatListProps<T>) {
  const { renderItem, data, contentContainerStyle, ...rest } = props;
  const n = data ? (data as ArrayLike<T>).length : 0;
  return (
    <FadeIn style={{ flex: 1 }}>
      <FlatList
        {...rest}
        data={data}
        contentContainerStyle={[{ paddingBottom: 24 }, contentContainerStyle]}
        renderItem={(info) => (
          <View style={[s.listRow, info.index === 0 && s.listRowFirst, info.index === n - 1 && s.listRowLast]}>
            {renderItem ? renderItem(info) : null}
          </View>
        )}
      />
    </FadeIn>
  );
}
export const FieldList = CardList;

// Rows rendered outside a FlatList (Stock "Do" list, detail screens).
export function ListGroup({ children, style }: { children: ReactNode; style?: ViewStyle }) {
  const items = Children.toArray(children);
  return (
    <FadeIn style={[s.group, style]}>
      {items.map((c, i) => (
        <View key={i} style={i > 0 && { borderTopWidth: 1, borderTopColor: colors.divider }}>
          {c}
        </View>
      ))}
    </FadeIn>
  );
}

export function Screen({ children, bg = colors.page }: { children: ReactNode; bg?: string }) {
  return (
    <SafeAreaView edges={["left", "right"]} style={{ flex: 1, backgroundColor: bg }}>
      {children}
    </SafeAreaView>
  );
}

// The scrolling body of a form, between the title bar and the FormFooter.
// The app draws edge-to-edge on Android, so the window no longer shrinks
// when the keyboard opens: without help the keyboard covers the bottom of
// the form, and a growing comment box types out of sight behind it. The
// KeyboardAvoidingView pads the body by however much the keyboard overlaps
// it (Android and iOS), so the ScrollView ends at the top of the keyboard
// and scrolls to keep the cursor of the field being typed in on screen.
export function FormScroll({ children, contentContainerStyle }: { children: ReactNode; contentContainerStyle?: ViewStyle }) {
  return (
    <KeyboardAvoidingView behavior="padding" style={{ flex: 1 }}>
      <ScrollView contentContainerStyle={contentContainerStyle} keyboardShouldPersistTaps="handled">
        {children}
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

export function SearchBox({
  value,
  onChange,
  placeholder,
  style,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder: string;
  style?: ViewStyle;
}) {
  const [focused, setFocused] = useState(false);
  return (
    <View style={[s.search, focused && { borderColor: colors.primary }, style]}>
      <Ionicons name="search" size={20} color={colors.muted} />
      <TextInput
        value={value}
        onChangeText={onChange}
        placeholder={placeholder}
        placeholderTextColor={colors.faint}
        accessibilityLabel={placeholder}
        style={s.searchInput}
        autoCorrect={false}
        clearButtonMode="while-editing"
        returnKeyType="search"
        onFocus={() => setFocused(true)}
        onBlur={() => setFocused(false)}
      />
    </View>
  );
}

// Filter chips / segments (Today · Instructions, All · Only mine).
export function Segments({ items }: { items: { label: string; on: boolean; onPress: () => void }[] }) {
  return (
    <ScrollView horizontal showsHorizontalScrollIndicator={false} style={{ flexGrow: 0 }} contentContainerStyle={s.segments}>
      {items.map((i) => (
        <Pressable
          key={i.label}
          onPress={i.onPress}
          accessibilityRole="button"
          accessibilityState={{ selected: i.on }}
          style={({ pressed }) => [s.segment, i.on ? s.segmentOn : pressed && { backgroundColor: colors.hover }]}
        >
          <Text style={[s.segmentText, i.on && { color: colors.primarySoftInk, fontWeight: "600" }]}>{i.label}</Text>
        </Pressable>
      ))}
    </ScrollView>
  );
}

export function Empty({ icon = "ban", children }: { icon?: IconName; children: ReactNode }) {
  return (
    <FadeIn style={s.empty}>
      <View style={s.emptyIcon}>
        <Ionicons name={icon} size={32} color={colors.primarySoftInk} />
      </View>
      <Text style={s.emptyText}>{children}</Text>
    </FadeIn>
  );
}

// Placeholder rows while a screen loads (PWA SkeletonList).
export function Loading({ rows = 6 }: { rows?: number }) {
  return (
    <Pulse style={[s.group, { marginTop: 16 }]}>
      <View accessible accessibilityLabel="Loading" accessibilityState={{ busy: true }}>
        {Array.from({ length: rows }).map((_, i) => (
          <View key={i} style={[{ paddingHorizontal: 16, paddingVertical: 16 }, i > 0 && { borderTopWidth: 1, borderTopColor: colors.divider }]}>
            <View style={{ flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
              <View style={{ height: 20, width: "50%", borderRadius: 4, backgroundColor: colors.sunken }} />
              <View style={{ height: 24, width: 80, borderRadius: 12, backgroundColor: colors.sunken }} />
            </View>
            <View style={{ marginTop: 12, height: 16, width: "66%", borderRadius: 4, backgroundColor: colors.subtle }} />
          </View>
        ))}
      </View>
    </Pulse>
  );
}

// primary: the one main action (Save). strong: a firm action that is not the
// save (Add note), chrome navy. secondary: Cancel / Close. danger: delete.
// "green", "dark" and "light" are the old names for the first three.
type BtnKind = "primary" | "strong" | "secondary" | "danger" | "green" | "dark" | "light";
const BTN = {
  primary: { bg: colors.primary, fg: colors.onPrimary, pressed: colors.primaryHover },
  strong: { bg: colors.chrome, fg: colors.chromeInk, pressed: colors.chromeActive },
  secondary: { bg: colors.card, fg: colors.ink, pressed: colors.hover },
  danger: { bg: colors.dangerSolid, fg: colors.white, pressed: colors.dangerSolid },
};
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
  icon?: IconName;
}) {
  const k = kind === "green" ? "primary" : kind === "dark" ? "strong" : kind === "light" ? "secondary" : kind;
  const c = BTN[k];
  return (
    <PressScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityState={{ disabled: !!disabled }}
      style={[
        s.btn,
        { backgroundColor: c.bg, opacity: disabled ? 0.6 : 1 },
        k === "primary" && { minWidth: 110 },
        k === "secondary" && { borderWidth: 1, borderColor: colors.borderStrong },
        style,
      ]}
      pressedStyle={{ backgroundColor: c.pressed }}
    >
      {icon && <Ionicons name={icon} size={20} color={c.fg} />}
      <Text style={[s.btnText, { color: c.fg }]}>{title}</Text>
    </PressScale>
  );
}

// The floating New button on list screens, above the tab bar.
export function NewButton({ onPress, disabled, label = "New" }: { onPress: () => void; disabled?: boolean; label?: string }) {
  return (
    <PressScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={label}
      style={[s.fab, { opacity: disabled ? 0.5 : 1 }]}
      pressedStyle={{ backgroundColor: colors.primaryHover }}
    >
      <Ionicons name="add" size={22} color={colors.onPrimary} />
      <Text style={s.fabText}>{label}</Text>
    </PressScale>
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
  return (
    <View style={s.errorBox} accessibilityRole="alert">
      <Ionicons name="alert-circle-outline" size={20} color={colors.danger} />
      <Text style={s.errorBoxText}>{children}</Text>
    </View>
  );
}

export function Label({ children, style }: { children: ReactNode; style?: object }) {
  return <Text style={[s.label, style]}>{children}</Text>;
}

export function Input(props: TextInputProps & { invalid?: boolean }) {
  const { style, invalid, editable, onFocus, onBlur, ...rest } = props;
  const [focused, setFocused] = useState(false);
  return (
    <TextInput
      placeholderTextColor={colors.faint}
      editable={editable}
      {...rest}
      onFocus={(e) => {
        setFocused(true);
        onFocus?.(e);
      }}
      onBlur={(e) => {
        setFocused(false);
        onBlur?.(e);
      }}
      style={[
        s.input,
        props.multiline && s.textarea,
        focused && { borderColor: colors.primary },
        editable === false && s.inputDisabled,
        invalid && { borderColor: colors.danger },
        style,
      ]}
    />
  );
}

// A read-only value drawn like a disabled input (inspection date, asset).
export function ReadOnly({ children }: { children: ReactNode }) {
  return (
    <View style={[s.input, s.inputDisabled, { justifyContent: "center" }]}>
      <Text style={{ ...type.field, color: colors.ink }} numberOfLines={2}>
        {children}
      </Text>
    </View>
  );
}

// StatusChip: soft fill, tone text, a dot, and always the label.
export function Chip({ tone, children }: { tone: Tone; children: ReactNode }) {
  const t = TONES[tone];
  return (
    <View style={[s.pill, { backgroundColor: t.bg }]}>
      <View style={[s.pillDot, { backgroundColor: t.fg }]} />
      <Text style={[s.pillText, { color: t.fg }]} numberOfLines={1}>
        {children}
      </Text>
    </View>
  );
}

export function StatusPill({ status, label }: { status: string; label?: string }) {
  return <Chip tone={toneOf(status)}>{label ?? STATUS_LABELS[status] ?? status}</Chip>;
}

// A grading keeps the colour stored on it (grading.hex_colour).
export function GradingPill({ name, hex, small }: { name: string; hex: string | null; small?: boolean }) {
  return (
    <View style={[s.grading, { backgroundColor: hex ?? colors.neutralSolid }, small && { paddingHorizontal: 8, paddingVertical: 2 }]}>
      <Text style={[s.gradingText, small && { fontSize: 13, lineHeight: 18 }]}>{name}</Text>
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

// A small count bubble at the end of a row (Collect · 2).
export function Count({ n }: { n: number }) {
  if (!n) return null;
  return (
    <View style={s.count}>
      <Text style={s.countText}>{n}</Text>
    </View>
  );
}

// Record IDs (INC-414, PO-00012) in a monospace face.
// `large` when the ID is a row's title (stock documents, purchase orders).
export function RecordId({ children, large }: { children: ReactNode; large?: boolean }) {
  return <Text style={[s.recordId, large && { fontSize: 17, lineHeight: 26 }]}>{children}</Text>;
}

// Small soft disc for an icon at the start of a row (Stock "Do" list).
export function SmallDisc({ icon, tone }: { icon: IconName; tone?: Tone }) {
  const t = tone ? TONES[tone] : null;
  return (
    <View style={[s.smallDisc, t && { backgroundColor: t.bg }]}>
      <Ionicons name={icon} size={24} color={t ? t.fg : colors.primarySoftInk} />
    </View>
  );
}

// The Photos field on forms (PWA incident form): camera disc, label and a
// count chip (warning "Required" while a required photo is missing).
export function PhotosButton({
  label = "Photos",
  count,
  required,
  onPress,
  disabled,
}: {
  label?: string;
  count: number;
  required?: boolean;
  onPress: () => void;
  disabled?: boolean;
}) {
  return (
    <PressScale
      onPress={onPress}
      disabled={disabled}
      accessibilityRole="button"
      accessibilityLabel={`${label}, ${count}${required && count === 0 ? ", required" : ""}`}
      style={[s.photosBtn, disabled && { opacity: 0.6 }]}
      pressedStyle={{ backgroundColor: colors.hover }}
    >
      <SmallDisc icon="camera-outline" />
      <Text style={{ flex: 1, ...type.field, fontWeight: "600", color: colors.ink }}>{label}</Text>
      {required && count === 0 ? <Chip tone="warning">Required</Chip> : <Chip tone={count > 0 ? "success" : "neutral"}>{count}</Chip>}
    </PressScale>
  );
}

// PWA FieldListRow: title and status on line one, LOCATION and time on line
// two, then whatever the list adds (RowLine, RowNote). Use inside CardList
// or ListGroup.
export function ListRow({
  title,
  trailing,
  location,
  time,
  chevron,
  leading,
  onPress,
  children,
  dim,
}: {
  title: ReactNode;
  // Status chip (or a time) beside the title.
  trailing?: ReactNode;
  location?: string | null;
  time?: string | null;
  chevron?: boolean;
  leading?: ReactNode;
  onPress?: () => void;
  children?: ReactNode;
  dim?: boolean;
}) {
  return (
    <Row onPress={onPress} style={{ flexDirection: "row", alignItems: "center", gap: 14, opacity: dim ? 0.7 : 1 }}>
      {leading}
      <View style={{ flex: 1 }}>
        <View style={{ flexDirection: "row", alignItems: "flex-start", justifyContent: "space-between", gap: 12 }}>
          <Text style={s.rowTitle}>{title}</Text>
          {trailing}
        </View>
        {(location || time) && (
          <View style={{ marginTop: 4, flexDirection: "row", justifyContent: "space-between", gap: 12 }}>
            <Text style={s.rowLocation} numberOfLines={1}>
              {location ?? ""}
            </Text>
            {time ? <Text style={s.rowTime}>{time}</Text> : null}
          </View>
        )}
        {children}
      </View>
      {chevron && <Ionicons name="chevron-forward" size={20} color={colors.faint} />}
    </Row>
  );
}

// The second and later lines of a ListRow.
export function RowLine({ children, muted, color }: { children: ReactNode; muted?: boolean; color?: string }) {
  return (
    <Text style={[s.rowLine, muted && { color: colors.muted }, color ? { color } : null]} numberOfLines={1}>
      {children}
    </Text>
  );
}
// A muted time or figure in a ListRow's `trailing` slot.
export function RowTime({ children }: { children: ReactNode }) {
  return <Text style={[s.rowTime, { marginTop: 3 }]}>{children}</Text>;
}
export function RowNote({ children }: { children: ReactNode }) {
  return (
    <Text style={s.rowNote} numberOfLines={2}>
      {children}
    </Text>
  );
}

// Label / value pairs on read-only detail screens (PWA DetailList).
// `card` draws it as a rounded card (inside a padded form) instead of full width.
export function DetailList({ rows, card }: { rows: [string, ReactNode][]; card?: boolean }) {
  return (
    <FadeIn style={card ? s.card : s.group}>
      {rows.map(([k, v], i) => (
        <View key={k} style={[s.detailRow, i > 0 && { borderTopWidth: 1, borderTopColor: colors.divider }]}>
          <Text style={s.detailKey}>{k}</Text>
          {typeof v === "string" || typeof v === "number" ? <Text style={s.detailValue}>{v}</Text> : <View style={{ flexShrink: 1, alignItems: "flex-end" }}>{v}</View>}
        </View>
      ))}
    </FadeIn>
  );
}

// "Are you sure?" with Cancel / Proceed — the PWA's ConfirmDialog, a card
// that rises from the bottom of the screen.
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
      <DialogBody title={title} message={message} proceedLabel={proceedLabel} onProceed={onProceed} onCancel={onCancel} />
    </SafeModal>
  );
}

function DialogBody({
  title,
  message,
  proceedLabel,
  onProceed,
  onCancel,
}: {
  title: string;
  message: string;
  proceedLabel: string;
  onProceed: () => void;
  onCancel: () => void;
}) {
  const insets = useSafeAreaInsets();
  return (
    <View style={[s.dialogBackdrop, { paddingBottom: Math.max(16, insets.bottom + 8) }]}>
      <FadeIn rise={12} duration={motion.base} style={s.dialog}>
        <View accessibilityViewIsModal>
          <View style={s.dialogHead}>
            <Text style={s.dialogTitle} accessibilityRole="header">
              {title}
            </Text>
            <Pressable
              onPress={onCancel}
              accessibilityLabel="Close"
              accessibilityRole="button"
              style={({ pressed }) => [s.dialogClose, pressed && { backgroundColor: colors.hover }]}
            >
              <Ionicons name="close" size={22} color={colors.muted} />
            </Pressable>
          </View>
          <Text style={s.dialogMessage}>{message}</Text>
          <View style={{ flexDirection: "row", gap: 12, paddingHorizontal: 20, paddingBottom: 20 }}>
            <Button title="Cancel" kind="secondary" onPress={onCancel} style={{ flex: 1 }} />
            <Button title={proceedLabel} onPress={onProceed} style={{ flex: 1, minWidth: 0 }} />
          </View>
        </View>
      </FadeIn>
    </View>
  );
}

// A full-screen sheet over the page (photos, pick lists, popups): navy
// title bar with a close button, a footer that clears the system bars.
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
      <View style={[s.header, { paddingTop: insets.top }]}>
        <View style={s.headerBar}>
          <View style={s.headerSide}>
            <PressScale
              onPress={onClose}
              accessibilityLabel="Close"
              accessibilityRole="button"
              style={s.backBtn}
              pressedStyle={{ backgroundColor: colors.chromeActive }}
            >
              <Ionicons name="close" size={22} color={colors.chromeInk} />
            </PressScale>
          </View>
          <Text style={s.headerTitle} numberOfLines={1} accessibilityRole="header">
            {title}
          </Text>
          <View style={s.headerSide} />
        </View>
      </View>
      {scroll ? (
        <FormScroll>
          <FadeIn>{children}</FadeIn>
        </FormScroll>
      ) : (
        <FadeIn style={{ flex: 1 }}>{children}</FadeIn>
      )}
      <View style={[s.sheetFoot, { paddingBottom: 12 + insets.bottom }]}>
        {footer ?? <Button title="Close" kind="secondary" onPress={onClose} style={{ flex: 1 }} />}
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
        accessibilityRole="button"
        accessibilityLabel={`${title}: ${chosen?.label ?? placeholder}`}
        style={({ pressed }) => [
          s.input,
          s.select,
          pressed && { borderColor: colors.primary },
          disabled && s.inputDisabled,
          invalid && { borderColor: colors.danger },
        ]}
      >
        <Text style={{ flex: 1, ...type.field, color: chosen ? colors.ink : colors.faint }} numberOfLines={1}>
          {chosen?.label ?? placeholder}
        </Text>
        <Ionicons name="chevron-down" size={20} color={colors.muted} />
      </Pressable>
      <Sheet open={open} title={title} onClose={() => setOpen(false)}>
        {options.length > 8 && <SearchBox value={query} onChange={setQuery} placeholder="Search" style={{ marginBottom: 12 }} />}
        <View style={[s.group, options.length > 8 ? null : { marginTop: 16 }]}>
          <Pressable
            onPress={() => {
              onChange("");
              setOpen(false);
            }}
            style={({ pressed }) => [s.option, pressed && { backgroundColor: colors.hover }]}
          >
            <Text style={[s.optionText, { color: colors.faint }]}>{placeholder}</Text>
          </Pressable>
          {rows.map((o) => {
            const on = o.value === value;
            return (
              <Pressable
                key={o.value}
                onPress={() => {
                  onChange(o.value);
                  setOpen(false);
                  setQuery("");
                }}
                accessibilityState={{ selected: on }}
                style={({ pressed }) => [s.option, s.optionDivided, pressed && { backgroundColor: colors.hover }]}
              >
                <Text style={[s.optionText, on && { fontWeight: "600", color: colors.primary }]}>{o.label}</Text>
                {on && <Ionicons name="checkmark" size={22} color={colors.primary} />}
              </Pressable>
            );
          })}
        </View>
      </Sheet>
    </>
  );
}

export function Row({ children, onPress, style }: { children: ReactNode; onPress?: () => void; style?: ViewStyle }) {
  if (!onPress) return <View style={[s.row, style]}>{children}</View>;
  return (
    <Pressable onPress={onPress} accessibilityRole="button" style={({ pressed }) => [s.row, pressed && { backgroundColor: colors.hover }, style]}>
      {children}
    </Pressable>
  );
}

export const s = StyleSheet.create({
  header: { backgroundColor: colors.chrome, ...elevation.popover, zIndex: 2 },
  headerBar: { height: size.header, flexDirection: "row", alignItems: "center", paddingHorizontal: 4 },
  headerSide: { width: size.tapField, height: size.tapField, justifyContent: "center" },
  headerRight: { position: "absolute", right: 14, top: 0, bottom: 0, justifyContent: "center" },
  backBtn: { width: size.tapField, height: size.tapField, borderRadius: radius.card, alignItems: "center", justifyContent: "center" },
  headerTitle: { flex: 1, textAlign: "center", color: colors.chromeInk, ...type.fieldTitle, fontWeight: "600" },
  wordmark: { position: "absolute", left: 16, color: colors.chromeInk, fontSize: 21, fontStyle: "italic", fontWeight: "600", letterSpacing: -0.2 },
  tabBar: {
    flexDirection: "row",
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
    paddingTop: 6,
    paddingHorizontal: 4,
    ...elevation.popover,
  },
  tab: { flex: 1, alignItems: "center", justifyContent: "center", minHeight: 56, gap: 2 },
  tabPip: { width: 56, height: 30, borderRadius: 15, alignItems: "center", justifyContent: "center" },
  tabText: { fontSize: 12, lineHeight: 16 },
  tabDot: {
    position: "absolute",
    top: 2,
    left: "50%",
    marginLeft: 8,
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
  tabDotText: { color: colors.white, fontSize: 11, lineHeight: 13, fontWeight: "700" },
  section: {
    marginTop: 20,
    marginBottom: 8,
    paddingHorizontal: 16,
    ...type.overline,
    fontWeight: "600",
    letterSpacing: 0.66,
    textTransform: "uppercase",
    color: colors.muted,
  },
  card: { backgroundColor: colors.card, borderRadius: radius.card, borderWidth: 1, borderColor: colors.border, ...elevation.raised },
  tile: {
    width: "48.5%",
    minHeight: 148,
    paddingHorizontal: 8,
    paddingVertical: 20,
    gap: 12,
    alignItems: "center",
    justifyContent: "center",
    backgroundColor: colors.card,
    borderRadius: radius.sheet,
    borderWidth: 1,
    borderColor: colors.border,
    ...elevation.raised,
  },
  disc: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  discBadge: {
    position: "absolute",
    top: -4,
    right: -12,
    minWidth: 26,
    height: 26,
    borderRadius: 13,
    paddingHorizontal: 6,
    borderWidth: 2,
    borderColor: colors.card,
    alignItems: "center",
    justifyContent: "center",
  },
  discBadgeText: { color: colors.white, fontSize: 15, lineHeight: 18, fontWeight: "600" },
  tileLabel: { ...type.fieldTitle, fontWeight: "600", color: colors.ink, textAlign: "center" },
  banner: {
    marginTop: 12,
    minHeight: size.tapField,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    borderRadius: radius.card,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  bannerTitle: { ...type.field, fontWeight: "600", color: colors.ink },
  bannerText: { ...type.fieldMeta, color: colors.ink },
  listRow: { backgroundColor: colors.card, borderTopWidth: 1, borderTopColor: colors.divider },
  listRowFirst: { borderTopColor: colors.border },
  listRowLast: { borderBottomWidth: 1, borderBottomColor: colors.border },
  group: { backgroundColor: colors.card, borderTopWidth: 1, borderBottomWidth: 1, borderColor: colors.border },
  search: {
    marginHorizontal: 16,
    marginTop: 12,
    height: size.fieldInput,
    flexDirection: "row",
    alignItems: "center",
    gap: 10,
    paddingHorizontal: 14,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
  },
  searchInput: { flex: 1, ...type.field, lineHeight: undefined, color: colors.ink, height: "100%" },
  segments: { gap: 8, paddingHorizontal: 16, paddingTop: 12 },
  segment: {
    height: 40,
    paddingHorizontal: 14,
    borderRadius: radius.pill,
    borderWidth: 1,
    borderColor: colors.border,
    backgroundColor: colors.card,
    justifyContent: "center",
  },
  segmentOn: { borderColor: "transparent", backgroundColor: colors.primarySoft },
  segmentText: { fontSize: 15, fontWeight: "500", color: colors.ink },
  empty: { alignItems: "center", paddingHorizontal: 24, paddingVertical: 56, gap: 12 },
  emptyIcon: { width: 72, height: 72, borderRadius: 36, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  emptyText: { ...type.field, fontWeight: "500", color: colors.muted, textAlign: "center" },
  btn: {
    height: size.fieldButton,
    borderRadius: radius.card,
    paddingHorizontal: 20,
    alignItems: "center",
    justifyContent: "center",
    flexDirection: "row",
    gap: 8,
  },
  btnText: { ...type.field, fontWeight: "600" },
  fab: {
    position: "absolute",
    right: 16,
    bottom: 16,
    height: 56,
    paddingLeft: 18,
    paddingRight: 22,
    borderRadius: radius.pill,
    backgroundColor: colors.primary,
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    ...elevation.dialog,
  },
  fabText: { color: colors.onPrimary, ...type.field, fontWeight: "600" },
  footer: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingTop: 12,
    backgroundColor: colors.card,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    ...elevation.popover,
  },
  error: { marginTop: 6, ...type.fieldMeta, color: colors.danger },
  errorBox: {
    marginTop: 12,
    flexDirection: "row",
    alignItems: "flex-start",
    gap: 10,
    borderRadius: radius.card,
    backgroundColor: colors.dangerBg,
    paddingHorizontal: 14,
    paddingVertical: 12,
  },
  errorBoxText: { flex: 1, ...type.fieldMeta, color: colors.danger },
  label: { marginBottom: 6, ...type.lead, fontWeight: "600", color: colors.ink },
  input: {
    minHeight: size.fieldInput,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
    paddingHorizontal: 14,
    fontSize: type.field.fontSize,
    color: colors.ink,
  },
  inputDisabled: { backgroundColor: colors.sunken, borderColor: colors.border, color: colors.muted },
  textarea: { minHeight: 96, paddingTop: 12, paddingBottom: 12, textAlignVertical: "top" },
  select: { flexDirection: "row", alignItems: "center", gap: 8 },
  pill: { flexDirection: "row", alignItems: "center", gap: 6, borderRadius: radius.pill, paddingHorizontal: 12, paddingVertical: 4, alignSelf: "flex-start", flexShrink: 0 },
  pillDot: { width: 7, height: 7, borderRadius: 4 },
  pillText: { ...type.fieldMeta, fontWeight: "600" },
  grading: { borderRadius: radius.sm, paddingHorizontal: 10, paddingVertical: 2, alignSelf: "flex-start" },
  gradingText: { color: colors.white, fontSize: 15, lineHeight: 22, fontWeight: "600" },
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
  count: { minWidth: 26, height: 26, borderRadius: 13, paddingHorizontal: 7, backgroundColor: colors.infoSolid, alignItems: "center", justifyContent: "center" },
  countText: { color: colors.white, fontSize: 15, fontWeight: "600" },
  recordId: { fontFamily: fonts.mono, ...type.caption, fontWeight: "600", color: colors.primary },
  smallDisc: { width: size.chip, height: size.chip, borderRadius: size.chip / 2, backgroundColor: colors.primarySoft, alignItems: "center", justifyContent: "center" },
  photosBtn: {
    marginTop: 16,
    minHeight: 60,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 12,
    paddingVertical: 8,
    borderRadius: radius.card,
    borderWidth: 1,
    borderColor: colors.borderStrong,
    backgroundColor: colors.card,
  },
  rowTitle: { flex: 1, ...type.fieldTitle, fontWeight: "600", color: colors.ink },
  rowLocation: { flex: 1, ...type.fieldMeta, fontWeight: "600", letterSpacing: 0.45, textTransform: "uppercase", color: colors.muted },
  rowTime: { ...type.fieldMeta, color: colors.muted },
  rowLine: { marginTop: 6, ...type.field, color: colors.ink },
  rowNote: { marginTop: 4, ...type.field, color: colors.muted },
  detailRow: { flexDirection: "row", justifyContent: "space-between", gap: 16, paddingHorizontal: 16, paddingVertical: 12 },
  detailKey: { flexShrink: 0, fontSize: 15, lineHeight: 24, color: colors.muted },
  detailValue: { flexShrink: 1, textAlign: "right", ...type.field, color: colors.ink },
  dialogBackdrop: { flex: 1, backgroundColor: colors.overlay, paddingHorizontal: 16, justifyContent: "flex-end", alignItems: "center" },
  dialog: { width: "100%", maxWidth: 440, borderRadius: radius.sheet, backgroundColor: colors.card, ...elevation.dialog },
  dialogHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center", paddingLeft: 20, paddingRight: 12, paddingTop: 12 },
  dialogClose: { width: size.tapField, height: size.tapField, borderRadius: radius.card, alignItems: "center", justifyContent: "center" },
  dialogTitle: { flex: 1, ...type.fieldTitle, fontWeight: "600", color: colors.ink },
  dialogMessage: { paddingHorizontal: 20, paddingTop: 4, paddingBottom: 20, ...type.field, color: colors.muted },
  sheetFoot: {
    flexDirection: "row",
    gap: 12,
    borderTopWidth: 1,
    borderTopColor: colors.border,
    backgroundColor: colors.card,
    paddingHorizontal: 16,
    paddingTop: 12,
    ...elevation.popover,
  },
  option: {
    minHeight: 56,
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
    paddingHorizontal: 16,
    paddingVertical: 14,
    backgroundColor: colors.card,
  },
  optionDivided: { borderTopWidth: 1, borderTopColor: colors.divider },
  optionText: { flex: 1, ...type.field, color: colors.ink },
  row: { paddingHorizontal: 16, paddingVertical: 14 },
});
