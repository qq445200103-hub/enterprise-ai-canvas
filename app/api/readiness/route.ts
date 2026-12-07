import { connection, NextResponse } from "next/server";

import { rejectRateLimitedRequest } from "@/lib/app/api-guard";
import {
  bossSummaryOwnerUserId,
  validateBossSummaryConfig,
} from "@/lib/app/boss-summary";
import { auditSafeError } from "@/lib/app/security";
import { createServiceClient } from "@/lib/supabase/service";

const REQUIRED_TABLES = ["projects", "generation_tasks", "project_assets"];
const REQUIRED_BUCKET = "project-images";

export async function GET(request: Request) {
  const route = "/api/readiness";
  const rateLimitError = rejectRateLimitedRequest(request, {
    route,
    scope: "readiness",
    limit: 30,
    windowMs: 60_000,
  });
  if (rateLimitError) return rateLimitError;

  await connection();

  const bossSummary = validateBossSummaryConfig();

  const env = {
    NEXT_PUBLIC_SUPABASE_URL: Boolean(process.env.NEXT_PUBLIC_SUPABASE_URL),
    NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY: Boolean(
      process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY,
    ),
    SUPABASE_SERVICE_ROLE_KEY: Boolean(process.env.SUPABASE_SERVICE_ROLE_KEY),
    CANVAS_ADMIN_LOGIN_ENABLED:
      process.env.CANVAS_ADMIN_LOGIN_ENABLED === "true",
    CANVAS_ADMIN_REQUIRED_ROLE: Boolean(
      process.env.CANVAS_ADMIN_REQUIRED_ROLE?.trim(),
    ),
    KIE_API_KEY: Boolean(process.env.KIE_API_KEY),
    KIE_CALLBACK_SECRET: Boolean(
      process.env.KIE_CALLBACK_SECRET &&
        process.env.KIE_CALLBACK_SECRET.length >= 32,
    ),
    BOSS_SUMMARY_HMAC_SECRET: bossSummary.secretConfigured,
    BOSS_SUMMARY_OWNER_USER_ID: bossSummary.ownerConfigured,
    BOSS_PREVIEW_ALLOWED_ORIGINS: bossSummary.originsConfigured,
    ALLOW_INSECURE_BOSS_PREVIEW: bossSummary.insecurePolicyValid,
  };

  const missingEnv = Object.entries(env)
    .filter(([, exists]) => !exists)
    .map(([key]) => key);

  let database: {
    checked: boolean;
    ok: boolean;
    message: string;
    tables: Record<string, boolean>;
  } = {
    checked: false,
    ok: false,
    message: "SUPABASE_SERVICE_ROLE_KEY is required for database readiness check",
    tables: {},
  };

  let storage: {
    checked: boolean;
    ok: boolean;
    message: string;
    buckets: Record<string, boolean>;
  } = {
    checked: false,
    ok: false,
    message: "SUPABASE_SERVICE_ROLE_KEY is required for storage readiness check",
    buckets: {},
  };

  let authentication: {
    checked: boolean;
    ok: boolean;
    message: string;
    requiredAdminRoleAvailable: boolean;
    bossSummaryOwnerAvailable: boolean;
    bossSummaryOwnerHasRequiredRole: boolean;
  } = {
    checked: false,
    ok: false,
    message: "Supabase service configuration is required for auth readiness",
    requiredAdminRoleAvailable: false,
    bossSummaryOwnerAvailable: false,
    bossSummaryOwnerHasRequiredRole: false,
  };

  if (process.env.SUPABASE_SERVICE_ROLE_KEY) {
    try {
      const supabase = createServiceClient();
      const requiredAdminRole = process.env.CANVAS_ADMIN_REQUIRED_ROLE?.trim();
      const ownerUserId = bossSummaryOwnerUserId();
      const { data: authUsers, error: authError } =
        await supabase.auth.admin.listUsers({ page: 1, perPage: 1_000 });
      const requiredAdminRoleAvailable = Boolean(
        requiredAdminRole &&
          authUsers?.users.some(
            (user) => user.app_metadata?.role === requiredAdminRole,
          ),
      );
      const ownerUser = ownerUserId
        ? authUsers?.users.find((user) => user.id === ownerUserId)
        : null;
      const bossSummaryOwnerAvailable = Boolean(ownerUser);
      const bossSummaryOwnerHasRequiredRole = Boolean(
        ownerUser && requiredAdminRole && ownerUser.app_metadata?.role === requiredAdminRole,
      );

      authentication = {
        checked: true,
        ok:
          !authError &&
          requiredAdminRoleAvailable &&
          bossSummaryOwnerAvailable &&
          bossSummaryOwnerHasRequiredRole,
        message: authError
          ? "Supabase Auth is unavailable"
          : !requiredAdminRoleAvailable
            ? "no Supabase user has the required administrator role"
            : !bossSummaryOwnerAvailable
              ? "boss summary owner is unavailable"
              : bossSummaryOwnerHasRequiredRole
                ? "required administrator and boss summary owner are available"
                : "boss summary owner does not have the required role",
        requiredAdminRoleAvailable,
        bossSummaryOwnerAvailable,
        bossSummaryOwnerHasRequiredRole,
      };

      const tableResults = await Promise.all(
        REQUIRED_TABLES.map(async (table) => {
          const { error } = await supabase.from(table).select("id").limit(1);
          return [table, !error] as const;
        }),
      );

      const tables = Object.fromEntries(
        tableResults.map(([table, reachable]) => [table, reachable]),
      );
      database = {
        checked: true,
        ok: Object.values(tables).every(Boolean),
        message: Object.values(tables).every(Boolean)
          ? "required tables are reachable"
          : "one or more required tables are unavailable",
        tables,
      };

      const { data: bucket, error: bucketError } =
        await supabase.storage.getBucket(REQUIRED_BUCKET);

      storage = {
        checked: true,
        ok: Boolean(bucket && !bucketError),
        message: bucketError
          ? "required storage bucket is unavailable"
          : `${REQUIRED_BUCKET} bucket is reachable`,
        buckets: {
          [REQUIRED_BUCKET]: Boolean(bucket && !bucketError),
        },
      };
    } catch (error) {
      auditSafeError("readiness_check", error, { route });
      database = {
        checked: true,
        ok: false,
        message: "database readiness check failed",
        tables: {},
      };
      storage = {
        checked: true,
        ok: false,
        message: "storage readiness check failed",
        buckets: {},
      };
      authentication = {
        checked: true,
        ok: false,
        message: "Supabase Auth readiness check failed",
        requiredAdminRoleAvailable: false,
        bossSummaryOwnerAvailable: false,
        bossSummaryOwnerHasRequiredRole: false,
      };
    }
  }

  const ok =
    missingEnv.length === 0 &&
    authentication.ok &&
    database.ok &&
    storage.ok &&
    bossSummary.ok;

  return NextResponse.json({
    ok,
    env,
    missingEnv,
    bossSummary: {
      ok: bossSummary.ok,
      productionSafe: bossSummary.productionSafe,
      missing: bossSummary.missing,
    },
    authentication,
    database,
    storage,
  });
}
