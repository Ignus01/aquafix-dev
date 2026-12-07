"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser, requireRole, type MasterdataRole } from "@/lib/auth";
import { createAdminClient } from "@/lib/supabase/admin";
import {
  ALL_ROLES,
  MIN_PASSWORD_LENGTH,
  PRIVILEGED_ROLES,
  USER_MANAGERS,
  canManageAccount,
  canToggleRole,
} from "@/lib/users/roles";

export type ListedUser = {
  id: string;
  email: string;
  username: string;
  phone: string | null;
  roles: MasterdataRole[];
  createdAt: string;
  // auth.users.updated_at: profile, password and sign-in changes.
  updatedAt: string | null;
};

// system_admin and usermanagement_admin manage accounts. Plain "admin" can't:
// assigning roles is powerful enough to stay out of the everyday admin role.
// A usermanagement_admin can't touch system_admin or usermanagement_admin
// (PRIVILEGED_ROLES in lib/users/roles.ts); every action checks it here, on
// the server, as the page only hides the buttons.
export async function listUsers(): Promise<ListedUser[]> {
  await requireRole(USER_MANAGERS);
  const admin = createAdminClient();

  const { data: authData, error: authError } =
    await admin.auth.admin.listUsers({ perPage: 200 });
  if (authError) throw authError;

  const { data: profiles, error: profilesError } = await admin
    .from("profiles")
    .select("id, username, phone");
  if (profilesError) throw profilesError;

  const { data: roleRows, error: rolesError } = await admin
    .from("user_masterdata_roles")
    .select("user_id, role");
  if (rolesError) throw rolesError;

  const profileById = new Map(profiles.map((p) => [p.id, p]));
  const rolesById = new Map<string, MasterdataRole[]>();
  for (const row of roleRows) {
    const list = rolesById.get(row.user_id) ?? [];
    list.push(row.role as MasterdataRole);
    rolesById.set(row.user_id, list);
  }

  return authData.users
    .map((u) => ({
      id: u.id,
      email: u.email ?? "",
      username: profileById.get(u.id)?.username ?? "(no profile)",
      phone: profileById.get(u.id)?.phone ?? null,
      roles: rolesById.get(u.id) ?? [],
      createdAt: u.created_at,
      updatedAt: u.updated_at ?? null,
    }))
    .sort((a, b) => a.username.localeCompare(b.username));
}

export type CreateUserState = { error: string | null; success: boolean };

export async function createUser(
  _prevState: CreateUserState,
  formData: FormData,
): Promise<CreateUserState> {
  const callerRoles = await requireRole(USER_MANAGERS);

  const email = String(formData.get("email") ?? "").trim();
  const username = String(formData.get("username") ?? "").trim();
  const phone = String(formData.get("phone") ?? "").trim();
  const password = String(formData.get("password") ?? "");
  const roles = formData
    .getAll("roles")
    .map(String)
    .filter((r): r is MasterdataRole =>
      ALL_ROLES.includes(r as MasterdataRole),
    );

  if (!email || !username || !password) {
    return {
      error: "Email, username and password are required.",
      success: false,
    };
  }
  if (password.length < MIN_PASSWORD_LENGTH) {
    return {
      error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.`,
      success: false,
    };
  }
  const forbidden = roles.filter((role) => !canToggleRole(callerRoles, [], role));
  if (forbidden.length > 0) {
    return {
      error: `Only a system admin can assign ${forbidden.join(", ")}.`,
      success: false,
    };
  }

  const admin = createAdminClient();

  const { data: created, error: createError } =
    await admin.auth.admin.createUser({
      email,
      password,
      email_confirm: true,
    });
  if (createError || !created.user) {
    return { error: createError?.message ?? "Could not create user.", success: false };
  }

  const userId = created.user.id;

  const { error: profileError } = await admin.from("profiles").insert({
    id: userId,
    username,
    phone: phone || null,
  });
  if (profileError) {
    // Don't leave an orphaned auth account behind if the profile insert fails.
    await admin.auth.admin.deleteUser(userId);
    return {
      error: `Profile creation failed: ${profileError.message}`,
      success: false,
    };
  }

  if (roles.length > 0) {
    const { error: roleError } = await admin
      .from("user_masterdata_roles")
      .insert(roles.map((role) => ({ user_id: userId, role })));
    if (roleError) {
      return {
        error: `User created, but role assignment failed: ${roleError.message}`,
        success: false,
      };
    }
  }

  revalidatePath("/admin/users");
  return { error: null, success: true };
}

export async function setUserRole(
  userId: string,
  role: MasterdataRole,
  enabled: boolean,
) {
  const callerRoles = await requireRole(USER_MANAGERS);
  if (!ALL_ROLES.includes(role)) throw new Error("Unknown role.");
  const admin = createAdminClient();
  if (!callerRoles.includes("system_admin")) {
    const targetRoles = await rolesOf(userId);
    const caller = await getCurrentUser();
    if (caller?.id === userId || !canToggleRole(callerRoles, targetRoles, role)) {
      throw new Error("Only a system admin can change this role.");
    }
  }

  if (enabled) {
    const { error } = await admin
      .from("user_masterdata_roles")
      .insert({ user_id: userId, role });
    // 23505 = unique_violation (role already assigned) — not an error here.
    if (error && error.code !== "23505") throw error;
  } else {
    const { error } = await admin
      .from("user_masterdata_roles")
      .delete()
      .eq("user_id", userId)
      .eq("role", role);
    if (error) throw error;
  }

  revalidatePath("/admin/users");
}

async function rolesOf(userId: string): Promise<MasterdataRole[]> {
  const { data, error } = await createAdminClient()
    .from("user_masterdata_roles")
    .select("role")
    .eq("user_id", userId);
  if (error) throw error;
  return (data ?? []).map((row) => row.role as MasterdataRole);
}

export type ResetPasswordResult = { error: string | null };

// Sets a new password for the account. The person signs in with it straight
// away; nothing is emailed, so this works for username-only accounts too.
// Their existing sessions stay signed in until those tokens expire.
export async function resetPassword(userId: string, password: string): Promise<ResetPasswordResult> {
  const callerRoles = await requireRole(USER_MANAGERS);
  if (password.length < MIN_PASSWORD_LENGTH) {
    return { error: `Password must be at least ${MIN_PASSWORD_LENGTH} characters.` };
  }

  const caller = await getCurrentUser();
  const targetRoles = await rolesOf(userId);
  if (!canManageAccount(callerRoles, targetRoles, caller?.id === userId)) {
    return {
      error: `Only a system admin can reset the password of a ${PRIVILEGED_ROLES.join(" or ")} account.`,
    };
  }

  const { error } = await createAdminClient().auth.admin.updateUserById(userId, { password });
  if (error) return { error: error.message };

  revalidatePath("/admin/users");
  return { error: null };
}
