import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { LoaderCircle } from "lucide-react";
import { LovableMark } from "@lovable.dev/cloud-auth-js/react";
import { supabase } from "@/integrations/supabase/client";
import { lovable } from "@/integrations/lovable/index";
import { Logo } from "@/components/genos/ui";

export function AuthFrame({ title, subtitle, children }: { title: string; subtitle: string; children: ReactNode }) {
  return (
    <div className="hero-glow flex min-h-[100dvh] items-center justify-center px-4 py-12">
      <div className="w-full max-w-[440px]">
        <div className="mb-7 flex justify-center"><Logo /></div>
        <div className="rounded-2xl border border-white/10 bg-[#11111B] p-7">
          <h1 className="text-lg font-semibold text-white">{title}</h1>
          <p className="mt-1 text-sm text-zinc-400">{subtitle}</p>
          <div className="mt-6">{children}</div>
        </div>
      </div>
    </div>
  );
}

function SocialButtons() {
  const [err, setErr] = useState("");
  const go = async (provider: "google" | "lovable") => {
    setErr("");
    const r = await lovable.auth.signInWithOAuth(provider, { redirect_uri: window.location.origin });
    if (r.error) setErr("Connexion impossible pour le moment.");
  };
  const btn = "flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[.04] text-sm text-zinc-100 hover:bg-white/[.08]";
  return (
    <div className="space-y-2">
      <button type="button" className={btn} onClick={() => void go("google")}>Continuer avec Google</button>
      <button type="button" className={btn} onClick={() => void go("lovable")}><LovableMark />Continuer avec Lovable</button>
      {err && <p className="text-xs text-red-300">{err}</p>}
      <div className="flex items-center gap-3 py-2 text-[11px] text-zinc-500"><span className="h-px flex-1 bg-white/10" />ou<span className="h-px flex-1 bg-white/10" /></div>
    </div>
  );
}

export function EmailAuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setMsg(null);
    if (mode === "sign-in") {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return setMsg({ ok: false, text: error.message.includes("confirm") ? "Confirmez d’abord votre e-mail via le lien reçu." : "E-mail ou mot de passe incorrect." });
      void navigate({ to: "/profile" });
    } else {
      const { error } = await supabase.auth.signUp({ email, password, options: { emailRedirectTo: `${window.location.origin}/profile` } });
      setBusy(false);
      if (error) return setMsg({ ok: false, text: error.message });
      setMsg({ ok: true, text: "Vérifiez votre boîte mail : cliquez sur le lien pour confirmer votre adresse." });
    }
  }

  return (
    <>
      <SocialButtons />
      <form onSubmit={submit} className="space-y-4">
        <label className="block"><span className="mb-2 block text-xs font-medium text-zinc-300">E-mail</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="genos-input" autoComplete="email" /></label>
        <label className="block"><span className="mb-2 block text-xs font-medium text-zinc-300">Mot de passe</span><input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="genos-input" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} /></label>
        {msg && <p className={`text-xs ${msg.ok ? "text-violet-200" : "text-red-300"}`} role="status">{msg.text}</p>}
        <button disabled={busy} className="purple-button flex h-11 w-full items-center justify-center gap-2 rounded-xl text-sm font-semibold disabled:opacity-60">{busy && <LoaderCircle size={15} className="animate-spin" />}{mode === "sign-in" ? "Se connecter" : "Créer mon compte"}</button>
      </form>
      <div className="mt-5 space-y-2 text-center text-xs text-zinc-400">
        {mode === "sign-in" ? (
          <>
            <p>Pas encore de compte ? <Link to="/sign-up" className="text-violet-300 hover:text-violet-200">Créer un compte</Link></p>
            <p><Link to="/forgot-password" className="text-violet-300 hover:text-violet-200">Mot de passe oublié ?</Link></p>
          </>
        ) : <p>Déjà inscrit·e ? <Link to="/sign-in" className="text-violet-300 hover:text-violet-200">Se connecter</Link></p>}
      </div>
    </>
  );
}
