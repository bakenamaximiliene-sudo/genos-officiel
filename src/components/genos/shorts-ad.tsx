import { useState, type FormEvent } from "react";
import { Link } from "@tanstack/react-router";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { Bookmark, Heart, MessageCircle, Share2, Send, Trash2, MoreHorizontal } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { Dialog, DialogContent, DialogTitle } from "@/components/ui/dialog";
import { useAdPlacementSettings } from "./aads-ad";
import { Avatar, Verified } from "./ui";
import { useAuth } from "@/hooks/use-auth";
import { useLanguage } from "@/lib/language";
import { myProfileQuery } from "@/lib/genos-api";
import { adSocialQuery, adCommentsQuery, setAdReaction, addAdComment } from "@/lib/ad-api";
import { shareUrl } from "@/lib/social-api";
import { supabase } from "@/integrations/supabase/client";
import officialLogo from "@/assets/genos-official.png.asset.json";
import { GenosSponsoredCreative } from "./genos-sponsored-creative";

export function ShortsAd() {
  const { user } = useAuth();
  const adSettings = useAdPlacementSettings("shorts");
  const networkLabel = adSettings.data?.network === "monetag" ? "Monetag" : "A-ADS";
  const { t, language } = useLanguage();
  const client = useQueryClient();
  const [open, setOpen] = useState(false);
  const [hidden, setHidden] = useState(false);
  const [busy, setBusy] = useState(false);
  const [body, setBody] = useState("");
  const mine = useQuery(myProfileQuery(user?.id ?? null));
  const social = useQuery(adSocialQuery(user?.id ?? null));
  const comments = useQuery(adCommentsQuery(open));
  const refresh = async () => { await Promise.all([client.invalidateQueries({ queryKey: ["ad-social"] }), client.invalidateQueries({ queryKey: ["ad-comments"] })]); };
  async function react(kind: "liked" | "saved") {
    if (!user || busy) return;
    setBusy(true);
    try { await setAdReaction(user.id, kind === "liked" ? !social.data?.liked : social.data?.liked ?? false, kind === "saved" ? !social.data?.saved : social.data?.saved ?? false); await refresh(); }
    catch { toast.error(t("shorts.actionError")); } finally { setBusy(false); }
  }
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!mine.data || !body.trim() || busy) return;
    setBusy(true);
    try { await addAdComment(mine.data.id, body); setBody(""); await refresh(); }
    catch { toast.error(t("shorts.actionError")); } finally { setBusy(false); }
  }
  async function share() {
    try { if (await shareUrl("/shorts", `GENOS · ${networkLabel}`) === "copied") toast.success(t("shorts.shareCopied")); }
    catch { toast.error(t("shorts.shareUnavailable")); }
  }
  if (hidden) return null;
  return <article className="shorts-reel shorts-reel--ad" data-short-ad="true" aria-label="Publicité">
    <div className="shorts-ad-media"><GenosSponsoredCreative compact /></div>
    <aside className="shorts-reel__actions" aria-label={t("shorts.videoActions")}>
      {user ? <Button variant="ghost" className="shorts-reel__action shorts-ad-action" aria-label={social.data?.liked ? t("shorts.removeLike") : t("shorts.like")} aria-pressed={social.data?.liked ?? false} disabled={busy} onClick={() => void react("liked")}><Heart size={30} fill={social.data?.liked ? "currentColor" : "none"} /><span>{social.data?.likes ?? 0}</span></Button> : <Link to="/sign-in" className="shorts-reel__action" aria-label={t("shorts.signInLike")}><Heart size={30} /><span>{social.data?.likes ?? 0}</span></Link>}
      <Button variant="ghost" className="shorts-reel__action shorts-ad-action" aria-label={t("shorts.comments")} onClick={() => setOpen(true)}><MessageCircle size={29} /><span>{social.data?.comments ?? 0}</span></Button>
      <Button variant="ghost" className="shorts-reel__action shorts-ad-action" aria-label={t("shorts.share")} onClick={() => void share()}><Share2 size={28} /><span>{t("shorts.share")}</span></Button>
      {user ? <Button variant="ghost" className="shorts-reel__action shorts-ad-action" aria-label={social.data?.saved ? t("shorts.removeSaved") : t("shorts.save")} aria-pressed={social.data?.saved ?? false} disabled={busy} onClick={() => void react("saved")}><Bookmark size={27} fill={social.data?.saved ? "currentColor" : "none"} /><span>{t("shorts.favorites")}</span></Button> : <Link to="/sign-in" className="shorts-reel__action" aria-label={t("shorts.signInSave")}><Bookmark size={27} /><span>{t("shorts.favorites")}</span></Link>}
      <details><summary aria-label="Options publicitaires" title="Options publicitaires"><MoreHorizontal /></summary><Button variant="secondary" size="sm" onClick={() => setHidden(true)}>{language === "fr" ? "Masquer" : "Hide"}</Button></details>
    </aside>
    <div className="shorts-reel__caption"><div className="shorts-reel__creator"><Link to="/@{$username}" params={{ username: "genos" }} className="shorts-reel__creator-link"><Avatar name="GENOS" url={officialLogo.url} /><span>GENOS</span><Verified /></Link></div><h2>GENOS · {networkLabel}</h2><p>{language === "fr" ? "Publication sponsorisée" : "Sponsored post"}</p></div>
    <Dialog open={open} onOpenChange={setOpen}><DialogContent className="genos-comments-sheet"><DialogTitle className="sr-only">Commentaires · Publicité</DialogTitle><div className="comments-panel"><header className="comments-panel__header"><h2>{t("shorts.comments")}</h2><span>{social.data?.comments ?? 0}</span></header><div className="comments-panel__list">{comments.isLoading ? <p role="status">{t("common.loading")}</p> : comments.isError ? <Button variant="outline" onClick={() => void comments.refetch()}>{t("common.retry")}</Button> : comments.data?.length ? comments.data.map(comment => <div className="comments-panel__row" key={comment.id}><Avatar name={comment.creator?.display_name ?? "GENOS"} url={comment.creator?.avatar_url ?? null} /><div className="comments-panel__body"><Link to="/@{$username}" params={{username:comment.creator?.username ?? "genos"}}>{comment.creator?.display_name}</Link><p className="comments-panel__bubble">{comment.body}</p></div>{mine.data?.id === comment.profile_id && <Button variant="ghost" size="icon" aria-label="Supprimer le commentaire" onClick={() => { void (async () => { const {error}=await supabase.from("ad_comments").delete().eq("id",comment.id);if(error)toast.error(t("shorts.actionError"));else await refresh(); })(); }}><Trash2 /></Button>}</div>) : <p className="comments-panel__empty">{language === "fr" ? "Aucun commentaire" : "No comments"}</p>}</div><div className="comments-panel__footer">{mine.data ? <form className="comments-panel__composer" onSubmit={event => void submit(event)}><input aria-label="Votre commentaire" placeholder={language === "fr" ? "Ajouter un commentaire…" : "Add a comment…"} maxLength={2000} value={body} onChange={event => setBody(event.target.value)} /><Button size="icon" aria-label="Envoyer le commentaire" disabled={busy || !body.trim()}><Send /></Button></form> : <Button asChild><Link to={user ? "/onboarding" : "/sign-in"}>{language === "fr" ? "Se connecter pour commenter" : "Sign in to comment"}</Link></Button>}</div></div></DialogContent></Dialog>
  </article>;
}