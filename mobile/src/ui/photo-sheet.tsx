// The photo picker sheet: take or pick photos, see thumbnails, remove them,
// and open the full image (online, or the local file before upload).
import { Ionicons } from "@expo/vector-icons";
import { Image } from "expo-image";
import { useEffect, useState } from "react";
import { ActivityIndicator, Alert, Pressable, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { capturePhoto, type FormPhoto, PhotoPermissionError } from "../photos/photos";
import { fullImageUrl } from "../sync/photo-sync";
import { Button, SafeModal, Sheet } from "./components";
import { colors, radius } from "./theme";

export function Thumb({ photo, size = 96, onPress }: { photo: FormPhoto | { thumbUri: string | null }; size?: number; onPress?: () => void }) {
  return (
    <Pressable
      onPress={onPress}
      accessibilityRole="imagebutton"
      accessibilityLabel="Photo"
      style={{ width: size, height: size, borderRadius: radius.card, overflow: "hidden", backgroundColor: colors.sunken }}
    >
      {photo.thumbUri ? (
        <Image source={{ uri: photo.thumbUri }} style={{ width: size, height: size }} contentFit="cover" />
      ) : (
        <View style={{ flex: 1, alignItems: "center", justifyContent: "center" }}>
          <Ionicons name="image-outline" size={28} color={colors.muted} />
        </View>
      )}
    </Pressable>
  );
}

// Full-size view, fetched only when opened.
export function FullImage({ bucket, path, onClose }: { bucket: string; path: string | null; onClose: () => void }) {
  // The result for the path it was fetched for; another path shows loading.
  const [result, setResult] = useState<{ path: string; url: string | null } | null>(null);
  const url = result && result.path === path ? result.url : null;
  const failed = !!result && result.path === path && !result.url;
  useEffect(() => {
    if (!path) return;
    let live = true;
    fullImageUrl(bucket, path)
      .then((u) => live && setResult({ path, url: u }))
      .catch(() => live && setResult({ path, url: null }));
    return () => {
      live = false;
    };
  }, [bucket, path]);
  return (
    <SafeModal visible={!!path} animationType="fade" onRequestClose={onClose}>
      <FullImageBody url={url} failed={failed} onClose={onClose} />
    </SafeModal>
  );
}

function FullImageBody({ url, failed, onClose }: { url: string | null; failed: boolean; onClose: () => void }) {
  const insets = useSafeAreaInsets();
  return (
    <View style={{ flex: 1, backgroundColor: "#000", justifyContent: "center", paddingTop: insets.top, paddingBottom: insets.bottom }}>
      {url ? (
        <Image source={{ uri: url }} style={{ flex: 1 }} contentFit="contain" />
      ) : failed ? (
        <Text style={{ color: "#fff", textAlign: "center", fontSize: 17, padding: 24 }}>The full image can be opened when you are online.</Text>
      ) : (
        <ActivityIndicator color="#fff" />
      )}
      <Pressable onPress={onClose} style={{ position: "absolute", top: insets.top + 16, right: insets.right + 20 }} accessibilityLabel="Close">
        <Ionicons name="close" size={32} color="#fff" />
      </Pressable>
    </View>
  );
}

export function PhotoSheet({
  open,
  title,
  photos,
  onChange,
  onClose,
  userId,
  bucket,
  required,
}: {
  open: boolean;
  title: string;
  photos: FormPhoto[];
  onChange: (fn: (prev: FormPhoto[]) => FormPhoto[]) => void;
  onClose: () => void;
  userId: string;
  bucket: string;
  required?: number;
}) {
  const [busy, setBusy] = useState(false);
  const [viewing, setViewing] = useState<string | null>(null);

  async function add(source: "camera" | "library") {
    setBusy(true);
    try {
      const p = await capturePhoto(source, userId);
      if (p) onChange((prev) => [...prev, p]);
    } catch (e) {
      Alert.alert("Photo", e instanceof PhotoPermissionError ? e.message : "Couldn't use that photo. Try again.");
    } finally {
      setBusy(false);
    }
  }

  function remove(p: FormPhoto) {
    Alert.alert("Remove photo", "Remove this photo from the form?", [
      { text: "Cancel", style: "cancel" },
      { text: "Remove", style: "destructive", onPress: () => onChange((prev) => prev.filter((x) => x.key !== p.key)) },
    ]);
  }

  return (
    <Sheet open={open} title={title} onClose={onClose} footer={<Button title="Save & Close" onPress={onClose} style={{ flex: 1 }} />}>
      <View style={{ padding: 16, gap: 16 }}>
        <View style={{ flexDirection: "row", gap: 12 }}>
          <Button title="Camera" icon="camera-outline" kind="strong" onPress={() => add("camera")} disabled={busy} style={{ flex: 1 }} />
          <Button title="Gallery" icon="images-outline" kind="secondary" onPress={() => add("library")} disabled={busy} style={{ flex: 1 }} />
        </View>
        {busy && <ActivityIndicator color={colors.primary} />}
        {required !== undefined && required > 0 && (
          <Text style={{ fontSize: 15, lineHeight: 20, fontWeight: "600", color: photos.length < required ? colors.warning : colors.muted }}>
            {photos.length} / {required} required
          </Text>
        )}
        <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
          {photos.map((p) => (
            <View key={p.key}>
              <Thumb photo={p} onPress={() => setViewing(p.storage_path || null)} />
              <Pressable
                onPress={() => remove(p)}
                accessibilityLabel="Remove photo"
                style={{ position: "absolute", top: 4, right: 4, backgroundColor: colors.overlay, borderRadius: 14, padding: 4 }}
              >
                <Ionicons name="close" size={18} color="#fff" />
              </Pressable>
            </View>
          ))}
        </View>
        {photos.length === 0 && <Text style={{ fontSize: 15, lineHeight: 20, color: colors.muted }}>No photos taken</Text>}
      </View>
      <FullImage bucket={bucket} path={viewing} onClose={() => setViewing(null)} />
    </Sheet>
  );
}
