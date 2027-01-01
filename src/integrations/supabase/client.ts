import { createClient } from "@supabase/supabase-js";
import type { Database } from "./types";

// GENOS production backend: the application talks directly to its own Supabase project.
// No Lovable Cloud proxy, editor auth broker, or Lovable-managed session storage is used.
const SUPABASE_URL =
  import.meta.env.VITE_SUPABASE_URL || "https://qbycuwvdjxezabkgkdka.supabase.co";
const SUPABASE_PUBLISHABLE_KEY =
  import.meta.env.VITE_SUPABASE_PUBLISHABLE_KEY || "sb_publishable_b91pm_Br-ulbRHVBf2lC3A_C4FQyutq";

const ADMIN_SESSION_MODE_KEY = "genos_admin_session_mode";

function createSupabaseClient() {
  const authStorage = typeof window === "undefined" ? undefined : {
    getItem: (key: string) => {
      const persistent = window.localStorage.getItem(ADMIN_SESSION_MODE_KEY) !== "session";
      return (persistent ? window.localStorage : window.sessionStorage).getItem(key);
    },
    setItem: (key: string, value: string) => {
      const persistent = window.localStorage.getItem(ADMIN_SESSION_MODE_KEY) !== "session";
      (persistent ? window.localStorage : window.sessionStorage).setItem(key, value);
    },
    removeItem: (key: string) => {
      window.localStorage.removeItem(key);
      window.sessionStorage.removeItem(key);
    },
  };

  return createClient<Database>(SUPABASE_URL, SUPABASE_PUBLISHABLE_KEY, {
    auth: {
      persistSession: true,
      autoRefreshToken: true,
      detectSessionInUrl: true,
      storage: authStorage,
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
