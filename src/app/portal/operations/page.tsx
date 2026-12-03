import { desc, eq } from "drizzle-orm";
import { getLocale, getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { loyaltyAccounts, productVariants, storeCustomers, storeOrders } from "@/db/schema";
import { requirePortalPage } from "@/lib/auth/page-guards";
import { formatMoneyMinor, pickLocalized, type SupportedCurrency } from "@/lib/i18n/format";
import { Card } from "@/components/ui/card";
import { StatusBadge, statusTone } from "@/components/ui/badge";
import { EmptyState } from "@/components/ui/empty-state";

export const dynamic = "force-dynamic";

export default async function PortalOperationsPage() {
  const { clientId } = await requirePortalPage();
  const locale = (await getLocale()) as "en" | "ar";
  const t = await getTranslations("portal.nav");
  const tCommon = await getTranslations("common");

  const data = await withTenantContext({ clientId }, async (tx) => {
    const [orders, customers, variants, loyalty] = await Promise.all([
      tx
        .select()
        .from(storeOrders)
        .where(eq(storeOrders.clientId, clientId))
        .orderBy(desc(storeOrders.createdAt))
        .limit(30),
      tx.select().from(storeCustomers).where(eq(storeCustomers.clientId, clientId)).limit(30),
      tx.select().from(productVariants).where(eq(productVariants.clientId, clientId)).limit(30),
      tx.select().from(loyaltyAccounts).where(eq(loyaltyAccounts.clientId, clientId)).limit(30),
    ]);
    return { orders, customers, variants, loyalty };
  });

  const lowStock = data.variants.filter((v) => v.stockQuantity <= v.lowStockThreshold);

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("operations")}</h2>

      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
        <Card className="p-4">
          <div className="text-xs text-ink-muted">Orders</div>
          <div className="mt-2 font-mono text-2xl font-bold">{data.orders.length}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-ink-muted">Customers</div>
          <div className="mt-2 font-mono text-2xl font-bold">{data.customers.length}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-ink-muted">Low Stock SKUs</div>
          <div className="mt-2 font-mono text-2xl font-bold text-warning">{lowStock.length}</div>
        </Card>
        <Card className="p-4">
          <div className="text-xs text-ink-muted">Loyalty Members</div>
          <div className="mt-2 font-mono text-2xl font-bold">{data.loyalty.length}</div>
        </Card>
      </div>

      <div className="grid grid-cols-1 lg:grid-cols-2 gap-6">
        <Card className="p-5 space-y-3">
          <h3 className="font-semibold text-sm text-ink">Recent Orders</h3>
          {data.orders.length === 0 ? (
            <EmptyState title={tCommon("empty.noRecords")} />
          ) : (
            data.orders.map((o) => (
              <div key={o.id} className="flex items-center justify-between border-b border-border pb-2 text-xs">
                <span className="font-mono font-semibold">{o.orderNumber}</span>
                <span className="font-mono">
                  {formatMoneyMinor(o.totalMinor, o.currency as SupportedCurrency, locale)}
                </span>
                <StatusBadge tone={statusTone(o.status)}>{tCommon(`status.${o.status}`)}</StatusBadge>
              </div>
            ))
          )}
        </Card>

        <Card className="p-5 space-y-3">
          <h3 className="font-semibold text-sm text-ink">Inventory Health</h3>
          {data.variants.length === 0 ? (
            <EmptyState title={tCommon("empty.noRecords")} />
          ) : (
            data.variants.map((v) => (
              <div key={v.id} className="flex items-center justify-between border-b border-border pb-2 text-xs">
                <div>
                  <span className="font-mono font-semibold">{v.sku}</span> •{" "}
                  <span>{pickLocalized(locale, v.nameEn, v.nameAr)}</span>
                </div>
                <StatusBadge tone={v.stockQuantity <= v.lowStockThreshold ? "warning" : "success"}>
                  {v.stockQuantity}
                </StatusBadge>
              </div>
            ))
          )}
        </Card>
      </div>
    </div>
  );
}
