// Sign-in with the same Supabase accounts as the web app. The first sign-in
// needs a connection; after that the app opens and captures offline. Each
// phone belongs to one inspector: signing in again (when the session can't be
// refreshed) must be the same account.
import { useState } from "react";
import { KeyboardAvoidingView, Platform, ScrollView, Text, View } from "react-native";
import { useSafeAreaInsets } from "react-native-safe-area-context";
import { clearNeedsSignInFlag, type PhoneUser, setPhoneUser, supabase } from "../lib/supabase";
import { APP_VERSION } from "../config";
import { Button, ErrorBox, Header, Input, Label } from "../ui/components";
import { colors } from "../ui/theme";

export function SignIn({
  existing,
  onSignedIn,
  onCancel,
}: {
  existing: PhoneUser | null;
  onSignedIn: (user: PhoneUser) => void;
  onCancel?: () => void;
}) {
  const [login, setLogin] = useState(existing?.email ?? "");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [busy, setBusy] = useState(false);
  const insets = useSafeAreaInsets();

  async function submit() {
    setError(null);
    if (!login.trim() || !password) {
      setError("Enter your username or email and password.");
      return;
    }
    setBusy(true);
    try {
      // Username or email -> the account's email (public.login_email).
      const { data: email, error: lookupError } = await supabase.rpc("login_email", { p_login: login.trim() });
      if (lookupError) {
        setError(/fetch|network/i.test(lookupError.message) ? "No connection. The first sign-in needs signal." : lookupError.message);
        return;
      }
      if (!email) {
        setError("Invalid username/email or password.");
        return;
      }
      const { data, error: authError } = await supabase.auth.signInWithPassword({ email: email as string, password });
      if (authError || !data.user) {
        setError(
          authError && /fetch|network/i.test(authError.message)
            ? "No connection. The first sign-in needs signal."
            : authError?.message === "Invalid login credentials"
              ? "Invalid username/email or password."
              : (authError?.message ?? "Sign-in failed."),
        );
        return;
      }
      if (existing && existing.id !== data.user.id) {
        await supabase.auth.signOut({ scope: "local" });
        setError(`This phone holds ${existing.email}'s work. Sign in as ${existing.email}, or sign out first.`);
        return;
      }
      const user = { id: data.user.id, email: data.user.email ?? (email as string) };
      await setPhoneUser(user);
      clearNeedsSignInFlag();
      onSignedIn(user);
    } finally {
      setBusy(false);
    }
  }

  return (
    <View style={{ flex: 1, backgroundColor: colors.page }}>
      <Header title={existing ? "Sign in again" : "Sign in"} brand={!onCancel} back={onCancel} />
      <KeyboardAvoidingView behavior={Platform.OS === "ios" ? "padding" : undefined} style={{ flex: 1 }}>
        <ScrollView contentContainerStyle={{ padding: 16, paddingBottom: 16 + insets.bottom, gap: 16 }} keyboardShouldPersistTaps="handled">
          <Text style={{ fontSize: 28, lineHeight: 34, fontWeight: "700", color: colors.ink, textAlign: "center", marginTop: 16 }}>AquaFix Capture</Text>
          {existing && (
            <Text style={{ fontSize: 17, lineHeight: 24, color: colors.muted, textAlign: "center" }}>
              Your session has expired. Sign in again to upload your saved work. Nothing on the phone is lost.
            </Text>
          )}
          <ErrorBox>{error}</ErrorBox>
          <View>
            <Label>Username or email</Label>
            <Input
              value={login}
              onChangeText={setLogin}
              autoCapitalize="none"
              autoCorrect={false}
              autoComplete="username"
              editable={!existing}
            />
          </View>
          <View>
            <Label>Password</Label>
            <Input value={password} onChangeText={setPassword} secureTextEntry autoComplete="password" onSubmitEditing={submit} />
          </View>
          <Button title={busy ? "Signing in…" : "Sign in"} onPress={submit} disabled={busy} />
          <Text style={{ textAlign: "center", color: colors.faint, fontSize: 13, lineHeight: 18, marginTop: 24 }}>Version {APP_VERSION}</Text>
        </ScrollView>
      </KeyboardAvoidingView>
    </View>
  );
}
