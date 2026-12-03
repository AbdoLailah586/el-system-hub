import { desc, eq } from "drizzle-orm";
import { withTenantContext } from "@/db";
import {
  loyaltyAccounts,
  productVariants,
  storeCustomers,
  storeOrders,
  storeProducts,
} from "@/db/schema";
import { requireClientAccess } from "@/lib/auth/session";
import { handleApiError, jsonOk } from "@/lib/http";

export async function GET(req: Request) {
  try {
    const requestedClientId = new URL(req.url).searchParams.get("clientId");
    const { clientId } = await requireClientAccess(requestedClientId);

    const data = await withTenantContext({ clientId }, async (tx) => {
      const [orders, customers, products, variants, loyalty] = await Promise.all([
        tx
          .select()
          .from(storeOrders)
          .where(eq(storeOrders.clientId, clientId))
          .orderBy(desc(storeOrders.createdAt))
          .limit(50),
        tx.select().from(storeCustomers).where(eq(storeCustomers.clientId, clientId)).limit(50),
        tx.select().from(storeProducts).where(eq(storeProducts.clientId, clientId)).limit(50),
        tx.select().from(productVariants).where(eq(productVariants.clientId, clientId)).limit(50),
        tx.select().from(loyaltyAccounts).where(eq(loyaltyAccounts.clientId, clientId)).limit(50),
      ]);
      return { orders, customers, products, variants, loyalty };
    });

    return jsonOk(data);
  } catch (err) {
    return handleApiError(err);
  }
}
