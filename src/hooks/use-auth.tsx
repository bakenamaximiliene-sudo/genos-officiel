import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AuthState = { user: User | null; session: Session | null; loading: boolean; signOut: () => Promise<void> };
const AuthContext = createContext<AuthState>({ user: null, session: null, loading: true, signOut: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);\n  const [suspension, setSuspension] = useState<{ reason: string } | null>(null);
  const client = useQueryClient();
  const previousUser = useRef<string | null | undefined>(undefined);

  useEffect(() => {
    const apply = (next: Session | null) => {
      const nextId = next?.user.id ?? null;
      if (previousUser.current !== undefined && previousUser.current !== nextId) client.clear();
      previousUser.current = nextId;
      setSession(next);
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
