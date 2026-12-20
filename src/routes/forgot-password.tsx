import { useState, type FormEvent } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AuthFrame } from "@/components/genos/auth-card";
import { seo } from "@/components/genos/ui";

const GENOS_AUTH_REDIRECT = "https://genos-officiel.lovable.app/reset-password";

export const Route = createFileRoute("/forgot-password")({
  head: () => seo("Mot de passe oublié — GENOS", "Recevez un lien pour choisir un nouveau mot de passe."),
  component: Forgot,
});

function Forgot() {
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  async function submit(e: FormEvent) {
    e.preventDefault();
    setBusy(true); setError("");
    const { error: requestError } = await supabase.auth.resetPasswordForEmail(email.trim(), { redirectTo: GENOS_AUTH_REDIRECT });
    setBusy(false);
    if (requestError) { setError("Impossible d’envoyer le lien. Vérifiez l’adresse et réessayez dans un instant."); return; }
    setSent(true);
  }
  return (
    <AuthFrame title="Mot de passe oublié" subtitle="Nous vous enverrons un lien pour en choisir un nouveau.">
      {sent ? <p className="text-sm text-violet-200">Si un compte existe pour cette adresse, un e-mail vient d’être envoyé.</p> : (
        <form onSubmit={submit} className="space-y-4">
          <input type="email" required value={email} onChange={(e) => setEmail(e.target.value)} className="genos-input" placeholder="vous@exemple.com" />
          {error && <p className="text-xs text-red-300" role="alert">{error}</p>}
          <button disabled={busy} className="purple-button h-11 w-full rounded-xl text-sm font-semibold disabled:opacity-60">{busy ? "Envoi…" : "Envoyer le lien"}</button>
        </form>
      )}
      <p className="mt-5 text-center text-xs"><Link to="/sign-in" className="text-violet-300">Retour à la connexion</Link></p>
    </AuthFrame>
  );
}
