import { getCurrentUser, requireRole } from "@/lib/auth";
import { USER_MANAGERS } from "@/lib/users/roles";
import { PageHeader } from "../page-header";
import { getAppTimeZone } from "../services/actions";
import { listUsers } from "./actions";
import { UsersTable } from "./users-table";
import CreateUserForm from "./create-user-form";

export default async function UsersPage() {
  const roles = await requireRole(USER_MANAGERS);
  const [users, timeZone, me] = await Promise.all([listUsers(), getAppTimeZone(), getCurrentUser()]);

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader breadcrumb="Admin / User Management" title="User Management" />

      <div className="flex flex-col gap-6 px-8 pb-10">
        <section className="rounded-card border border-border bg-card p-6">
          <h2 className="mb-4 text-[11px] font-semibold tracking-wider text-muted uppercase">
            Add user
          </h2>
          <CreateUserForm callerRoles={roles} />
        </section>

        <UsersTable users={users} timeZone={timeZone} callerRoles={roles} callerId={me?.id ?? null} />
      </div>
    </div>
  );
}
