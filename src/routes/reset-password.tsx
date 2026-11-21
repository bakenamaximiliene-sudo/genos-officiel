import { useState, type FormEvent } from "react";
import { createFileRoute, useNavigate } from "@tanstack/react-router";
import { supabase } from "@/integrations/supabase/client";
import { AuthFrame } from "@/components/genos/auth-card";
import { seo } from "@/components/genos/ui";

export const Route = createFileRoute("/reset-password")({
  head: () => seo("Nouveau mot de passe — GENOS", "Choisissez un nouveau mot de passe GENOS."),
  component: Reset,
});

function Reset() {
  const navigate = useNavigate();
  const [password, setPassword] = useState("");
  const [err, setErr] = useState("");
  async function submit(e: FormEvent) {
    e.preventDefault();
    const { error } = await supabase.auth.updateUser({ password });
    if (error) return setErr("Lien expiré ou invalide. Demandez un nouveau lien.");
    void navigate({ to: "/profile" });
  }
  return (
    <AuthFrame title="Nouveau mot de passe" subtitle="Choisissez un mot de passe d’au moins 8 caractères.">
      <form onSubmit={submit} className="space-y-4">
        <input type="password" required minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} className="genos-input" autoComplete="new-password" />
        {err && <p className="text-xs text-red-300">{err}</p>}
        <button className="purple-button h-11 w-full rounded-xl text-sm font-semibold">Enregistrer</button>
      </form>
    </AuthFrame>
  );
}
