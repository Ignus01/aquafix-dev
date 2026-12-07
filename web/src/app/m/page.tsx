import Link from "next/link";
import { getCurrentUserRoles } from "@/lib/auth";
import { isInspectionWriter } from "@/lib/inspections/permissions";
import { listLocationStatus } from "../admin/incidents/actions";
import { getAppTimeZone, listMyOpenInstructions } from "../admin/inspections/actions";
import {
  BoxIcon,
  BuildingShieldIcon,
  ChevronRightIcon,
  ClipboardCheckIcon,
  SearchIcon,
  WarningIcon,
  WrenchIcon,
} from "./icons";
import { Header, Section, Tile, mCard } from "./ui";

export const metadata = { title: "AquaFix Field" };

// Home: today at a glance (open instructions, sites off), then the work tiles.
export default async function FieldHome() {
  const roles = await getCurrentUserRoles();
  const writer = isInspectionWriter(roles);
  const [instructions, locations, timeZone] = await Promise.all([
    writer ? listMyOpenInstructions() : Promise.resolve([]),
    listLocationStatus().catch(() => []),
    getAppTimeZone(),
  ]);
  const offSites = locations.filter((l) => !l.is_operational);
  const on = locations.length - offSites.length;
  const day = (d: Date) => new Intl.DateTimeFormat("en-CA", { timeZone }).format(d);
  const today = day(new Date());
  const overdue = instructions.filter((i) => day(new Date(i.required_completed_date)) < today).length;
  const dateLine = new Intl.DateTimeFormat("en-GB", { timeZone, weekday: "long", day: "numeric", month: "long" }).format(new Date());

  return (
    <>
      <Header title="Today" subtitle={dateLine} />
      <main className="px-4 pt-3 pb-1">
        {/* Summary card: the one number that matters first. */}
        <section className="relative overflow-hidden rounded-hero bg-primary p-4 text-on-primary" aria-label="Today at a glance">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="currentColor" className="absolute -right-5 -bottom-4 w-[170px] opacity-15">
            <path d="M12 3s6 6.5 6 11a6 6 0 0 1-12 0c0-4.5 6-11 6-11z" />
          </svg>
          <div className="text-field-meta opacity-85">{writer ? "Open instructions" : "Sites operational"}</div>
          <div className="text-hero font-bold tracking-tight">
            {writer ? instructions.length : `${on} of ${locations.length}`}
          </div>
          <dl className="mt-3 flex gap-5 text-[14px]">
            {writer && (
              <div>
                <dt className="sr-only">Overdue instructions</dt>
                <dd>
                  <b className="block text-[18px]">{overdue}</b>overdue
                </dd>
              </div>
            )}
            <div>
              <dt className="sr-only">Sites on</dt>
              <dd>
                <b className="block text-[18px]">{on}</b>sites on
              </dd>
            </div>
            <div>
              <dt className="sr-only">Sites off</dt>
              <dd>
                <b className="block text-[18px]">{offSites.length}</b>sites off
              </dd>
            </div>
          </dl>
        </section>

        {offSites.length > 0 && (
          <Link href="/m/location-status" className={`${mCard} mt-3 flex items-center gap-3 px-4 py-3 active:bg-hover`}>
            <span className="flex h-11 w-11 shrink-0 items-center justify-center rounded-card bg-danger-bg text-danger">
              <BuildingShieldIcon className="h-6 w-6" />
            </span>
            <span className="min-w-0 flex-1">
              <b className="block text-field font-semibold">
                {offSites.length} {offSites.length === 1 ? "site" : "sites"} not operational
              </b>
              <span className="line-clamp-2 text-[14px] text-muted">{offSites.map((l) => l.name).join(", ")}</span>
            </span>
            <ChevronRightIcon className="h-5 w-5 shrink-0 text-muted" />
          </Link>
        )}
      </main>

      <Section className="mt-0">Work</Section>
      <nav aria-label="Work" className="grid grid-cols-2 gap-3 px-4 pb-6">
        {writer && (
          <Tile href="/m/inspections" label="Inspections" meta="Today's inspections">
            <SearchIcon className="h-6 w-6" />
          </Tile>
        )}
        {writer && (
          <Tile href="/m/instructions" label="Instructions" meta={`${instructions.length} open`} badge={instructions.length}>
            <ClipboardCheckIcon className="h-6 w-6" />
          </Tile>
        )}
        <Tile href="/m/incidents" label="Incidents" meta="Report and follow up">
          <WarningIcon className="h-6 w-6" />
        </Tile>
        <Tile href="/m/services" label="Services" meta="Open services">
          <WrenchIcon className="h-6 w-6" />
        </Tile>
        <Tile href="/m/location-status" label="Location Status" meta={`${on} of ${locations.length} on`} badge={offSites.length} alert>
          <BuildingShieldIcon className="h-6 w-6" />
        </Tile>
        <Tile href="/m/stock" label="Stock" meta="Kit and documents">
          <BoxIcon className="h-6 w-6" />
        </Tile>
      </nav>
    </>
  );
}
