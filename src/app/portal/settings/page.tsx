import { getTranslations } from "next-intl/server";
import { requirePortalPage } from "@/lib/auth/page-guards";
import { PortalSettingsPanel } from "@/components/portal/settings-panel";

export const dynamic = "force-dynamic";

export default async function PortalSettingsPage() {
  const { auth } = await requirePortalPage();
  const t = await getTranslations("portal.settings");

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("title")}</h2>
      <PortalSettingsPanel
        initialName={auth.name}
        initialLocale={auth.preferredLocale}
        twoFactorEnabled={auth.twoFactorEnabled}
      />
    </div>
  );
}
