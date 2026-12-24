import { useState } from "react";
import { ArrowLeft, ChevronDown, ChevronRight, Eye, Heart, ListVideo, MessageCircle, Play, Rocket, Share2, Sparkles } from "lucide-react";

import { fetchPersonalizedContents, recordRecommendationEvent, type ContentItem } from "@/lib/social-api";

import { createFileRoute, Link } from "@tanstack/react-router";
import { useQuery } from "@tanstack/react-query";
import { Shell, Verified, seo } from "@/components/genos/ui";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { contentDetailQuery } from "@/lib/social-api";
import { myProfileQuery } from "@/lib/genos-api";
import { Player, ContentActions, ResponsiveComments, ContentLink } from "@/components/genos/content-tools";
import { TextWithLinks } from "@/components/genos/text-with-links";
import { CreatorFollowButton } from "@/components/genos/social-tools";
import { translateText, useLanguage } from "@/lib/language";

export const Route = createFileRoute("/content/$id")({
  head: ({ params }) => seo(`Lecture — GENOS`, "Regardez les films, séries et épisodes sur GENOS Movie Box."),
  component: Content,
});

function Content() {
  const { id } = Route.useParams();
  const { user } = useAuth();
  const { language } = useLanguage();
  const tr = (value: string) => translateText(language, value);
  const query = useQuery(contentDetailQuery(Number(id), user?.id ?? null));
  const profile = useQuery(myProfileQuery(user?.id ?? null));
  const [episode, setEpisode] = useState<number | null>(null);
  const [season, setSeason] = useState(1);
  const [descriptionExpanded, setDescriptionExpanded] = useState(false);
  const data = query.data;
  const content = data?.content;
  const isRegularVideo = (content?.content_type ?? "").toLowerCase() === "video";
  const episodeRows = (data?.episodes ?? []) as unknown as Array<{ id: number; number: number; title: string | null; playback_url: string | null; season_number?: number | null; thumbnail_url?: string | null; image_url?: string | null; duration_minutes?: number | null }>;
  const seasonNumbers = [...new Set(episodeRows.map((item) => Math.max(1, Number(item.season_number) || 1)))].sort((a, b) => a - b);
  const activeSeason = seasonNumbers.includes(season) ? season : seasonNumbers[0] ?? 1;
  const seasonEpisodes = episodeRows.filter((item) => Math.max(1, Number(item.season_number) || 1) === activeSeason);
  const activeEpisode = seasonEpisodes.find((item) => item.id === (episode ?? data?.history?.episode_id)) ?? seasonEpisodes[0] ?? episodeRows[0];
  const playbackUrl = activeEpisode?.playback_url ?? content?.playback_url;
  const currentEpisodeIndex = episodeRows.findIndex((item) => item.id === activeEpisode?.id);
  const nextEpisode = currentEpisodeIndex >= 0 ? episodeRows[currentEpisodeIndex + 1] : undefined;
  const isOwner = Boolean(profile.data?.id && content?.creator_profile_id && Number(profile.data.id) === Number(content.creator_profile_id));
  const recommendations = useQuery({ queryKey: ["moviebox-watch-recommendations", content?.id ?? null, user?.id ?? null], queryFn: () => fetchPersonalizedContents({ surface: isRegularVideo ? "home" : "moviebox", limit: 12, offset: 0 }), enabled: Boolean(content?.id), staleTime: 5 * 60 * 1000 });
  const recommendedItems = (recommendations.data ?? []).filter((item) => item.id !== content?.id).slice(0, 10);

  return (
    <Shell>
      <main className="movie-watch-page">
        {query.isLoading ? (
          <p className="movie-watch-status">Chargement de votre vidéo…</p>
        ) : query.isError || !content ? (
          <p className="movie-watch-status" role="alert">Cette création est indisponible.</p>
        ) : (
          <>
            {isRegularVideo ? (
              <section className="min-h-screen bg-[#09080d] text-white">
                <header className="sticky top-0 z-20 flex h-14 items-center gap-3 border-b border-white/10 bg-[#09080d]/95 px-3 backdrop-blur sm:px-6">
                  <Link to="/" aria-label={tr("Retour à l’accueil")} className="grid h-10 w-10 place-items-center rounded-full hover:bg-white/10"><ArrowLeft size={22} /></Link>
                  <Link to="/" className="text-xl font-black tracking-tight">GEN<span className="text-violet-400">▶</span>S</Link>
                  <span className="text-sm text-zinc-400">Vidéos</span>
                </header>
                <div className="mx-auto w-full max-w-5xl px-3 pb-12 pt-3 sm:px-6 sm:pt-6">
                  <div className="overflow-hidden rounded-xl bg-black ring-1 ring-white/10">
                    {playbackUrl ? (
                      <Player key={`${content.id}-${playbackUrl}`} url={playbackUrl} id={content.id} title={content.title} posterUrl={content.image_url ?? content.poster_path ?? null} episodeId={null} resume={data?.history?.position_seconds ?? 0} contentType="user_video" />
                    ) : content.image_url || content.poster_path ? (
                      <img src={content.image_url ?? content.poster_path ?? ""} alt={content.title} className="aspect-video w-full object-contain" />
                    ) : <div className="grid aspect-video place-items-center text-zinc-400">Vidéo indisponible</div>}
                  </div>
                  <div className="mt-4 grid gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
                    <div className="min-w-0">
                      <h1 className="text-xl font-bold leading-snug sm:text-2xl">{content.title}</h1>
                      <div className="mt-3 flex flex-wrap items-center gap-3 text-sm text-zinc-400">
                        <span><Eye className="mr-1 inline" size={16} />{content.views_count.toLocaleString("fr-FR")} vues</span>
                        <span>·</span><span>{(data?.likes ?? 0).toLocaleString("fr-FR")} J’aime</span>
                        <span>·</span><span>{(data?.comments ?? 0).toLocaleString("fr-FR")} commentaires</span>
                      </div>
                      <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-2xl border border-white/10 bg-white/[.04] p-3 sm:p-4">
                        <div className="flex min-w-0 items-center gap-3">
                          <div className="grid h-11 w-11 shrink-0 place-items-center rounded-full bg-gradient-to-br from-violet-500 to-fuchsia-700 text-lg font-black">{(content.creator?.display_name ?? "G").slice(0,1).toUpperCase()}</div>
                          <div className="min-w-0"><p className="truncate font-semibold">{content.creator?.display_name ?? tr("Créateur GENOS")} {content.creator?.is_verified && <Verified />}</p><p className="text-xs text-zinc-400">Chaîne GENOS</p></div>
                        </div>
                        {content.creator_profile_id && <CreatorFollowButton profileId={Number(content.creator_profile_id)} username={content.creator?.username ?? "createur"} />}
                      </div>
                      <div className="mt-4 rounded-2xl bg-white/[.06] p-4">
                        <p className="mb-2 text-xs font-semibold uppercase tracking-wider text-violet-300">Description</p>
                        <p className={descriptionExpanded ? "whitespace-pre-wrap text-sm leading-6 text-zinc-200" : "line-clamp-3 whitespace-pre-wrap text-sm leading-6 text-zinc-200"}><TextWithLinks text={content.synopsis || content.body || tr("Découvrez cette vidéo sur GENOS.")} /></p>
                        {(content.synopsis || content.body) && <button type="button" onClick={() => setDescriptionExpanded(v => !v)} className="mt-2 text-sm font-semibold text-violet-300">{descriptionExpanded ? tr("Voir moins") : tr("Voir plus")}</button>}
                      </div>
                      <div className="mt-5"><ContentActions id={content.id} title={content.title} liked={data?.liked ?? false} favorite={data?.favorite ?? false} likes={data?.likes ?? 0} /></div>
                      <div className="mt-6"><ResponsiveComments id={content.id} title={content.title} /></div>
                    </div>
                    <aside className="space-y-3">
                      <h2 className="font-bold">À regarder ensuite</h2>
                      {recommendedItems.map((item: ContentItem) => <ContentLink key={item.id} item={item} className="flex gap-3 rounded-xl p-2 transition hover:bg-white/[.06]">
                        <div className="relative aspect-video w-36 shrink-0 overflow-hidden rounded-lg bg-zinc-800">{item.posterUrl || item.imageUrl ? <img src={item.posterUrl || item.imageUrl || ""} alt="" className="h-full w-full object-cover" /> : <div className="grid h-full place-items-center text-xs text-violet-300">GENOS</div>}</div>
                        <div className="min-w-0"><p className="line-clamp-2 text-sm font-semibold">{item.title}</p><p className="mt-1 truncate text-xs text-zinc-400">{item.creatorName}</p></div>
                      </ContentLink>)}
                      {!recommendations.isLoading && !recommendedItems.length && <p className="text-sm text-zinc-500">Pas encore de recommandation.</p>}
                    </aside>
                  </div>
                </div>
              </section>
            ) : (
              <>
            <header className="movie-watch-header">
              <Link to="/movie-box" className="movie-watch-back" aria-label={tr("Retour à Movie Box")}><ArrowLeft size={23} /></Link>
              <Link to="/movie-box" className="movie-watch-brand" aria-label="GENOS Movie Box">
                <span>GEN<span className="movie-watch-brand-play">▶</span>S</span>
                <small>Movie Box</small>
              </Link>
              <span className="movie-watch-header-spacer" />
              <span className="movie-watch-quality">GENOS</span>
            </header>

            <section className="movie-watch-player-section" aria-label={tr("Lecteur vidéo")}>
              {playbackUrl ? (
                <div className="movie-watch-player-frame">
                  <Player
                    key={`${content.id}-${activeEpisode?.id ?? "main"}-${playbackUrl}`}
                    url={playbackUrl}
                    id={content.id}
                    title={content.title}
                    posterUrl={content.image_url ?? content.poster_path ?? null}
                    episodeId={activeEpisode?.id ?? null}
                    resume={episode === null ? data?.history?.position_seconds ?? 0 : 0}
                    contentType={content.content_type}
                  />
                  <span className="movie-watch-hd">HD</span>
                  <span className="movie-watch-watermark">GEN<span>▶</span>S</span>
                </div>
              ) : content.image_url || content.poster_path ? (
                <img src={content.image_url ?? content.poster_path ?? ""} alt={content.title} className="movie-watch-still" />
              ) : (
                <div className="movie-watch-no-video">Vidéo non disponible pour le moment</div>
              )}
            </section>

            <div className="movie-watch-content">
              <div className="movie-watch-title-row">
                <div className="min-w-0">
                  <p className="movie-watch-eyebrow">GENOS ORIGINALS · MOVIE BOX</p>
                  <h1>{content.title}</h1>{isOwner && <a href={`/boost/${content.id}`} className="mt-3 inline-flex min-h-10 items-center justify-center gap-2 rounded-full border border-violet-300/35 bg-violet-500/15 px-4 py-2 text-xs font-bold text-violet-100 shadow-sm shadow-violet-950/30 hover:bg-violet-500/25"><Rocket size={15} />Booster la saison</a>}
                  {activeEpisode && <p className="movie-watch-episode-label">Épisode {activeEpisode.number}{activeEpisode.title ? ` — ${activeEpisode.title}` : ""}</p>}
                </div>
              </div>

              <div className="movie-watch-stats">
                <span><Eye size={19} /> {content.views_count.toLocaleString("fr-FR")} vues</span>
                <span><Heart size={18} /> {(data?.likes ?? 0).toLocaleString("fr-FR")} J’aime</span>
                <span><MessageCircle size={18} /> {(data?.comments ?? 0).toLocaleString("fr-FR")} commentaires</span>
                <span className="movie-watch-dot">•</span>
                <span className="movie-watch-type">{content.content_type}</span>
              </div>

              <div className="movie-watch-creator">
                <div>
                  <strong>{content.creator?.display_name ?? tr("Créateur GENOS")}</strong>
                  {content.creator?.is_verified && <Verified />}
                </div>
                <span>Sur GENOS</span>
              </div>

              <div className="movie-watch-description">
                <p className={descriptionExpanded ? "" : "movie-watch-description-clamp"}>
                  <TextWithLinks text={content.synopsis || content.body || tr("Découvrez ce contenu sur GENOS Movie Box.")} />
                </p>
                {(content.synopsis || content.body) && (
                  <button type="button" onClick={() => setDescriptionExpanded((value) => !value)}>
                    {descriptionExpanded ? tr("Voir moins") : tr("Voir plus")} <ChevronDown size={16} className={descriptionExpanded ? "rotate-180" : ""} />
                  </button>
                )}
              </div>

              <div className="movie-watch-actions">
                <Button className="movie-watch-resume" onClick={() => {
                  const video = document.querySelector<HTMLVideoElement>(".genos-player-wrap video");
                  if (video) void video.play().catch(() => undefined);
                }}><Play size={18} fill="currentColor" /> Reprendre</Button>
                <Button variant="outline" className="movie-watch-secondary" onClick={() => {
                  void recordRecommendationEvent(content.id, content.content_type === "drama" ? "moviebox_drama" : "home", "share").catch(() => undefined);
                  if (navigator.share) void navigator.share({ title: content.title, url: window.location.href }).catch(() => undefined);
                  else void navigator.clipboard?.writeText(window.location.href);
                }}><Share2 size={18} /> Partager</Button>
              </div>

              <ContentActions id={content.id} title={content.title} liked={data?.liked ?? false} favorite={data?.favorite ?? false} likes={data?.likes ?? 0} />

              {!!data?.episodes.length && (
                <section className="movie-watch-episodes">
                  <div className="movie-watch-section-heading mb-4 flex items-center justify-between gap-3">
                    <div><ListVideo size={20} /><h2>Épisodes</h2></div>
                    <span>{data.episodes.length} épisodes</span>
                  </div>
                  {seasonNumbers.length > 0 && (
                    <div className="movie-watch-season-tabs" role="tablist" aria-label="Saisons">
                      {seasonNumbers.map((seasonNumber) => (
                        <button key={seasonNumber} type="button" role="tab" aria-selected={activeSeason === seasonNumber} data-active={activeSeason === seasonNumber} onClick={() => { setSeason(seasonNumber); setEpisode(null); }}>
                          Saison {seasonNumber}
                        </button>
                      ))}
                    </div>
                  )}
                  <div className="movie-watch-episode-list">
                    {seasonEpisodes.map((item) => (
                      <div key={item.id} className="movie-watch-episode-card-wrap">
                        <button
                          type="button"
                          className="movie-watch-episode-card"
                          data-active={activeEpisode?.id === item.id}
                          onClick={() => setEpisode(item.id)}
                        >
                          <span className="movie-watch-episode-thumb">
                            {(item.thumbnail_url || item.image_url || content.image_url || content.poster_path) ? <img src={item.thumbnail_url || item.image_url || content.image_url || content.poster_path || ""} alt="" loading="lazy" decoding="async" /> : <span className="movie-watch-episode-thumb-fallback">GENOS</span>}
                            <span className="movie-watch-episode-thumb-play"><Play size={20} fill="currentColor" /></span>
                          </span>
                          <span className="movie-watch-episode-card-copy">
                            <strong>{item.number}. {item.title || `Épisode ${item.number}`}</strong>
                            <small>{item.duration_minutes ? `${item.duration_minutes} min` : "Épisode GENOS"}</small>
                          </span>
                        </button>
                        {profile.data?.id === content.creator_profile_id && <a href={`/boost/${content.id}?episodeId=${item.id}`} className="movie-watch-episode-boost"><Rocket size={12} />Boost</a>}
                      </div>
                    ))}
                  </div>
                  {nextEpisode && (
                    <button type="button" className="movie-watch-next" onClick={() => setEpisode(nextEpisode.id)}>
                      <span><small>PROCHAIN ÉPISODE</small><strong>Épisode {nextEpisode.number} — {nextEpisode.title || tr("À suivre")}</strong></span>
                      <span className="movie-watch-next-button"><Play size={15} fill="currentColor" /> Lire <ChevronRight size={16} /></span>
                    </button>
                  )}
                </section>
              )}

              <ResponsiveComments id={content.id} title={content.title} />

              <section className="movie-watch-recommendations mt-8 border-t border-white/10 pt-6" aria-label="Créations recommandées de Movie Box">
                <div className="movie-watch-section-heading">
                  <div className="flex items-center gap-2 text-white"><Sparkles size={20} className="text-violet-300" /><h2 className="text-lg font-bold">À découvrir sur Movie Box</h2></div>
                  <span className="text-xs text-zinc-400">Créations GENOS</span>
                </div>
                {recommendations.isLoading ? (
                  <p className="movie-watch-status">Chargement des recommandations…</p>
                ) : recommendations.isError ? (
                  <p className="movie-watch-status">Les recommandations sont momentanément indisponibles.</p>
                ) : recommendedItems.length ? (
                  <div className="movie-watch-recommendation-grid grid grid-cols-2 gap-3 sm:grid-cols-3 lg:grid-cols-4">
                    {recommendedItems.map((item: ContentItem) => (
                      <ContentLink key={item.id} item={item} className="movie-watch-recommendation-card min-w-0 overflow-hidden rounded-xl border border-white/10 bg-zinc-900/70 p-2 transition hover:border-violet-400/50">
                        <div className="movie-watch-recommendation-poster relative mb-2 aspect-[3/4] overflow-hidden rounded-lg bg-zinc-800">
                          {item.posterUrl || item.imageUrl ? <img src={item.posterUrl || item.imageUrl || ""} alt={item.title} loading="lazy" className="h-full w-full object-cover" /> : item.playbackUrl ? <video src={item.playbackUrl} poster={item.posterUrl ?? item.imageUrl ?? undefined} preload="metadata" muted playsInline /> : <span className="flex h-full items-center justify-center text-sm font-black tracking-widest text-violet-300">GENOS</span>}
                          <span className="movie-watch-recommendation-play absolute bottom-2 right-2 flex h-8 w-8 items-center justify-center rounded-full bg-violet-600 text-white shadow-lg"><Play size={15} fill="currentColor" /></span>
                        </div>
                        <strong className="block truncate text-sm text-white">{item.title}</strong>
                        <small className="mt-1 block truncate text-xs text-zinc-400">{item.creatorName}</small>
                      </ContentLink>
                    ))}
                  </div>
                ) : (
                  <p className="movie-watch-status">Aucune autre création disponible pour le moment.</p>
                )}
              </section>
            </div>
              </>
            )}
          </>
        )}
      </main>
    </Shell>
  );
}
