import { and, desc, eq } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { supportTickets, ticketMessages } from "@/db/schema";
import { requirePortalPage } from "@/lib/auth/page-guards";
import { PortalSupportPanel } from "@/components/portal/support-panel";

export const dynamic = "force-dynamic";

export default async function PortalSupportPage() {
  const { clientId } = await requirePortalPage();
  const t = await getTranslations("portal.nav");

  const data = await withTenantContext({ clientId }, async (tx) => {
    const [tickets, messages] = await Promise.all([
      tx
        .select()
        .from(supportTickets)
        .where(eq(supportTickets.clientId, clientId))
        .orderBy(desc(supportTickets.updatedAt)),
      tx
        .select()
        .from(ticketMessages)
        .where(and(eq(ticketMessages.clientId, clientId), eq(ticketMessages.isInternalNote, false)))
        .orderBy(ticketMessages.createdAt),
    ]);
    return { tickets, messages };
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("support")}</h2>
      <PortalSupportPanel tickets={data.tickets} messages={data.messages} />
    </div>
  );
}
