import { desc } from "drizzle-orm";
import { getTranslations } from "next-intl/server";
import { withTenantContext } from "@/db";
import { requireAdminPage } from "@/lib/auth/page-guards";
import {
  clients,
  loyaltyAccounts,
  productVariants,
  storeCustomers,
  storeOrders,
  storeProducts,
} from "@/db/schema";
import { OperationsPanel } from "@/components/admin/operations-panel";

export const dynamic = "force-dynamic";

export default async function AdminOperationsPage() {
  await requireAdminPage("operations.read");
  const t = await getTranslations("admin.operations");
  const data = await withTenantContext({ bypassRls: true }, async (tx) => {
    const [clientRows, products, variants, orders, customers, loyalty] = await Promise.all([
      tx.select({ id: clients.id, brandName: clients.brandName }).from(clients),
      tx.select().from(storeProducts).limit(50),
      tx.select().from(productVariants).limit(50),
      tx.select().from(storeOrders).orderBy(desc(storeOrders.createdAt)).limit(50),
      tx.select().from(storeCustomers).limit(50),
      tx.select().from(loyaltyAccounts).limit(50),
    ]);
    return {
      clients: clientRows,
      products,
      variants,
      orders,
      customers,
      loyaltyAccounts: loyalty,
    };
  });

  return (
    <div className="space-y-6">
      <h2 className="text-2xl font-bold text-ink">{t("title")}</h2>
      <OperationsPanel {...data} />
    </div>
  );
}
