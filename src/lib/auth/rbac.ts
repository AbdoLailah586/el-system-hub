export const SYSTEM_PERMISSIONS = [
  { key: "admin.overview.read", group: "admin", nameEn: "View Admin Overview", nameAr: "عرض لوحة التحكم الرئيسية" },
  { key: "clients.read", group: "clients", nameEn: "View Clients", nameAr: "عرض العملاء" },
  { key: "clients.write", group: "clients", nameEn: "Manage Clients", nameAr: "إدارة العملاء" },
  { key: "leads.read", group: "crm", nameEn: "View Leads", nameAr: "عرض العملاء المحتملين" },
  { key: "leads.write", group: "crm", nameEn: "Manage Leads & Pipeline", nameAr: "إدارة المبيعات والفرص" },
  { key: "catalog.read", group: "catalog", nameEn: "View Services & Packages", nameAr: "عرض الخدمات والباقات" },
  { key: "catalog.write", group: "catalog", nameEn: "Manage Services & Packages", nameAr: "إدارة الخدمات والباقات" },
  { key: "billing.read", group: "billing", nameEn: "View Subscriptions & Payments", nameAr: "عرض الاشتراكات والمدفوعات" },
  { key: "billing.write", group: "billing", nameEn: "Verify Payments & Manage Invoices", nameAr: "توثيق المدفوعات وإدارة الفواتير" },
  { key: "infra.read", group: "infra", nameEn: "View Infrastructure & Monitoring", nameAr: "عرض البنية التحتية والمراقبة" },
  { key: "infra.write", group: "infra", nameEn: "Manage Infrastructure & Backups", nameAr: "إدارة البنية التحتية والنسخ الاحتياطي" },
  { key: "secrets.manage", group: "security", nameEn: "Manage Encrypted Secret Refs", nameAr: "إدارة مراجع المفاتيح المشفرة" },
  { key: "operations.read", group: "operations", nameEn: "View Store Operations", nameAr: "عرض عمليات المتاجر" },
  { key: "operations.write", group: "operations", nameEn: "Manage Orders, CRM & Inventory", nameAr: "إدارة الطلبات والمخزون والولاء" },
  { key: "integrations.write", group: "integrations", nameEn: "Configure Integrations", nameAr: "تهيئة التكاملات الخارجية" },
  { key: "support.write", group: "support", nameEn: "Manage Support Tickets", nameAr: "إدارة تذاكر الدعم" },
  { key: "audit.read", group: "security", nameEn: "View Audit Logs", nameAr: "عرض سجل التدقيق" },
  { key: "portal.access", group: "portal", nameEn: "Access Client Portal", nameAr: "دخول بوابة العميل" },
  { key: "portal.billing.view", group: "portal", nameEn: "View Own Billing", nameAr: "عرض الفواتير الخاصة" },
  { key: "portal.support.write", group: "portal", nameEn: "Create Support Tickets", nameAr: "إنشاء تذاكر الدعم" },
] as const;

export type PermissionKey = (typeof SYSTEM_PERMISSIONS)[number]["key"];

export const SYSTEM_ROLES = [
  {
    key: "super_admin",
    nameEn: "Super Administrator",
    nameAr: "المدير العام للنظام",
    permissions: SYSTEM_PERMISSIONS.map((p) => p.key) as PermissionKey[],
  },
  {
    key: "operations_manager",
    nameEn: "Operations Manager",
    nameAr: "مدير العمليات",
    permissions: [
      "admin.overview.read",
      "clients.read",
      "clients.write",
      "leads.read",
      "leads.write",
      "catalog.read",
      "billing.read",
      "infra.read",
      "operations.read",
      "operations.write",
      "support.write",
      "audit.read",
    ] as PermissionKey[],
  },
  {
    key: "finance_manager",
    nameEn: "Finance & Billing Manager",
    nameAr: "المدير المالي",
    permissions: [
      "admin.overview.read",
      "clients.read",
      "billing.read",
      "billing.write",
      "catalog.read",
      "audit.read",
    ] as PermissionKey[],
  },
  {
    key: "client_owner",
    nameEn: "Client Owner",
    nameAr: "مالك الحساب",
    permissions: [
      "portal.access",
      "portal.billing.view",
      "portal.support.write",
      "operations.read",
      "operations.write",
    ] as PermissionKey[],
  },
  {
    key: "client_viewer",
    nameEn: "Client Team Viewer",
    nameAr: "عضو متابع",
    permissions: ["portal.access", "portal.billing.view", "operations.read"] as PermissionKey[],
  },
] as const;

export function hasPermission(
  granted: ReadonlySet<string> | readonly string[],
  required: PermissionKey
): boolean {
  if (Array.isArray(granted)) {
    return granted.includes(required);
  }
  return (granted as ReadonlySet<string>).has(required);
}
