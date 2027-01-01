import { FileButton } from "@/components/genos/file-button";
import { useEffect, useState, type FormEvent } from "react";
import { createFileRoute, Link, useNavigate } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { ArrowLeft, Check, LoaderCircle, Sparkles, ShieldCheck } from "lucide-react";
import { PageHeading, Shell, seo } from "@/components/genos/ui";
import { SignedIn, SignedOut, useAuth } from "@/hooks/use-auth";
import { myProfileQuery, saveMyProfile } from "@/lib/genos-api";
import { removeProfileImage, uploadProfileImage, validateProfileImage } from "@/lib/social-api";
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
  const [avatarToRemove, setAvatarToRemove] = useState(false);
  const [bannerToRemove, setBannerToRemove] = useState(false);
  const [statusText, setStatusText] = useState("");

  useEffect(() => {
    if (mine.isSuccess && !initialized) {
      if (mine.data) { setUsername(mine.data.username); setDisplayName(mine.data.displayName); setBio(mine.data.bio ?? ""); }
      setInitialized(true);
    }
  }, [mine.isSuccess, mine.data, initialized]);

  function selectImage(kind: "avatar" | "banner", file: File | null) {
    setNotice("");
    if (file) {
      const validationError = validateProfileImage(file);
      if (validationError) {
        if (kind === "avatar") setAvatar(null); else setBanner(null);
        setNotice(validationError);
        return;
      }
    }
    if (kind === "avatar") {
      setAvatar(file);
      if (file) setAvatarToRemove(false);
    } else {
      setBanner(file);
      if (file) setBannerToRemove(false);
    }
  }

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    const validationError = (avatar && validateProfileImage(avatar)) || (banner && validateProfileImage(banner));
    if (validationError) { setNotice(validationError); return; }
    setNotice(""); setStatusText("Enregistrement du profil…"); setSaving(true);
    const newImageUrls: string[] = [];
    let imagesSaved = false;
    try {
      const result = await saveMyProfile(user.id, { username, displayName, bio: bio.trim() || null });
      const images: { avatar_url?: string | null; banner_url?: string | null } = {};
      if (avatar) {
        setStatusText("Envoi de la photo de profil…");
        const url = await uploadProfileImage(user.id, avatar, "avatars");
        images.avatar_url = url; newImageUrls.push(url);
      } else if (avatarToRemove) images.avatar_url = null;
      if (banner) {
        setStatusText("Envoi de la couverture…");
        const url = await uploadProfileImage(user.id, banner, "banners");
        images.banner_url = url; newImageUrls.push(url);
      } else if (bannerToRemove) images.banner_url = null;
      if (Object.keys(images).length) {
        setStatusText("Enregistrement des images…");
        const { error } = await supabase.from("profiles").update(images).eq("user_id", user.id);
        if (error) throw new Error("Les images n’ont pas pu être enregistrées. Réessayez.");
        imagesSaved = true;
      }
      const oldImages = [
        (avatar || avatarToRemove) ? mine.data?.avatarUrl : null,
        (banner || bannerToRemove) ? mine.data?.bannerUrl : null,
      ].filter((url): url is string => Boolean(url));
      await client.invalidateQueries();
      if (oldImages.length) {
        setStatusText("Suppression des anciennes images…");
        const cleanup = await Promise.allSettled(oldImages.map((url) => removeProfileImage(user.id, url)));
        if (cleanup.some((item) => item.status === "rejected")) {
          setNotice("Profil enregistré, mais le nettoyage d’une ancienne image a échoué.");
          return;
        }
      }
      void navigate({ to: "/@{$username}", params: { username: result.username } });
    } catch (e) {
      if (!imagesSaved && newImageUrls.length) {
        await Promise.allSettled(newImageUrls.map((url) => removeProfileImage(user.id, url)));
      }
      setNotice(e instanceof Error ? e.message : "Le profil n’a pas pu être enregistré.");
    } finally { setSaving(false); setStatusText(""); }
  }

  return (
    <Shell>
      <section className="shell py-12 sm:py-16">
        <div className="mb-8"><Link to="/profile" className="mb-5 inline-flex items-center gap-2 text-xs text-zinc-500 hover:text-white"><ArrowLeft size={14} /> Profil</Link><PageHeading eyebrow="Votre présence publique" title={mine.data ? "Affinez votre profil." : "Racontez qui vous êtes."} description="Quelques détails suffisent pour que votre communauté puisse vous reconnaître." /></div>
        <SignedOut><div className="soft-card max-w-2xl rounded-2xl p-6"><p className="text-sm text-zinc-300">Connectez-vous pour créer ou modifier votre profil GENOS.</p><Link to="/sign-in" className="purple-button mt-4 inline-flex rounded-full px-5 py-2.5 text-xs font-semibold">Se connecter</Link></div></SignedOut>
        <SignedIn>
          <form onSubmit={submit} className="soft-card max-w-2xl rounded-3xl p-6 sm:p-8">
            <div className="mb-7 flex items-center gap-3 rounded-2xl border border-amber-300/10 bg-amber-400/[.04] p-4"><Sparkles size={17} className="shrink-0 text-amber-300" /><p className="text-xs leading-5 text-zinc-400">Votre profil est public. Choisissez un nom et une présentation que vous souhaitez partager.</p></div>
            {mine.isLoading && <div className="mb-5 h-10 animate-pulse rounded-xl bg-white/[.04]" />}
            <div className="mb-6 grid gap-5 sm:grid-cols-2">
              <div className="rounded-xl border border-white/10 p-4">
                <p className="text-sm font-medium">Photo de profil</p>
                {mine.data?.avatarUrl && !avatarToRemove && <img src={mine.data.avatarUrl} alt="Photo de profil actuelle" className="mt-3 h-20 w-20 rounded-full object-cover" />}
                <FileButton className="mt-3" label="Ajouter une photo de profil" accept="image/png,image/jpeg,image/webp" onFile={file => { if(file && validateProfileImage(file)){setNotice(validateProfileImage(file)!);setAvatar(null);return;} selectImage("avatar",file); }} />
                <p className="mt-2 text-[10px] text-zinc-500">JPG, PNG ou WebP · 5 Mo maximum</p>
                {avatar && <p className="mt-2 truncate text-xs text-zinc-400">Sélection : {avatar.name}</p>}
                {mine.data?.avatarUrl && <button type="button" disabled={saving} onClick={() => {setAvatar(null);setAvatarToRemove(!avatarToRemove);}} className="mt-3 text-xs text-amber-300 hover:text-amber-200">{avatarToRemove ? "Annuler le retrait" : "Retirer la photo actuelle"}</button>}
                {avatarToRemove && <p className="mt-2 text-[10px] text-amber-200">La photo sera retirée à l’enregistrement.</p>}
              </div>
              <div className="rounded-xl border border-white/10 p-4">
                <p className="text-sm font-medium">Photo de couverture</p>
                {mine.data?.bannerUrl && !bannerToRemove && <img src={mine.data.bannerUrl} alt="Couverture actuelle" className="mt-3 h-20 w-full rounded-lg object-cover" />}
                <FileButton className="mt-3" label="Ajouter une bannière" accept="image/png,image/jpeg,image/webp" onFile={file => { if(file && validateProfileImage(file)){setNotice(validateProfileImage(file)!);setBanner(null);return;} selectImage("banner",file); }} />
                <p className="mt-2 text-[10px] text-zinc-500">JPG, PNG ou WebP · 5 Mo maximum</p>
                {banner && <p className="mt-2 truncate text-xs text-zinc-400">Sélection : {banner.name}</p>}
                {mine.data?.bannerUrl && <button type="button" disabled={saving} onClick={() => {setBanner(null);setBannerToRemove(!bannerToRemove);}} className="mt-3 text-xs text-amber-300 hover:text-amber-200">{bannerToRemove ? "Annuler le retrait" : "Retirer la couverture actuelle"}</button>}
                {bannerToRemove && <p className="mt-2 text-[10px] text-amber-200">La couverture sera retirée à l’enregistrement.</p>}
              </div>
            </div>
            <label className="mb-5 block"><span className="mb-2 block text-xs font-medium text-zinc-300">Nom affiché</span><input required maxLength={60} value={displayName} onChange={(e) => setDisplayName(e.target.value)} className="genos-input" placeholder="Votre nom de créateur" /></label>
            <label className="mb-5 block"><span className="mb-2 block text-xs font-medium text-zinc-300">Identifiant public</span><div className="flex h-12 items-center rounded-xl border border-white/10 bg-[#0b0b11] px-4 focus-within:border-amber-400/50"><span className="mr-1 text-sm text-zinc-600">@</span><input required minLength={3} maxLength={24} pattern="[A-Za-z0-9_]+" value={username} onChange={(e) => setUsername(e.target.value)} className="w-full bg-transparent text-sm outline-none" placeholder="nom_utilisateur" /></div><span className="mt-2 block text-[10px] text-zinc-600">3–24 caractères, lettres, chiffres et soulignements.</span></label>
            <label className="mb-5 block"><span className="mb-2 block text-xs font-medium text-zinc-300">Présentation <span className="text-zinc-600">(facultatif)</span></span><textarea maxLength={240} rows={4} value={bio} onChange={(e) => setBio(e.target.value)} className="w-full resize-y rounded-xl border border-white/10 bg-[#0b0b11] px-4 py-3 text-sm leading-6 outline-none focus:border-amber-400/50" placeholder="Quelques mots sur votre univers…" /><span className="mt-2 block text-right text-[10px] text-zinc-600">{bio.length}/240</span></label>
            {notice && <p className="mb-4 text-xs text-red-300" role="alert">{notice}</p>}
            {statusText && <p className="mb-3 text-xs text-amber-200" role="status" aria-live="polite">{statusText}</p>}
            <Button type="submit" disabled={saving || mine.isLoading}>{saving ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}{saving ? "Enregistrement…" : "Enregistrer le profil"}</Button>
          </form>
          <DemographicsCard />
        </SignedIn>
      </section>
    </Shell>
  );
}


function DemographicsCard() {
  const { user } = useAuth();
  const client = useQueryClient();
  const [age, setAge] = useState("");
  const [country, setCountry] = useState("");
  const [gender, setGender] = useState<"male" | "female" | "">("");
  const [consent, setConsent] = useState(false);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const info = useQuery({
    queryKey: ["mandatory-user-info", user?.id],
    enabled: Boolean(user),
    queryFn: async () => {
      const { data, error } = await (supabase as import("@supabase/supabase-js").SupabaseClient).from("user_demographics")
        .select("age,country,gender,ad_personalization_consent")
        .eq("user_id", user!.id).maybeSingle();
      if (error) throw error;
      return data;
    },
  });

  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!user) return;
    const years = Number(age);
    if (!Number.isInteger(years) || years < 13 || years > 120 || !country.trim() || !gender) {
      setError("Veuillez renseigner un âge valide, votre pays et votre genre.");
      return;
    }
    setBusy(true); setError("");
    const { error: saveError } = await (supabase as import("@supabase/supabase-js").SupabaseClient).from("user_demographics").insert({
      user_id: user.id, age: years, country: country.trim(), gender, ad_personalization_consent: consent,
    });
    if (saveError) {
      setError(saveError.code === "23505" ? "Ces informations ont déjà été enregistrées pour ce compte." : "Enregistrement impossible. Vérifiez votre connexion et réessayez.");
      setBusy(false);
      return;
    }
    await client.invalidateQueries({ queryKey: ["mandatory-user-info", user.id] });
    setBusy(false);
  }

  return (
    <section className="soft-card mt-6 max-w-2xl rounded-3xl p-6 sm:p-8" aria-labelledby="demographics-heading">
      <div className="mb-5 flex items-center gap-3">
        <div className="grid h-10 w-10 place-items-center rounded-xl bg-amber-500/15 text-amber-300"><ShieldCheck size={21} /></div>
        <div><h2 id="demographics-heading" className="font-bold text-white">Informations du compte</h2><p className="text-xs text-zinc-500">Informations privées · saisie unique</p></div>
      </div>
      {info.isPending ? <p className="text-sm text-zinc-400">Chargement des informations…</p> : info.isError ? (
        <div><p className="text-sm text-red-300">Impossible de charger vos informations.</p><Button type="button" variant="outline" className="mt-3" onClick={() => void info.refetch()}>Réessayer</Button></div>
      ) : info.data ? (
        <div className="overflow-hidden rounded-xl border border-white/10">
          <div className="flex items-center justify-between border-b border-white/10 px-4 py-3"><span className="text-xs text-zinc-400">État des informations</span><span className="rounded-full bg-emerald-500/10 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">Enregistrées</span></div>
          <dl className="divide-y divide-white/10 text-sm">
            <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-zinc-500">Âge</dt><dd className="text-white">{info.data.age} ans</dd></div>
            <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-zinc-500">Pays</dt><dd className="text-white">{info.data.country}</dd></div>
            <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-zinc-500">Genre</dt><dd className="text-white">{info.data.gender === "male" ? "Homme" : "Femme"}</dd></div>
            <div className="flex justify-between gap-4 px-4 py-3"><dt className="text-zinc-500">Publicités personnalisées</dt><dd className="text-white">{info.data.ad_personalization_consent ? "Acceptées" : "Non acceptées"}</dd></div>
          </dl>
          <p className="border-t border-white/10 px-4 py-3 text-[11px] leading-5 text-zinc-500">Ces informations sont privées et ne peuvent pas être modifiées après leur enregistrement.</p>
        </div>
      ) : (
        <form onSubmit={submit} className="space-y-4">
          <p className="text-xs leading-5 text-zinc-400">Complétez ces informations une seule fois. Elles restent privées et ne seront pas affichées sur votre profil public.</p>
          <label className="block"><span className="mb-2 block text-xs font-medium text-zinc-300">Votre âge</span><input type="number" min={13} max={120} required value={age} onChange={e => setAge(e.target.value)} className="genos-input" placeholder="Ex. 24" /></label>
          <label className="block"><span className="mb-2 block text-xs font-medium text-zinc-300">Votre pays</span><input required minLength={2} maxLength={80} value={country} onChange={e => setCountry(e.target.value)} className="genos-input" placeholder="Pays" autoComplete="country-name" /></label>
          <fieldset><legend className="mb-2 text-xs font-medium text-zinc-300">Votre genre</legend><div className="grid grid-cols-2 gap-3"><button type="button" onClick={() => setGender("male")} aria-pressed={gender === "male"} className={"rounded-xl border px-4 py-3 text-sm font-semibold " + (gender === "male" ? "border-amber-400 bg-amber-500/20 text-white" : "border-white/10 bg-white/[.03] text-zinc-300")}>Homme</button><button type="button" onClick={() => setGender("female")} aria-pressed={gender === "female"} className={"rounded-xl border px-4 py-3 text-sm font-semibold " + (gender === "female" ? "border-amber-400 bg-amber-500/20 text-white" : "border-white/10 bg-white/[.03] text-zinc-300")}>Femme</button></div></fieldset>
          <label className="flex items-start gap-3 rounded-xl border border-white/10 p-3 text-xs leading-5 text-zinc-300"><input type="checkbox" checked={consent} onChange={e => setConsent(e.target.checked)} className="mt-1 accent-amber-500" /><span>J’accepte l’utilisation de ces informations pour personnaliser les publicités. Sans cet accord, les publicités restent non personnalisées.</span></label>
          {error && <p role="alert" className="text-xs text-red-300">{error}</p>}
          <Button type="submit" disabled={busy || !gender}>{busy ? <LoaderCircle size={15} className="animate-spin" /> : <Check size={15} />}{busy ? "Enregistrement…" : "Enregistrer mes informations"}</Button>
        </form>
      )}
    </section>
  );
}
