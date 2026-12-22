import { createContext, useContext, useEffect, useRef, useState, type ReactNode } from "react";
import { useQueryClient } from "@tanstack/react-query";
import type { Session, User } from "@supabase/supabase-js";
import { supabase } from "@/integrations/supabase/client";

type AuthState = { user: User | null; session: Session | null; loading: boolean; signOut: () => Promise<void> };
const AuthContext = createContext<AuthState>({ user: null, session: null, loading: true, signOut: async () => {} });

export function AuthProvider({ children }: { children: ReactNode }) {
  const [session, setSession] = useState<Session | null>(null);
  const [loading, setLoading] = useState(true);
  const [suspension, setSuspension] = useState<{ reason: string } | null>(null);
  const [appealName, setAppealName] = useState("");
  const [appealAge, setAppealAge] = useState("");
  const [appealReason, setAppealReason] = useState("");
  const [appealDetails, setAppealDetails] = useState("");
  const [appealStatus, setAppealStatus] = useState<string | null>(null);
  const [appealBusy, setAppealBusy] = useState(false);
  const [appealError, setAppealError] = useState("");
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
          if (data?.status === "suspended") {
            setSuspension({ reason: data.suspension_reason?.trim() || "Votre compte a été suspendu par l’administration GENOS." });
            void (supabase as any).from("account_appeals").select("status,payment_status,admin_response").eq("user_id", next.user.id).order("created_at", { ascending: false }).limit(1).maybeSingle().then(({ data: appeal }: { data: { status: string; payment_status: string; admin_response?: string | null } | null }) => { if (appeal) setAppealStatus(appeal.status === "pending" ? "Votre demande est en cours d’examen." : appeal.status === "approved" ? "Votre appel a été accepté. Reconnectez-vous pour vérifier votre accès." : `Votre appel a été refusé.${appeal.admin_response ? " Motif : " + appeal.admin_response : ""}`); });
          }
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
          <p className="mt-4 text-xs text-slate-400">Vos publications, y compris celles de Movie Box, ne sont plus visibles pendant la suspension. Vous pouvez envoyer une demande de recours.</p>
          {appealStatus ? <div className="mt-4 rounded-xl border border-violet-400/30 bg-violet-500/10 p-3 text-sm text-violet-100">{appealStatus}</div> : <form className="mt-5 space-y-3" onSubmit={async (event) => { event.preventDefault(); setAppealError(""); if (!session?.user.id) return; setAppealBusy(true); const { error } = await (supabase as any).from("account_appeals").insert({ user_id: session.user.id, full_name: appealName.trim(), age: Number(appealAge), appeal_reason: appealReason.trim(), additional_details: appealDetails.trim() || null, fee_amount: 0.70, payment_provider: null, payment_status: "pending_configuration" }); setAppealBusy(false); if (error) setAppealError("Impossible d’envoyer le recours. Vérifiez les informations puis réessayez."); else setAppealStatus("Votre recours est enregistré. Les frais de 0,70 € sont affichés, mais le paiement n’est pas encore configuré. GENOS vous informera après examen."); }}>
            <h2 className="text-sm font-bold text-white">Faire appel et vérifier mon identité</h2>
            <label className="block text-xs text-slate-300">Nom complet<input required minLength={2} maxLength={160} value={appealName} onChange={(e) => setAppealName(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-black/30 px-3 text-sm text-white" /></label>
            <label className="block text-xs text-slate-300">Âge<input required type="number" min={13} max={120} value={appealAge} onChange={(e) => setAppealAge(e.target.value)} className="mt-1 h-10 w-full rounded-lg border border-white/15 bg-black/30 px-3 text-sm text-white" /></label>
            <label className="block text-xs text-slate-300">Pourquoi contestez-vous la suspension ?<textarea required minLength={10} maxLength={3000} value={appealReason} onChange={(e) => setAppealReason(e.target.value)} rows={3} className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 p-3 text-sm text-white" /></label>
            <label className="block text-xs text-slate-300">Informations complémentaires (facultatif)<textarea maxLength={3000} value={appealDetails} onChange={(e) => setAppealDetails(e.target.value)} rows={2} className="mt-1 w-full rounded-lg border border-white/15 bg-black/30 p-3 text-sm text-white" /></label>
            <p className="text-xs text-slate-400">Frais de recours : 0,70 €. Moyen de paiement non configuré pour le moment : aucun débit ne sera effectué.</p>
            {appealError && <p role="alert" className="text-xs text-red-300">{appealError}</p>}
            <button disabled={appealBusy} className="h-11 w-full rounded-xl bg-violet-600 font-bold text-white disabled:opacity-50">{appealBusy ? "Envoi…" : "Envoyer mon recours"}</button>
          </form>}
          <button type="button" onClick={() => void supabase.auth.signOut()} className="mt-4 h-11 w-full rounded-xl border border-white/15 font-bold text-white hover:bg-white/5">Me déconnecter</button>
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
