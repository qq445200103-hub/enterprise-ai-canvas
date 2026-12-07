import { createClient as createSupabaseClient } from "@supabase/supabase-js";
import type { User } from "@supabase/supabase-js";

import { isConfiguredAdminUser } from "@/lib/app/security";
import { createClient } from "@/lib/supabase/server";

export function isAdminLoginEnabled() {
  return process.env.CANVAS_ADMIN_LOGIN_ENABLED === "true";
}

export function isAdminUser(user: User | null | undefined) {
  return isConfiguredAdminUser(user);
}

export async function requireUser(request?: Request) {
  const bearerToken = request?.headers
    .get("authorization")
    ?.match(/^Bearer\s+(.+)$/i)?.[1];

  if (bearerToken) {
    const supabaseUrl = process.env.NEXT_PUBLIC_SUPABASE_URL;
    const publishableKey = process.env.NEXT_PUBLIC_SUPABASE_PUBLISHABLE_KEY;

    if (!supabaseUrl || !publishableKey) {
      throw new Error("Supabase authentication is not configured");
    }

    const supabase = createSupabaseClient(supabaseUrl, publishableKey, {
      auth: {
        autoRefreshToken: false,
        persistSession: false,
      },
      global: {
        headers: {
          Authorization: `Bearer ${bearerToken}`,
        },
      },
    });
    const { data, error } = await supabase.auth.getUser(bearerToken);

    if (error || !data.user || !isAdminUser(data.user)) {
      return { supabase, user: null, userId: null };
    }

    return { supabase, user: data.user, userId: data.user.id };
  }

  const supabase = await createClient();
  // getUser verifies the session with Supabase Auth. Do not trust an unsigned
  // local cookie or a caller-provided user id.
  const { data, error } = await supabase.auth.getUser();

  if (error || !data.user || !isAdminUser(data.user)) {
    return { supabase, user: null, userId: null };
  }

  return { supabase, user: data.user, userId: data.user.id };
}
