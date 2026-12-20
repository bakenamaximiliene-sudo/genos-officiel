import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

// GENOS production backend: the application talks directly to its own Supabase project.
// No Lovable Cloud proxy, editor auth broker, or Lovable-managed session storage is used.
const SUPABASE_URL = "https://slajonfkgihscfdvwqyy.supabase.co";
const SUPABASE_PUBLISHABLE_KEY = "sb_publishable_qtNonaHRqRXLnXmKWFC2oQ_qlXn3kVh";

function createSupabaseClient() {
  return createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: typeof window !== "undefined" ? window.localStorage : undefined,
    },
  });
}

let _supabase: ReturnType<typeof createSupabaseClient> | undefined;
export const supabase = new Proxy({} as ReturnType<typeof createSupabaseClient>, {
  get(_, prop, receiver) {
    if (!_supabase) _supabase = createSupabaseClient();
    return Reflect.get(_supabase, prop, receiver);
  },
});
