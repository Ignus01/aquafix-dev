import Link from "next/link";
import { getCurrentUserRoles } from "@/lib/auth";
import { isInspectionWriter } from "@/lib/inspections/permissions";
import { getAppTimeZone, listLocationStatus } from "../admin/incidents/actions";
import { listMyActivitiesToday, listMyOpenInstructions } from "../admin/inspections/actions";
import {
  BoxIcon,
  BuildingShieldIcon,
  ChevronRightIcon,
  ClipboardCheckIcon,
  SearchIcon,
  WarningIcon,
  WrenchIcon,
} from "./icons";
import { Card, Header, Overline, Tile } from "./ui";

export const metadata = { title: "AquaFix Field" };

const plural = (n: number, one: string, many: string) => `${n} ${n === 1 ? one : many}`;

export default async function FieldHome() {
  const roles = await getCurrentUserRoles();
  const writer = isInspectionWriter(roles);
  const [instructions, activities, locations, timeZone] = await Promise.all([
    writer ? listMyOpenInstructions() : Promise.resolve([]),
    writer ? listMyActivitiesToday().catch(() => null) : Promise.resolve(null),
    listLocationStatus().catch(() => null),
    getAppTimeZone(),
  ]);
  const offSites = (locations ?? []).filter((l) => !l.is_operational);
  const off = offSites.length;
  const today = new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "long", day: "numeric", month: "long" }).format(new Date());

  // Only figures this screen really has: open instructions and today's
  // inspections (inspection writers), and the site status everyone sees.
  const stats: { label: string; value: number; bad?: boolean }[] = [];
  if (activities) stats.push({ label: "inspected today", value: activities.length });
  if (locations) {
    stats.push({ label: "sites on", value: locations.length - off });
    stats.push({ label: off === 1 ? "site off" : "sites off", value: off, bad: off > 0 });
  }
  const headline = writer
    ? plural(instructions.length, "instruction open", "instructions open")
    : locations
      ? `${locations.length - off} of ${locations.length} sites operational`
      : "Today";

  return (
    <>
      <Header title="Home" brand />
      <main className="m-enter px-4 pt-4">
        <Card className="p-4">
          <div className="text-caption text-muted">{today}</div>
          <div className="text-display font-bold">{headline}</div>
          {stats.length > 0 && (
            <dl className="mt-3.5 grid grid-cols-3 border-t border-divider pt-3">
              {stats.map((s) => (
                <div key={s.label} className="flex flex-col-reverse text-caption text-muted">
                  <dt>{s.label}</dt>
                  <dd className={`text-title font-semibold ${s.bad ? "text-danger" : "text-ink"}`}>{s.value}</dd>
                </div>
              ))}
            </dl>
          )}
        </Card>

        {off > 0 && (
          <Link
            href="/m/location-status"
            className="mt-3 flex min-h-12 items-center gap-3 rounded-card bg-danger-bg px-3.5 py-3 text-ink m-press"
          >
            <WarningIcon className="h-6 w-6 shrink-0 text-danger" />
            <span className="min-w-0 flex-1 text-[15px] leading-5">
              <b className="block text-field font-semibold">{plural(off, "site not operational", "sites not operational")}</b>
              <span className="line-clamp-2">{offSites.map((l) => l.name).join(", ")}</span>
            </span>
            <ChevronRightIcon className="h-5 w-5 shrink-0 text-muted" />
          </Link>
        )}
      </main>

      <Overline>Work</Overline>
      <div className="m-enter grid grid-cols-2 gap-3 px-4 pb-4">
        {writer && (
          <Tile href="/m/inspections" label="Inspections">
            <SearchIcon className="h-10 w-10" />
          </Tile>
        )}
        {writer && (
          <Tile href="/m/instructions" label="Instructions" badge={instructions.length} badgeLabel="waiting">
            <ClipboardCheckIcon className="h-10 w-10" />
          </Tile>
        )}
        <Tile href="/m/incidents" label="Incidents">
          <WarningIcon className="h-10 w-10" />
        </Tile>
        <Tile href="/m/services" label="Services">
          <WrenchIcon className="h-10 w-10" />
        </Tile>
        <Tile href="/m/location-status" label="Sites" badge={off} badgeLabel={off === 1 ? "site off" : "sites off"} alert>
          <BuildingShieldIcon className="h-10 w-10" />
        </Tile>
        <Tile href="/m/stock" label="Stock">
          <BoxIcon className="h-10 w-10" />
        </Tile>
      </div>
    </>
  );
}
