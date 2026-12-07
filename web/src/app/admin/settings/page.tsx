import { requireRole } from "@/lib/auth";
import { odataConfigured } from "@/lib/odata/client";
import { PageHeader } from "../page-header";
import { getMobileAppStatus, getSettings, listEmailLog, listSettingsAudit, listStockAlertPeople } from "./actions";
import { MobileApp } from "./mobile-app";
import { SettingsView } from "./settings-view";
import { StockAlerts } from "./stock-alerts";

// The data migration server action runs under this route's time limit.
export const maxDuration = 300;

// Admin → System Settings (spec/incidents/system-settings.md, Part 2).
// Replaces Main.ControlPanel and the "Brevo Emails" tab of Main.Admin_Overview.
export default async function SettingsPage() {
  await requireRole(["system_admin"]);
  const odataReady = odataConfigured();
  const [settings, emailLog, audit, stockAlertPeople, mobileApp] = await Promise.all([
    getSettings(),
    listEmailLog(),
    listSettingsAudit(),
    listStockAlertPeople(),
    getMobileAppStatus(),
  ]);

  return (
    <div className="flex flex-1 flex-col">
      <PageHeader breadcrumb="Admin / System Settings" title="System Settings" />
      <SettingsView
        settings={settings}
        emailLog={emailLog}
        audit={audit}
        odataConfigured={odataReady}
        stockAlerts={<StockAlerts people={stockAlertPeople} emailEnabled={settings.email_enabled} />}
        mobileApp={<MobileApp status={mobileApp} timeZone={settings.time_zone} />}
      />
    </div>
  );
}
