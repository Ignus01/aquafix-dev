"use server";

import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";

export async function signIn(
  _prevState: { error: string | null },
  formData: FormData,
): Promise<{ error: string | null }> {
  const login = String(formData.get("login") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const next = String(formData.get("next") ?? "/admin");

  if (!login || !password) {
    return { error: "Username or email and password are required." };
  }

  const supabase = await createClient();
  // Username or email -> the account's email (public.login_email).
  const { data: email } = await supabase.rpc("login_email", { p_login: login });
  if (!email) {
    return { error: "Invalid username/email or password." };
  }

  const { error } = await supabase.auth.signInWithPassword({
    email,
    password,
  });

  if (error) {
    return { error: "Invalid username/email or password." };
  }

  redirect(next.startsWith("/") ? next : "/admin");
}

export async function signOut() {
  const supabase = await createClient();
  await supabase.auth.signOut();
  redirect("/login");
}
