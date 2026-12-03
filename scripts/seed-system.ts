import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();
import { eq } from "drizzle-orm";
import { withTenantContext } from "@/db";
import {
  databaseResources,
  dbMonitoringConfigs,
  permissions,
  rolePermissions,
  roles,
  serviceCategories,
  userRoles,
  users,
} from "@/db/schema";
import { SYSTEM_PERMISSIONS, SYSTEM_ROLES } from "@/lib/auth/rbac";
import { hashPassword } from "@/lib/auth/password";

export const DEFAULT_SERVICE_CATEGORIES = [
  {
    slug: "ecommerce-development",
    nameEn: "E-commerce Development",
    nameAr: "تطوير المتاجر الإلكترونية",
    descriptionEn: "Bespoke high-speed online storefronts engineered around your brand.",
    descriptionAr: "تطوير متاجر إلكترونية مخصصة بالكود ومصممة حول هوية نشاطك.",
    iconName: "shopping-bag",
    sortOrder: 1,
  },
  {
    slug: "business-automation",
    nameEn: "Business Automation",
    nameAr: "أتمتة العمليات التجارية",
    descriptionEn: "Automated order pipelines, status tracking, and operational workflows.",
    descriptionAr: "أتمتة مسارات الطلبات وتحديثات الحالة والعمليات اليومية.",
    iconName: "workflow",
    sortOrder: 2,
  },
  {
    slug: "whatsapp-automation",
    nameEn: "WhatsApp Automation",
    nameAr: "أتمتة واتساب للأعمال",
    descriptionEn: "Official Meta WhatsApp Cloud API confirmations, alerts, and recovery.",
    descriptionAr: "تأكيدات الطلبات والتنبيهات الآلية عبر واجهة واتساب الرسمية.",
    iconName: "message-circle",
    sortOrder: 3,
  },
  {
    slug: "crm-intelligence",
    nameEn: "CRM & Customer Intelligence",
    nameAr: "إدارة العملاء والذكاء التجاري",
    descriptionEn: "Structured buyer profiles, LTV tracking, and compatibility-aware recommendations.",
    descriptionAr: "ملفات عملاء متكاملة وتوصيات منتجات ذكية مبنية على التوافق والمشتريات.",
    iconName: "users",
    sortOrder: 4,
  },
  {
    slug: "inventory-management",
    nameEn: "Inventory Management",
    nameAr: "إدارة المخزون",
    descriptionEn: "SKU-level stock tracking, movements, alerts, and slow-mover insights.",
    descriptionAr: "تتبع دقيق للمخزون بالمتغيرات وتنبيهات النقص وتحليلات الحركة.",
    iconName: "boxes",
    sortOrder: 5,
  },
  {
    slug: "marketing-advertising",
    nameEn: "Marketing & Advertising",
    nameAr: "التسويق والإعلانات",
    descriptionEn: "Meta & Instagram commerce catalogs, conversion tracking, and campaign attribution.",
    descriptionAr: "ربط كتالوجات ميتا وإنستجرام وتتبع التحويلات والحملات الإعلانية.",
    iconName: "megaphone",
    sortOrder: 6,
  },
  {
    slug: "seo-google",
    nameEn: "SEO & Google Integrations",
    nameAr: "تحسين محركات البحث وربط جوجل",
    descriptionEn: "Search Console, Analytics 4, Merchant Center feeds, and technical SEO.",
    descriptionAr: "ربط Search Console و Analytics و Merchant Center وتهيئة السيو التقني.",
    iconName: "search",
    sortOrder: 7,
  },
  {
    slug: "hosting-support",
    nameEn: "Hosting & Technical Support",
    nameAr: "الاستضافة والدعم التقني",
    descriptionEn: "Managed cloud deployments, domain/SSL governance, backups, and SLA care.",
    descriptionAr: "استضافة سحابية مدارة، إدارة النطاقات والشهادات، ونسخ احتياطي موثوق.",
    iconName: "server",
    sortOrder: 8,
  },
];

export async function seedSystemCatalogAndRbac() {
  return withTenantContext({ bypassRls: true }, async (tx) => {
    const permIdMap = new Map<string, string>();
    for (const p of SYSTEM_PERMISSIONS) {
      const [existing] = await tx
        .select({ id: permissions.id })
        .from(permissions)
        .where(eq(permissions.key, p.key))
        .limit(1);
      if (existing) {
        permIdMap.set(p.key, existing.id);
      } else {
        const [ins] = await tx
          .insert(permissions)
          .values({
            key: p.key,
            groupKey: p.group,
            nameEn: p.nameEn,
            nameAr: p.nameAr,
          })
          .returning({ id: permissions.id });
        permIdMap.set(p.key, ins.id);
      }
    }

    const roleIdMap = new Map<string, string>();
    for (const r of SYSTEM_ROLES) {
      let [roleRow] = await tx
        .select({ id: roles.id })
        .from(roles)
        .where(eq(roles.key, r.key))
        .limit(1);
      if (!roleRow) {
        [roleRow] = await tx
          .insert(roles)
          .values({
            key: r.key,
            nameEn: r.nameEn,
            nameAr: r.nameAr,
            isSystem: true,
          })
          .returning({ id: roles.id });
      }
      roleIdMap.set(r.key, roleRow.id);

      for (const permKey of r.permissions) {
        const permId = permIdMap.get(permKey);
        if (!permId) continue;
        await tx
          .insert(rolePermissions)
          .values({ roleId: roleRow.id, permissionId: permId })
          .onConflictDoNothing();
      }
    }

    for (const cat of DEFAULT_SERVICE_CATEGORIES) {
      const [existingCat] = await tx
        .select({ id: serviceCategories.id })
        .from(serviceCategories)
        .where(eq(serviceCategories.slug, cat.slug))
        .limit(1);
      if (!existingCat) {
        await tx.insert(serviceCategories).values(cat);
      }
    }

    // Register central platform DB monitoring record (no hardcoded secrets)
    const [existingCentralDb] = await tx
      .select({ id: databaseResources.id })
      .from(databaseResources)
      .where(eq(databaseResources.identifier, "el-system-hub-core"))
      .limit(1);

    if (!existingCentralDb) {
      const [centralDb] = await tx
        .insert(databaseResources)
        .values({
          clientId: null,
          provider: "neon",
          identifier: "el-system-hub-core",
          neonProjectId: process.env.NEON_PROJECT_ID || null,
          databaseName: "neondb",
          environment: "production",
          status: "provisioning",
          technicalNotes: "Central el system hub platform database.",
        })
        .returning({ id: databaseResources.id });

      await tx.insert(dbMonitoringConfigs).values({
        databaseResourceId: centralDb.id,
        clientId: null,
      });
    }

    // Optional initial admin bootstrap from env vars only
    const adminEmail = process.env.BOOTSTRAP_ADMIN_EMAIL?.trim().toLowerCase();
    const adminPassword = process.env.BOOTSTRAP_ADMIN_PASSWORD;
    const adminName = process.env.BOOTSTRAP_ADMIN_NAME || "System Owner";

    if (adminEmail && adminPassword && adminPassword.length >= 10) {
      const [existingAdmin] = await tx
        .select({ id: users.id })
        .from(users)
        .where(eq(users.email, adminEmail))
        .limit(1);

      let adminId = existingAdmin?.id;
      if (!adminId) {
        const passwordHash = await hashPassword(adminPassword);
        const [created] = await tx
          .insert(users)
          .values({
            email: adminEmail,
            name: adminName,
            passwordHash,
            accountType: "admin",
            isActive: true,
            preferredLocale: "en",
          })
          .returning({ id: users.id });
        adminId = created.id;
      }

      const superRoleId = roleIdMap.get("super_admin");
      if (superRoleId && adminId) {
        await tx
          .insert(userRoles)
          .values({ userId: adminId, roleId: superRoleId })
          .onConflictDoNothing();
      }
    }

    return { rolesCount: roleIdMap.size, permissionsCount: permIdMap.size };
  });
}

if (require.main === module) {
  seedSystemCatalogAndRbac()
    .then((res) => {
      console.log("System bootstrap complete:", res);
      process.exit(0);
    })
    .catch((err) => {
      console.error("System bootstrap failed:", err);
      process.exit(1);
    });
}
