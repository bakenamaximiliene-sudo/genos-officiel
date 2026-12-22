import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AuthState = { user: User | null; session: Session | null; loading: boolean; signOut: () => Promise<void> };
const AuthContext = createContext<AuthState>({ user: null, session: null, loading: true, signOut: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [suspension, setSuspension] = useState<{ reason: string } | null>(null);\n  const [suspension, setSuspension] = useState<{ reason: string } | null>(null);
  const client = useQueryClient();
  const previousUser = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const apply = (next: Session | null) => {
      const nextId = next?.user.id ?? null;
      if (previousUser.current !== undefined && previousUser.current !== nextId) client.clear();
      previousUser.current = nextId;
      setSession(next);
      setSuspension(null);
      if (next?.user.id) {
        void (supabase as any).from("profiles").select("status,suspension_reason").eq("user_id", next.user.id).maybeSingle().then(({ data }: { data: { status?: string; suspension_reason?: string | null } | null }) => {
          if (data?.status === "suspended") setSuspension({ reason: data.suspension_reason?.trim() || "Votre compte a été suspendu par l’administration GENOS." });
        });
      }
      setLoading(false);
    };
    const { data } = supabase.auth.onAuthStateChange((_event, next) => apply(next));
    void supabase.auth.getSession().then(({ data: d }) => apply(d.session));
    return () => data.subscription.unsubscribe();
  }, [client]);

  return (
    <AuthContext.Provider
      value={{ user: session?.user ?? null, session, loading, signOut: async () => { await supabase.auth.signOut(); } }}
    >
      {children}
      {suspension && <div role="alertdialog" aria-modal="true" aria-labelledby="genos-suspension-title" className="fixed inset-0 z-[99999] grid place-items-center bg-[#05040a] p-5 text-white">
        <section className="w-full max-w-md rounded-3xl border border-red-400/30 bg-[#15111d] p-6 shadow-2xl">
          <div className="mb-4 grid h-12 w-12 place-items-center rounded-2xl bg-red-500/15 text-red-300"><span className="text-2xl">!</span></div>
          <h1 id="genos-suspension-title" className="text-xl font-extrabold">Compte suspendu</h1>
          <p className="mt-2 text-sm leading-6 text-slate-300">Votre compte GENOS est temporairement suspendu. Voici le motif communiqué par l’administration :</p>
          <div className="mt-4 rounded-xl border border-white/10 bg-black/30 p-4 text-sm leading-6 text-white">{suspension.reason}</div>
          <p className="mt-4 text-xs text-slate-400">Vos publications, y compris celles de Movie Box, ne sont plus visibles pendant la suspension. Contactez l’administration GENOS si vous souhaitez contester cette décision.</p>
          <button type="button" onClick={() => void supabase.auth.signOut()} className="mt-6 h-11 w-full rounded-xl bg-violet-600 font-bold text-white hover:bg-violet-500">Me déconnecter</button>
        </section>
      </div>}
    </AuthContext.Provider>
  );
}

export const useAuth = () => useContext(AuthContext);

export function SignedIn({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  return !loading && user ? <>{children}</> : null;
}
export function SignedOut({ children }: { children: ReactNode }) {
  const { user, loading } = useAuth();
  return !loading && !user ? <>{children}</> : null;
}
