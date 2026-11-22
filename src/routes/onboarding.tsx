import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, LoaderCircle, Sparkles } from "lucide-react";
import { PageHeading, Shell, seo } from "@/components/genos/ui";
import { SignedIn, SignedOut, useAuth } from "@/hooks/use-auth";
import { myProfileQuery, saveMyProfile } from "@/lib/genos-api";
import { uploadMedia } from "@/lib/social-api";
import { supabase } from "@/integrations/supabase/client";
import { Button } from "@/components/ui/button";

export const Route = createFileRoute("/onboarding")({
  head: () => seo("Créer votre profil — GENOS", "Créez ou modifiez votre profil public de créateur GENOS."),
  component: Onboarding,
});

function Onboarding() {
  const { user } = useAuth();
  const mine = useQuery(myProfileQuery(user?.id ?? null));
  const client = useQueryClient();
  const navigate = useNavigate();
  const [username, setUsername] = useState("");
  const [displayName, setDisplayName] = useState("");
  const [bio, setBio] = useState("");
  const [initialized, setInitialized] = useState(false);
  const [notice, setNotice] = useState("");
  const [saving, setSaving] = useState(false);
  const [avatar, setAvatar] = useState<File | null>(null);
  const [banner, setBanner] = useState<File | null>(null);

  useEffect(() => {
    if (mine.isSuccess && !initialized) {
      if (mine.data) { setUsername(mine.data.username); setDisplayName(mine.data.displayName); setBio(mine.data.bio ?? ""); }
      setInitialized(true);
    }
  }, [mine.isSuccess, mine.data, initialized]);

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    setNotice(""); setSaving(true);
    try {
      const result = await saveMyProfile(user.id, { username, displayName, bio: bio.trim() || null });
      const images: { avatar_url?: string; banner_url?: string } = {};
      if (avatar) images.avatar_url = await uploadMedia(user.id, avatar, "avatars");
      if (banner) images.banner_url = await uploadMedia(user.id, banner, "banners");
      if (avatar || banner) {
        const { error } = await supabase.from("profiles").update(images).eq("user_id", user.id);
        if (error) throw new Error("Photo non enregistrée. Réessayez.");
      }
      await client.invalidateQueries();
      void navigate({ to: "/@{$username}", params: { username: result.username } });
    } catch (e) {
      setNotice(e instanceof Error ? e.message : "Le profil n’a pas pu être enregistré.");
    } finally { setSaving(false); }
  }

  return (
    <Shell>
      <section className="shell py-12 sm:py-16">
        <div className="mb-8"><Link to="/profile" className="mb-5 inline-flex items-center gap-2 text-xs text-zinc-500 hover:text-white"><ArrowLeft size={14} /> Profil</Link><PageHeading eyebrow="Votre présence publique" title={mine.data ? "Affinez votre profil." : "Racontez qui vous êtes."} description="Quelques détails suffisent pour que votre communauté puisse vous reconnaître." /></div>
        <SignedOut><div className="soft-card max-w-2xl rounded-2xl p-6"><p className="text-sm text-zinc-300">Connectez-vous pour créer ou modifier votre profil GENOS.</p><Link to="/sign-in" className="purple-button mt-4 inline-flex rounded-full px-5 py-2.5 text-xs font-semibold">Se connecter</Link></div></SignedOut>
        <SignedIn>
          <form onSubmit={submit} className="soft-card max-w-2xl rounded-3xl p-6 sm:p-8">
            <div className="mb-7 flex items-center gap-3 rounded-2xl border border-violet-300/10 bg-violet-400/[.04] p-4"><Sparkles size={17} className="shrink-0 text-violet-300" /><p className="text-xs leading-5 text-zinc-400">Votre profil est public. Choisissez un nom et une présentation que vous souhaitez partager.</p></div>
            {mine.isLoading && <div className="mb-5 h-10 animate-pulse rounded-xl bg-white/[.04]" />}
            <div className="mb-6 grid gap-4 sm:grid-cols-2"><label className="text-sm">Photo de profil<input type="file" accept="image/png,image/jpeg,image/webp" className="mt-2 block w-full text-xs" onChange={e => setAvatar(e.target.files?.[0] ?? null)} /></label><label className="text-sm">Bannière<input type="file" accept="image/png,image/jpeg,image/webp" className="mt-2 block w-full text-xs" onChange={e => setBanner(e.target.files?.[0] ?? null)} /></label></div>
            <label className="mb-5 block"><span className="mb-2 block text-xs font-medium text-zinc-300">Nom affiché</span><input required maxLength={60} value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="genos-input" placeholder="Votre nom de créateur" /></label>
            <label className="mb-5 block"><span className="mb-2 block text-xs font-medium text-zinc-300">Identifiant public</span><div className="flex h-12 items-center rounded-xl border border-white/10 bg-[#0b0b11] px-4 focus-within:border-violet-400/50"><span className="mr-1 text-sm text-zinc-600">@</span><input required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full bg-transparent text-sm outline-none" placeholder="nom_utilisateur" /></div><span className="mt-2 block text-[10px] text-zinc-600">3–24 caractères, lettres, chiffres et soulignements.</span></label>
            <label className="mb-5 block"><span className="mb-2 block text-xs font-medium text-zinc-300">Présentation <span className="text-zinc-600">(facultatif)</span></span><textarea maxLength={240} rows={4} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full resize-y rounded-xl border border-white/10 bg-[#0b0b11] px-4 py-3 text-sm leading-6 outline-none focus:border-violet-400/50" placeholder="Quelques mots sur votre univers…" /><span className="mt-2 block text-right text-[10px] text-zinc-600">{bio.length}/240</span></label>
            {notice && <p className="mb-4 text-xs text-red-300" role="alert">{notice}</p>}
            <Button type="submit" disabled={saving || mine.isLoading}>{saving ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}{saving ? "Enregistrement…" : "Enregistrer le profil"}</Button>
          </form>
        </SignedIn>
      </section>
    </Shell>
  );
}
