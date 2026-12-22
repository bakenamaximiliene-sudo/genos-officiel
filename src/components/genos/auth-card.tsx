import { useState, type FormEvent, type ReactNode } from "react";
import { Link, useNavigate } from "@tanstack/react-router";
import { LoaderCircle } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";
import { Logo } from "@/components/genos/ui";

// Always return production users to the published GENOS domain, never to a Lovable preview or localhost.
const GENOS_AUTH_REDIRECT = "https://genos-officiel.lovable.app/auth/callback";
const GENOS_ADMIN_EMAIL = "billongekengjosephmariedevaleu@gmail.com";
const GENOS_ADMIN_SESSION_MODE_KEY = "genos_admin_session_mode";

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
  const [busy, setBusy] = useState<"google" | "apple" | null>(null);

  const go = async (provider: "google" | "apple") => {
    setErr("");
    setBusy(provider);
    try {
      const { error } = await supabase.auth.signInWithOAuth({
        provider,
        options: { redirectTo: GENOS_AUTH_REDIRECT },
      });
      if (error) {
        setErr(provider === "apple"
          ? "Connexion Apple indisponible. Le fournisseur Apple doit être activé dans Supabase."
          : "Connexion Google indisponible. Vérifiez la configuration Google dans Supabase.");
        setBusy(null);
      }
    } catch {
      setErr("Connexion indisponible pour le moment. Réessayez ou utilisez votre adresse e-mail.");
      setBusy(null);
    }
  };

  const btn = "flex h-11 w-full items-center justify-center gap-2 rounded-xl border border-white/10 bg-white/[.04] text-sm text-zinc-100 hover:bg-white/[.08] disabled:opacity-60";
  return (
    <div className="space-y-2">
      <button type="button" disabled={busy !== null} className={btn} onClick={() => void go("google")}>
        {busy === "google" ? <LoaderCircle size={15} className="animate-spin" /> : <span className="font-semibold">G</span>}
        Continuer avec Google
      </button>
      <button type="button" disabled={busy !== null} className={btn} onClick={() => void go("apple")}>
        {busy === "apple" ? <LoaderCircle size={15} className="animate-spin" /> : <span className="text-base">●</span>}
        Continuer avec Apple
      </button>
      {err && <p className="text-xs text-red-300" role="alert">{err}</p>}
      <div className="flex items-center gap-3 py-2 text-[11px] text-zinc-500"><span className="h-px flex-1 bg-white/10" />ou avec e-mail<span className="h-px flex-1 bg-white/10" /></div>
    </div>
  );
}

export function EmailAuthForm({ mode }: { mode: "sign-in" | "sign-up" }) {
  const navigate = useNavigate();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [rememberAdmin, setRememberAdmin] = useState(true);
  const isAdminLogin = mode === "sign-in" && email.trim().toLowerCase() === GENOS_ADMIN_EMAIL;
  const [age, setAge] = useState("");
  const [country, setCountry] = useState("");
  const [gender, setGender] = useState<"male" | "female" | "">("");
  const [adConsent, setAdConsent] = useState(false);
  const [acceptedTerms, setAcceptedTerms] = useState(false);
  const [submitted, setSubmitted] = useState(false);
  const [resending, setResending] = useState(false);
  const [resendMessage, setResendMessage] = useState("");
  const [step, setStep] = useState(0);
  const [busy, setBusy] = useState(false);
  const [msg, setMsg] = useState<{ ok: boolean; text: string } | null>(null);

  async function submit(e: FormEvent) {
    e.preventDefault();
    setMsg(null);
    if (mode === "sign-up" && step < 3) {
      if (step === 0 && (!email.trim() || password.length < 8)) {
        setMsg({ ok: false, text: "Saisissez un e-mail valide et un mot de passe de 8 caractères minimum." });
        return;
      }
      if (step === 1 && (!Number.isInteger(Number(age)) || Number(age) < 13 || Number(age) > 120)) {
        setMsg({ ok: false, text: "Indiquez un âge valide (13 ans minimum)." });
        return;
      }
      if (step === 2 && country.trim().length < 2) {
        setMsg({ ok: false, text: "Sélectionnez ou saisissez votre pays." });
        return;
      }
      setStep((value) => value + 1);
      return;
    }

    setBusy(true);
    try {
    if (mode === "sign-in") {
      if (typeof window !== "undefined") {
        window.localStorage.setItem(GENOS_ADMIN_SESSION_MODE_KEY, isAdminLogin && !rememberAdmin ? "session" : "persistent");
        if (isAdminLogin) {
          const authKey = "sb-slajonfkgihscfdvwqyy-auth-token";
          window.localStorage.removeItem(authKey);
          window.sessionStorage.removeItem(authKey);
        }
      }
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      setBusy(false);
      if (error) return setMsg({ ok: false, text: error.message.includes("confirm") ? "Confirmez d’abord votre e-mail via le lien reçu." : "E-mail ou mot de passe incorrect." });
      void navigate({ to: "/profile" });
    } else {
      if (!acceptedTerms) {
        setBusy(false);
        setMsg({ ok: false, text: "Vous devez accepter les Conditions d’utilisation et la Politique de confidentialité pour créer un compte." });
        return;
      }
      if (!gender) {
        setBusy(false);
        setMsg({ ok: false, text: "Choisissez votre genre pour terminer l’inscription." });
        return;
      }
      const { error } = await supabase.auth.signUp({
        email: email.trim(),
        password,
        options: {
          emailRedirectTo: GENOS_AUTH_REDIRECT,
          data: { terms_accepted: true, terms_version: "1.1", terms_accepted_at: new Date().toISOString(), privacy_policy_version: "1.1", privacy_policy_accepted_at: new Date().toISOString(), age: Number(age), country: country.trim(), gender, ad_personalization_consent: adConsent },
        },
      });
      setBusy(false);
      if (error) return setMsg({ ok: false, text: error.message });
      setSubmitted(true);
      setResendMessage("");
      setMsg({ ok: true, text: adConsent ? "Inscription envoyée. Vérifiez votre e-mail. Vos informations sont enregistrées une seule fois." : "Inscription envoyée. Vérifiez votre e-mail. Vos informations sont enregistrées une seule fois. Les publicités resteront non personnalisées." });
    }
    } catch {
      setBusy(false);
      setMsg({ ok: false, text: "Le service d'inscription est momentanément indisponible. Vérifiez votre connexion puis réessayez." });
    }
  }

  const stepTitles = ["Vos identifiants", "Quel âge avez-vous ?", "Dans quel pays vivez-vous ?", "Quel est votre genre ?"];
  const stepDescriptions = [
    "Commencez par votre adresse e-mail et votre mot de passe.",
    "Cette information permet de proposer des publicités adaptées à votre tranche d’âge.",
    "Votre pays aide à afficher les campagnes correspondant à votre région.",
    "Choisissez une réponse pour finaliser votre inscription.",
  ];

  return (
    <>
      <SocialButtons />
      {mode === "sign-up" && (
        <div className="mb-5">
          <div className="mb-2 flex items-center justify-between text-[11px] text-zinc-400"><span>Étape {step + 1} sur 4</span><span>{Math.round(((step + 1) / 4) * 100)} %</span></div>
          <div className="h-1.5 overflow-hidden rounded-full bg-white/10"><div className="h-full rounded-full bg-violet-400 transition-all" style={{ width: `${((step + 1) / 4) * 100}%` }} /></div>
        </div>
      )}
      <form onSubmit={submit} className="space-y-4">
        {mode === "sign-in" || step === 0 ? (
          <>
            <div className="mb-2"><h2 className="text-sm font-semibold text-white">{mode === "sign-up" ? stepTitles[0] : "Bienvenue sur GENOS"}</h2>{mode === "sign-up" && <p className="mt-1 text-xs text-zinc-400">{stepDescriptions[0]}</p>}</div>
            <label className="block"><span className="mb-2 block text-xs font-medium text-zinc-300">E-mail</span><input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="genos-input" autoComplete="email" /></label>
            <label className="block"><span className="mb-2 block text-xs font-medium text-zinc-300">Mot de passe</span><input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="genos-input" autoComplete={mode === "sign-in" ? "current-password" : "new-password"} /></label>
            {isAdminLogin && <label className="flex cursor-pointer items-center gap-2 rounded-xl border border-violet-400/20 bg-violet-500/[.06] p-3 text-xs text-zinc-200"><input type="checkbox" checked={rememberAdmin} onChange={(e) => setRememberAdmin(e.target.checked)} className="accent-violet-500" /><span><span className="block font-semibold">Se souvenir de moi</span><span className="mt-0.5 block text-zinc-400">Garder ma session administrateur sur cet appareil.</span></span></label>}
          </>
        ) : step === 1 ? (
          <div className="space-y-3"><h2 className="text-sm font-semibold text-white">{stepTitles[1]}</h2><p className="text-xs text-zinc-400">{stepDescriptions[1]}</p><label className="block"><span className="mb-2 block text-xs font-medium text-zinc-300">Votre âge</span><input type="number" required min={13} max={120} value={age} onChange={(e) => setAge(e.target.value)} className="genos-input" placeholder="Ex. 24" inputMode="numeric" /></label></div>
        ) : step === 2 ? (
          <div className="space-y-3"><h2 className="text-sm font-semibold text-white">{stepTitles[2]}</h2><p className="text-xs text-zinc-400">{stepDescriptions[2]}</p><label className="block"><span className="mb-2 block text-xs font-medium text-zinc-300">Pays</span><input required minLength={2} maxLength={80} value={country} onChange={(e) => setCountry(e.target.value)} className="genos-input" placeholder="Ex. Cameroun" autoComplete="country-name" /></label></div>
        ) : (
          <div className="space-y-3"><h2 className="text-sm font-semibold text-white">{stepTitles[3]}</h2><p className="text-xs text-zinc-400">{stepDescriptions[3]}</p><div className="grid grid-cols-2 gap-3"><button type="button" onClick={() => setGender("male")} aria-pressed={gender === "male"} className={`rounded-xl border px-4 py-4 text-sm font-medium transition ${gender === "male" ? "border-violet-400 bg-violet-500/15 text-white" : "border-white/10 bg-white/[.03] text-zinc-300"}`}>Homme</button><button type="button" onClick={() => setGender("female")} aria-pressed={gender === "female"} className={`rounded-xl border px-4 py-4 text-sm font-medium transition ${gender === "female" ? "border-violet-400 bg-violet-500/15 text-white" : "border-white/10 bg-white/[.03] text-zinc-300"}`}>Femme</button></div><label className="mt-4 flex items-start gap-2 rounded-xl border border-white/10 p-3 text-xs leading-5 text-zinc-300"><input type="checkbox" required checked={acceptedTerms} onChange={e => setAcceptedTerms(e.target.checked)} className="mt-1 accent-violet-500" /><span>J’accepte les <Link to="/conditions" target="_blank" className="text-violet-300 underline">Conditions d’utilisation</Link> et la <Link to="/confidentialite" target="_blank" className="text-violet-300 underline">Politique de confidentialité</Link> de GENOS.</span></label><label className="mt-3 flex items-start gap-2 rounded-xl border border-white/10 p-3 text-xs leading-5 text-zinc-300"><input type="checkbox" checked={adConsent} onChange={e => setAdConsent(e.target.checked)} className="mt-1 accent-violet-500" /><span>J’accepte que mon âge, mon pays et mon genre servent à personnaliser les publicités. Sans cet accord, je peux quand même créer mon compte et recevrai des publicités non personnalisées.</span></label></div>
        )}
        {msg && <p className={`text-xs ${msg.ok ? "text-violet-200" : "text-red-300"}`} role="status">{msg.text}</p>}
        {mode === "sign-up" && submitted && (
        <div className="space-y-2 rounded-xl border border-violet-300/15 bg-violet-400/[.05] p-3">
          <p className="text-xs text-zinc-300">Vous n’avez pas reçu le message de confirmation ? Vérifiez aussi vos courriers indésirables.</p>
          <button type="button" disabled={resending} onClick={async () => {
            setResending(true); setResendMessage("");
            const { error } = await supabase.auth.resend({ type: "signup", email: email.trim(), options: { emailRedirectTo: GENOS_AUTH_REDIRECT } });
            setResendMessage(error ? "Impossible de renvoyer le lien pour le moment. Patientez avant de réessayer." : "Nouveau lien envoyé. Consultez votre boîte e-mail.");
            setResending(false);
          }} className="text-xs font-semibold text-violet-300 underline disabled:opacity-50">{resending ? "Envoi en cours…" : "Renvoyer l’e-mail de vérification"}</button>
          {resendMessage && <p className="text-xs text-violet-200" role="status">{resendMessage}</p>}
        </div>
      )}
      <div className="flex gap-2">
          {mode === "sign-up" && step > 0 && <button type="button" disabled={busy} onClick={() => { setMsg(null); setStep((value) => value - 1); }} className="h-11 flex-1 rounded-xl border border-white/10 text-sm text-zinc-200 hover:bg-white/[.05]">Retour</button>}
          <button disabled={busy || submitted} className="purple-button flex h-11 flex-1 items-center justify-center gap-2 rounded-xl text-sm font-semibold disabled:opacity-60">{busy && <LoaderCircle size={15} className="animate-spin" />}{mode === "sign-in" ? "Se connecter" : submitted ? "E-mail à confirmer" : step < 3 ? "Continuer" : "Créer mon compte"}</button>
        </div>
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
