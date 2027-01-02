import { createClient } from "@supabase/supabase-js";

/**
 * Server-only bridge to GENOS BUSINESS.
 *
 * Authenticate the caller's access token against GENOS PRIMARY first.
 * Only then return a privileged client for the isolated business project.
 * Never import this module from browser components or expose its secret key.
 */
export async function getGenosBusinessContext(accessToken: string) {
  if (!accessToken || typeof accessToken !== "string") {
    throw new Error("Authentification GENOS requise.");
  }

  const primaryUrl = process.env.SUPABASE_URL;
  const primaryKey = process.env.SUPABASE_PUBLISHABLE_KEY;
  const businessUrl = process.env.GENOS_BUSINESS_URL;
  const businessSecret = process.env.GENOS_BUSINESS_SECRET_KEY;

  const missing = [
    !primaryUrl && "SUPABASE_URL",
    !primaryKey && "SUPABASE_PUBLISHABLE_KEY",
    !businessUrl && "GENOS_BUSINESS_URL",
    !businessSecret && "GENOS_BUSINESS_SECRET_KEY",
  ].filter(Boolean);

  if (missing.length) {
    throw new Error(`Configuration serveur manquante : ${missing.join(", ")}`);
  }

  const primary = createClient(primaryUrl!, primaryKey!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });
  const { data, error } = await primary.auth.getUser(accessToken);
  if (error || !data.user) {
    throw new Error("Session GENOS invalide ou expirée.");
  }

  const business = createClient(businessUrl!, businessSecret!, {
    auth: { persistSession: false, autoRefreshToken: false },
  });

  return { business, userId: data.user.id };
}

/** Helper for server handlers: obtain the Bearer token from a Request. */
export async function getGenosBusinessContextFromRequest(request: Request) {
  const authorization = request.headers.get("authorization") ?? "";
  const match = authorization.match(/^Bearer\s+(.+)$/i);
  if (!match) throw new Error("Jeton d'authentification manquant.");
  return getGenosBusinessContext(match[1]);
}
