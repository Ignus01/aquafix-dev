import { getCurrentUser, getCurrentUserRoles, hasBackOffice } from "@/lib/auth";
import { canManageUsers } from "@/lib/users/roles";
import { signOut } from "@/app/login/actions";
import { isQualityAdmin } from "@/lib/quality/permissions";
import { isBillingAdmin } from "@/lib/billing/permissions";
import { cookies } from "next/headers";
import { NAV_COOKIE, parseNavGroups } from "./nav-state";
import { Sidebar } from "./sidebar";
import { countPendingReviews } from "./sent-to-admin/actions";

export default async function AdminLayout({
  children,
}: {
  children: React.ReactNode;
}) {
  const user = await getCurrentUser();
  const roles = user ? await getCurrentUserRoles() : [];
  const isSystemAdmin = roles.includes("system_admin");
  const navGroups = parseNavGroups((await cookies()).get(NAV_COOKIE)?.value);
  const backOffice = hasBackOffice(roles);
  // Readings sent to admin that are still waiting: the Sent to admin count.
  const pendingReviews = backOffice ? await countPendingReviews() : 0;

  return (
    <div className="flex min-h-full flex-1 flex-col bg-page md:flex-row">
      <Sidebar
        email={user?.email ?? null}
        isSystemAdmin={isSystemAdmin}
        access={{
          backOffice,
          work: backOffice || roles.includes("user"),
          users: canManageUsers(roles),
          pendingReviews,
        }}
        canImportLabResults={isQualityAdmin(roles)}
        canBill={isBillingAdmin(roles)}
        initialGroups={navGroups}
        signOutAction={signOut}
      />
      <main className="flex flex-1 flex-col overflow-y-auto">{children}</main>
    </div>
  );
}
