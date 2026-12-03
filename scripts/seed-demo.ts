import dotenv from "dotenv";
dotenv.config({ path: ".env.local" });
dotenv.config();
import { eq } from "drizzle-orm";
import { withTenantContext } from "@/db";
import {
  faqs,
  packages,
  packageFeatures,
  packageLimits,
  packageServices,
  serviceCategories,
  services,
} from "@/db/schema";
import { seedSystemCatalogAndRbac } from "./seed-system";

async function main() {
  if (process.env.NODE_ENV === "production" && !process.argv.includes("--force-dev-demo")) {
    throw new Error("Refusing to seed development catalog in production without --force-dev-demo.");
  }

  await seedSystemCatalogAndRbac();

  await withTenantContext({ bypassRls: true }, async (tx) => {
    const categories = await tx.select().from(serviceCategories);
    const catBySlug = new Map(categories.map((c) => [c.slug, c.id]));

    const demoServices = [
      {
        slug: "custom-nextjs-storefront",
        categorySlug: "ecommerce-development",
        nameEn: "Custom Bilingual E-Commerce Storefront",
        nameAr: "متجر إلكتروني مخصص ثنائي اللغة",
        summaryEn: "Tailored Next.js storefront engineered for speed, SEO, and conversion.",
        summaryAr: "متجر مطوّر بالكود الخاص بسرعة عالية وتجربة شراء عربية وإنجليزية متكاملة.",
        descriptionEn:
          "Full custom-coded storefront with variant catalogs, search, checkout, customer accounts, and isolated store database.",
        descriptionAr:
          "تصميم وبرمجة متجر خاص بدون قوالب جاهزة، يدعم المتغيرات، البحث، سلة الشراء، وحسابات العملاء بقاعدة بيانات معزولة.",
        benefitsEn: ["Zero template bloat", "True RTL/LTR experience", "Sub-second page transitions"],
        benefitsAr: ["أداء فائق بدون قيود القوالب", "دعم حقيقي للغة العربية RTL", "سرعة تصفح وتحويل عالية"],
        featuresEn: ["Product variants & SKUs", "SEO structured data", "Multi-currency ready"],
        featuresAr: ["متغيرات المنتجات ورموز SKU", "بيانات منظمة لمحركات البحث", "دعم العملات المتعددة"],
        isAddonOnly: false,
        baseMonthlyPriceMinor: 350000,
      },
      {
        slug: "whatsapp-cloud-automation",
        categorySlug: "whatsapp-automation",
        nameEn: "Official WhatsApp Business Automation",
        nameAr: "أتمتة واتساب للأعمال الرسمية",
        summaryEn: "Automated order confirmations, prep alerts, shipping updates, and review flows.",
        summaryAr: "تأكيد الطلبات آلياً، تنبيه فريق التجهيز، وتحديثات الشحن عبر واجهة ميتا الرسمية.",
        descriptionEn:
          "Event-driven WhatsApp Cloud API workflow engine with webhook signature verification, delivery tracking, and consent enforcement.",
        descriptionAr:
          "محرك قواعد أحداث رسمي عبر Meta WhatsApp Cloud API مع التحقق من التوقيع وتتبع حالات التسليم وإدارة الموافقات.",
        benefitsEn: ["Fewer repetitive support chats", "Higher COD confirmation rate", "Instant team alerts"],
        benefitsAr: ["تقليل استفسارات الدعم المتكررة", "رفع نسبة تأكيد طلبات الدفع عند الاستلام", "تنبيه فوري للتاجر وفريق التجهيز"],
        featuresEn: ["Template workflow triggers", "Webhook delivery tracking", "Automatic retry queue"],
        featuresAr: ["إطلاق رسائل القوالب حسب الحدث", "تتبع حالة الإرسال والقراءة", "إعادة محاولة تلقائية عند الفشل"],
        isAddonOnly: false,
        baseMonthlyPriceMinor: 250000,
      },
      {
        slug: "crm-compatibility-intelligence",
        categorySlug: "crm-intelligence",
        nameEn: "Customer CRM & Compatibility Engine",
        nameAr: "إدارة العملاء ومحرك التوافق الذكي",
        summaryEn: "Track LTV, segments, and device-compatible product recommendations.",
        summaryAr: "تحليل القيمة الدائمة للعميل وتوصيات المنتجات المتوافقة مع مشترياته السابقة.",
        descriptionEn:
          "Structured buyer intelligence linking device ownership and purchase history to strict accessory compatibility rules.",
        descriptionAr:
          "ملفات عملاء منظمة تربط الأجهزة المملوكة وسجل المشتريات بقواعد توافق دقيقة تمنع اقتراح ملحقات غير متوافقة.",
        benefitsEn: ["Accurate cross-sells", "Higher repeat purchase frequency", "Auditable loyalty tiers"],
        benefitsAr: ["زيادة المبيعات الإضافية بدقة", "رفع معدل تكرار الشراء", "نظام ولاء ونقاط قابل للتدقيق"],
        featuresEn: ["Compatibility rules graph", "RFM segmentation", "Points & tier ledger"],
        featuresAr: ["قواعد توافق الأجهزة والملحقات", "تصنيف شرائح العملاء", "سجل نقاط الولاء القابل للتدقيق"],
        isAddonOnly: true,
        baseMonthlyPriceMinor: 180000,
      },
      {
        slug: "inventory-stock-control",
        categorySlug: "inventory-management",
        nameEn: "Variant Inventory & Stock Intelligence",
        nameAr: "إدارة المخزون وذكاء حركة الأصناف",
        summaryEn: "Variant stock ledger, low-stock alerts, and slow-mover visibility.",
        summaryAr: "تتبع رصيد كل متغير مع تنبيهات انخفاض المخزون وتقارير الأصناف الراكدة.",
        descriptionEn:
          "Atomic stock movement ledger tracking purchases, sales, returns, and stocktakes with proactive threshold alerts.",
        descriptionAr:
          "سجل حركات مخزون دقيق للمشتريات والمبيعات والمرتجعات والجرد مع تنبيهات استباقية.",
        benefitsEn: ["Prevent overselling", "Spot dead stock early", "Track inventory valuation"],
        benefitsAr: ["منع البيع على المكشوف", "اكتشاف الأصناف بطيئة الحركة مبكراً", "معرفة قيمة المخزون بدقة"],
        featuresEn: ["SKU movement audit trail", "Low-stock webhook alerts", "Best & slow seller reports"],
        featuresAr: ["سجل تدقيق لكل حركة SKU", "تنبيهات انخفاض الكمية", "تقارير الأكثر مبيعاً والأبطأ حركة"],
        isAddonOnly: true,
        baseMonthlyPriceMinor: 150000,
      },
    ];

    const serviceIds: string[] = [];
    for (const s of demoServices) {
      const catId = catBySlug.get(s.categorySlug);
      if (!catId) continue;
      const [existing] = await tx.select().from(services).where(eq(services.slug, s.slug)).limit(1);
      if (existing) {
        serviceIds.push(existing.id);
        continue;
      }
      const [created] = await tx
        .insert(services)
        .values({
          categoryId: catId,
          slug: s.slug,
          nameEn: s.nameEn,
          nameAr: s.nameAr,
          summaryEn: s.summaryEn,
          summaryAr: s.summaryAr,
          descriptionEn: s.descriptionEn,
          descriptionAr: s.descriptionAr,
          benefitsEn: s.benefitsEn,
          benefitsAr: s.benefitsAr,
          featuresEn: s.featuresEn,
          featuresAr: s.featuresAr,
          isAddonOnly: s.isAddonOnly,
          baseMonthlyPriceMinor: s.baseMonthlyPriceMinor,
          currency: "EGP",
          isPublic: true,
          isActive: true,
        })
        .returning({ id: services.id });
      serviceIds.push(created.id);
    }

    const [existingPkg] = await tx
      .select()
      .from(packages)
      .where(eq(packages.slug, "growth-operations-hub"))
      .limit(1);

    if (!existingPkg && serviceIds.length > 0) {
      const [pkg] = await tx
        .insert(packages)
        .values({
          slug: "growth-operations-hub",
          nameEn: "Growth Operations Hub",
          nameAr: "باقة نمو الأعمال المتكاملة",
          descriptionEn:
            "Custom bilingual storefront + automated ordering + official WhatsApp Cloud workflows.",
          descriptionAr:
            "متجر إلكتروني مخصص ثنائي اللغة + أتمتة الطلبات + ربط واتساب الرسمي للأعمال.",
          billingCycle: "monthly",
          priceMinor: null, // Quotation configured by Admin
          currency: "EGP",
          supportLevelEn: "Priority Business Support",
          supportLevelAr: "دعم أولوية للأعمال",
          includesHosting: true,
          isFeatured: true,
          isPublic: true,
          isActive: true,
          sortOrder: 1,
        })
        .returning({ id: packages.id });

      for (const sid of serviceIds.slice(0, 2)) {
        await tx
          .insert(packageServices)
          .values({ packageId: pkg.id, serviceId: sid, isIncluded: true })
          .onConflictDoNothing();
      }

      await tx.insert(packageFeatures).values([
        {
          packageId: pkg.id,
          labelEn: "Custom Arabic RTL & English Storefront",
          labelAr: "متجر مخصص باللغتين العربية RTL والإنجليزية",
          isIncluded: true,
          sortOrder: 1,
        },
        {
          packageId: pkg.id,
          labelEn: "Official Meta WhatsApp Cloud API Rules",
          labelAr: "قواعد إشعارات عبر Meta WhatsApp Cloud API",
          isIncluded: true,
          sortOrder: 2,
        },
      ]);

      await tx.insert(packageLimits).values([
        {
          packageId: pkg.id,
          metricKey: "products",
          labelEn: "Active Products",
          labelAr: "المنتجات النشطة",
          limitValue: 1000,
          unit: "items",
        },
        {
          packageId: pkg.id,
          metricKey: "whatsapp_messages",
          labelEn: "Automated WhatsApp Events / mo",
          labelAr: "رسائل واتساب الآلية / شهر",
          limitValue: 5000,
          unit: "messages",
        },
      ]);
    }

    const existingFaqs = await tx.select().from(faqs).limit(1);
    if (existingFaqs.length === 0) {
      await tx.insert(faqs).values([
        {
          category: "architecture",
          questionEn: "Is el system hub a Shopify template agency?",
          questionAr: "هل تعتمد el system hub على قوالب شوبيفاي الجاهزة؟",
          answerEn:
            "No. Every merchant storefront is custom-engineered around your brand identity, operational rules, and isolated database infrastructure.",
          answerAr:
            "لا. يتم تطوير كل متجر بالكود المخصص وفق هوية علامتك وقواعد التشغيل الخاصة بك وبقاعدة بيانات مستقلة.",
          sortOrder: 1,
          isPublic: true,
        },
        {
          category: "whatsapp",
          questionEn: "How does WhatsApp automation stay compliant with Meta policies?",
          questionAr: "كيف تضمنون التوافق مع سياسات واتساب وميتا الرسمية؟",
          answerEn:
            "We integrate strictly with official Meta WhatsApp Cloud APIs, approved message templates, webhook verification, and explicit customer consent records.",
          answerAr:
            "نعتمد حصرياً على واجهة Meta WhatsApp Cloud API الرسمية وقوالب الرسائل المعتمدة والتحقق من التوقيع وإدارة موافقات العملاء.",
          sortOrder: 2,
          isPublic: true,
        },
      ]);
    }
  });

  console.log("Development preview catalog seeded (zero fake client records or revenue fabricated).");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
