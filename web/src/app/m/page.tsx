import { getCurrentUserRoles } from "@/lib/auth";
import { isInspectionWriter } from "@/lib/inspections/permissions";
import { listLocationStatus } from "../admin/incidents/actions";
import { listMyOpenInstructions } from "../admin/inspections/actions";
import {
  BoxIcon,
  BuildingShieldIcon,
  ClipboardCheckIcon,
  SearchIcon,
  WarningIcon,
  WrenchIcon,
} from "./icons";
import { Header, Tile } from "./ui";

export const metadata = { title: "AquaFix Field" };

export default async function FieldHome() {
  const roles = await getCurrentUserRoles();
  const writer = isInspectionWriter(roles);
  const [instructions, locations] = await Promise.all([
    writer ? listMyOpenInstructions() : Promise.resolve([]),
    listLocationStatus().catch(() => []),
  ]);
  const off = locations.filter((l) => !l.is_operational).length;

  return (
    <>
      <Header title="Home" brand />
      <main className="grid grid-cols-2 gap-3 px-4 pt-4">
        {writer && (
          <Tile href="/m/inspections" label="Inspections">
            <SearchIcon className="h-10 w-10" />
          </Tile>
        )}
        <Tile href="/m/incidents" label="Incidents">
          <WarningIcon className="h-10 w-10" />
        </Tile>
        {writer && (
          <Tile href="/m/instructions" label="Instructions" badge={instructions.length}>
            <ClipboardCheckIcon className="h-10 w-10" />
          </Tile>
        )}
        <Tile href="/m/services" label="Services">
          <WrenchIcon className="h-10 w-10" />
        </Tile>
        <Tile href="/m/location-status" label="Location Status" badge={off} alert>
          <BuildingShieldIcon className="h-10 w-10" />
        </Tile>
        <Tile href="/m/stock" label="Stock">
          <BoxIcon className="h-10 w-10" />
        </Tile>
      </main>
    </>
  );
}
