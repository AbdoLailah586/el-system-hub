import { revalidateTag } from "next/cache";
import { desc } from "drizzle-orm";
import { z } from "zod";
import { withTenantContext } from "@/db";
import {
  databaseResources,
  dbMonitoringConfigs,
  deployments,
  domains,
  hostingResources,
  projects,
  secretReferences,
} from "@/db/schema";
import { assertSameOriginRequest, requireAdmin } from "@/lib/auth/session";
import { encryptSecret, maskSecret } from "@/lib/crypto/encryption";
import { handleApiError, jsonOk } from "@/lib/http";
import { recordAuditLog } from "@/lib/outbox";

const infraActionSchema = z.discriminatedUnion("action", [
  z.object({
    action: z.literal("create_project"),
    clientId: z.string().uuid(),
    slug: z.string().min(2).max(80).regex(/^[a-z0-9-]+$/),
    nameEn: z.string().min(2).max(160),
    nameAr: z.string().min(2).max(160),
    descriptionEn: z.string().min(5).max(2000),
    descriptionAr: z.string().min(5).max(2000),
    projectType: z.enum(["custom_ecommerce", "automation_suite", "crm_portal", "full_ecosystem"]),
    industry: z.string().min(2).max(100),
    githubRepo: z.string().max(200).optional(),
    prodUrl: z.string().max(300).optional(),
    technologies: z.array(z.string()).default(["Next.js", "TypeScript", "PostgreSQL"]),
    isCaseStudyPublic: z.boolean().default(false),
  }),
  z.object({
    action: z.literal("create_domain"),
    clientId: z.string().uuid(),
    projectId: z.string().uuid().nullable().optional(),
    domainName: z.string().min(3).max(200),
    registrar: z.string().min(2).max(100),
    expiresAt: z.string().datetime(),
    sslStatus: z.enum(["active", "pending", "expiring_soon", "expired", "none"]).default("active"),
    dnsNotes: z.string().max(1000).optional(),
  }),
  z.object({
    action: z.literal("create_hosting"),
    clientId: z.string().uuid(),
    projectId: z.string().uuid().nullable().optional(),
    provider: z.string().min(2).max(80),
    planName: z.string().min(2).max(80),
    productionUrl: z.string().max(300).optional(),
    vercelProjectId: z.string().max(120).optional(),
    environment: z.string().default("production"),
    monthlyCostMinor: z.number().int().min(0).default(0),
  }),
  z.object({
    action: z.literal("create_database"),
    clientId: z.string().uuid().nullable().optional(),
    projectId: z.string().uuid().nullable().optional(),
    provider: z.enum(["neon", "postgres_dedicated", "aws_rds", "other"]).default("neon"),
    identifier: z.string().min(2).max(120),
    neonProjectId: z.string().max(120).optional(),
    databaseName: z.string().min(2).max(80).default("neondb"),
    environment: z.string().default("production"),
    connectionSecretPlaintext: z.string().optional(),
  }),
  z.object({
    action: z.literal("record_deployment"),
    projectId: z.string().uuid(),
    clientId: z.string().uuid(),
    provider: z.string().default("vercel"),
    environment: z.enum(["development", "preview", "staging", "production"]).default("production"),
    commitSha: z.string().max(64).optional(),
    branch: z.string().max(80).default("main"),
    deploymentUrl: z.string().max(300).optional(),
    status: z.enum(["queued", "building", "ready", "failed", "cancelled"]).default("ready"),
  }),
]);

export async function GET() {
  try {
    await requireAdmin("infra.read");
    const data = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [projRows, domRows, hostRows, dbRows, depRows] = await Promise.all([
        tx.select().from(projects).orderBy(desc(projects.createdAt)),
        tx.select().from(domains).orderBy(domains.expiresAt),
        tx.select().from(hostingResources).orderBy(desc(hostingResources.createdAt)),
        tx.select().from(databaseResources).orderBy(desc(databaseResources.createdAt)),
        tx.select().from(deployments).orderBy(desc(deployments.deployedAt)),
      ]);
      return {
        projects: projRows,
        domains: domRows,
        hosting: hostRows,
        databases: dbRows,
        deployments: depRows,
      };
    });
    return jsonOk(data);
  } catch (err) {
    return handleApiError(err);
  }
}

export async function POST(req: Request) {
  try {
    await assertSameOriginRequest();
    const admin = await requireAdmin("infra.write");
    const body = infraActionSchema.parse(await req.json());

    if (body.action === "create_project") {
      const created = await withTenantContext({ bypassRls: true }, async (tx) => {
        const [p] = await tx
          .insert(projects)
          .values({
            clientId: body.clientId,
            slug: body.slug,
            nameEn: body.nameEn,
            nameAr: body.nameAr,
            descriptionEn: body.descriptionEn,
            descriptionAr: body.descriptionAr,
            projectType: body.projectType,
            industry: body.industry,
            githubRepo: body.githubRepo ?? null,
            prodUrl: body.prodUrl ?? null,
            technologies: body.technologies,
            isCaseStudyPublic: body.isCaseStudyPublic,
            status: "discovery",
          })
          .returning();
        return p;
      });
      await recordAuditLog({
        actorUserId: admin.userId,
        clientId: body.clientId,
        action: "project.created",
        resourceType: "project",
        resourceId: created.id,
      });
      revalidateTag("public-catalog");
      return jsonOk({ project: created }, 201);
    }

    if (body.action === "create_domain") {
      const created = await withTenantContext({ bypassRls: true }, async (tx) => {
        const [d] = await tx
          .insert(domains)
          .values({
            clientId: body.clientId,
            projectId: body.projectId ?? null,
            domainName: body.domainName.toLowerCase(),
            registrar: body.registrar,
            expiresAt: new Date(body.expiresAt),
            sslStatus: body.sslStatus,
            dnsNotes: body.dnsNotes ?? null,
          })
          .returning();
        return d;
      });
      await recordAuditLog({
        actorUserId: admin.userId,
        clientId: body.clientId,
        action: "domain.registered",
        resourceType: "domain",
        resourceId: created.id,
      });
      return jsonOk({ domain: created }, 201);
    }

    if (body.action === "create_hosting") {
      const created = await withTenantContext({ bypassRls: true }, async (tx) => {
        const [h] = await tx
          .insert(hostingResources)
          .values({
            clientId: body.clientId,
            projectId: body.projectId ?? null,
            provider: body.provider,
            planName: body.planName,
            productionUrl: body.productionUrl ?? null,
            vercelProjectId: body.vercelProjectId ?? null,
            environment: body.environment,
            monthlyCostMinor: body.monthlyCostMinor,
          })
          .returning();
        return h;
      });
      return jsonOk({ hosting: created }, 201);
    }

    if (body.action === "create_database") {
      const created = await withTenantContext({ bypassRls: true }, async (tx) => {
        let secretRefId: string | null = null;
        if (body.connectionSecretPlaintext) {
          const encryptedPayload = encryptSecret(body.connectionSecretPlaintext);
          const [sec] = await tx
            .insert(secretReferences)
            .values({
              clientId: body.clientId ?? null,
              label: `db:${body.identifier}`,
              provider: body.provider,
              encryptedPayload,
              maskedHint: maskSecret(body.connectionSecretPlaintext),
              createdByUserId: admin.userId,
            })
            .returning({ id: secretReferences.id });
          secretRefId = sec.id;
        }

        const [dbRes] = await tx
          .insert(databaseResources)
          .values({
            clientId: body.clientId ?? null,
            projectId: body.projectId ?? null,
            provider: body.provider,
            identifier: body.identifier,
            neonProjectId: body.neonProjectId ?? null,
            databaseName: body.databaseName,
            environment: body.environment,
            secretRefId,
            status: "provisioning",
          })
          .returning();

        await tx.insert(dbMonitoringConfigs).values({
          databaseResourceId: dbRes.id,
          clientId: body.clientId ?? null,
        });

        return dbRes;
      });

      await recordAuditLog({
        actorUserId: admin.userId,
        clientId: body.clientId ?? null,
        action: "database_resource.created",
        resourceType: "database_resource",
        resourceId: created.id,
      });

      return jsonOk({ database: created }, 201);
    }

    // record_deployment
    const dep = await withTenantContext({ bypassRls: true }, async (tx) => {
      const [row] = await tx
        .insert(deployments)
        .values({
          projectId: body.projectId,
          clientId: body.clientId,
          provider: body.provider,
          environment: body.environment,
          commitSha: body.commitSha ?? null,
          branch: body.branch,
          deploymentUrl: body.deploymentUrl ?? null,
          status: body.status,
        })
        .returning();
      return row;
    });

    return jsonOk({ deployment: dep }, 201);
  } catch (err) {
    return handleApiError(err);
  }
}
