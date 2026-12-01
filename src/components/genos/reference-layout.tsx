import { useState, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery } from '@tanstack/react-query';
import { Bookmark, Camera, ChevronRight, Clapperboard, Clock, Eye, Heart, Layers, MessageCircle, Pencil, Play, Plus, UserRound, Video, Zap, BookOpen } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Avatar, QueryError, Verified } from './ui';
import { ContentLink, CommentsDialog, MyLibrary } from './content-tools';
import { CreatorFollowButton, FollowList, SafetyTools, ShareButton } from './social-tools';
import { useAuth } from '@/hooks/use-auth';
import { contentsQuery, type ContentItem, type HomeFeedItem } from '@/lib/social-api';
import type { MyProfile, PublicProfile } from '@/lib/genos-api';
import universe from '@/assets/movie-universe.png.asset.json';

export function ReferenceTabs({ items, value, onChange }: { items: readonly string[]; value: string; onChange: (value: string) => void }) {
  return <div className="reference-tabs" role="group" aria-label="Catégories">{items.map(item => <Button key={item} variant="ghost" className="reference-tab" data-active={value === item} aria-pressed={value === item} onClick={() => onChange(item)}>{item}</Button>)}</div>;
}

export function ReferenceSection({ title, icon, children, to = '/movie-box' }: { title: string; icon: ReactNode; children: ReactNode; to?: '/movie-box' | '/shorts' | '/search' }) {
  return <section className="reference-section"><div className="reference-section-heading"><h2>{icon}{title}</h2><Link to={to} search={to === '/shorts' ? { contentId: undefined } : {}}>Tout voir <ChevronRight size={18} /></Link></div>{children}</section>;
}

export function ReferenceMedia({ item }: { item: Pick<ContentItem, 'title' | 'posterUrl' | 'imageUrl' | 'playbackUrl'> }) {
  return <div className="reference-card-media">{item.posterUrl || item.imageUrl ? <img src={item.posterUrl || item.imageUrl || ''} alt={item.title} loading="lazy" /> : item.playbackUrl ? <video src={item.playbackUrl} muted playsInline preload="metadata" /> : <Play className="reference-play" size={30} />}</div>;
}

export function ReferenceRail({ items, shape = 'wide', ranked = false }: { items: (ContentItem | HomeFeedItem)[]; shape?: 'wide' | 'portrait' | 'short'; ranked?: boolean }) {
  if (!items.length) return <div className="reference-empty">Aucune création publiée dans cette catégorie.</div>;
  return <div className={`reference-rail ${shape === 'wide' ? 'reference-rail--wide' : ''}`}>{items.map((item,index) => <article key={item.id} className={`reference-card reference-card--${shape}`}>
    <ContentLink item={item}><ReferenceMedia item={item} />{ranked && <span className="reference-rank">{index + 1}</span>}<h3>{item.title}</h3></ContentLink>
    {shape !== 'short' && <p>{item.creatorName}</p>}
  </article>)}</div>;
}

export function ReferenceFeature({ item }: { item: HomeFeedItem }) {
  const [comments,setComments] = useState(false);
  return <article className="reference-feature"><ContentLink item={item}><ReferenceMedia item={item} /><h1>{item.title}</h1></ContentLink>
    <div className="reference-feature-author"><Link to="/@{$username}" params={{username:item.creatorUsername}}><Avatar name={item.creatorName} url={item.creatorAvatar} /></Link>
      <div className="min-w-0"><Link to="/@{$username}" params={{username:item.creatorUsername}}><p>@{item.creatorUsername}{item.creatorVerified && <Verified />}</p></Link><small>Sur GENOS</small></div>
      <div className="flex items-center gap-1"><CreatorFollowButton profileId={item.creatorId} username={item.creatorUsername} compact /><Button variant="ghost" size="icon" aria-label={`Commentaires de ${item.title}`} title="Commentaires" onClick={() => setComments(true)}><MessageCircle /></Button></div>
    </div><CommentsDialog id={item.id} title={item.title} open={comments} onOpenChange={setComments} />
  </article>;
}

export function ProfilePresentation({ profile, own = false }: { profile: MyProfile | PublicProfile; own?: boolean }) {
  const {user} = useAuth();
  const [tab,setTab] = useState('Tous');
  const [section,setSection] = useState('Contenus');
  const publications = useQuery(contentsQuery({creator:profile.id,limit:50},user?.id ?? null));
  const filters: Record<string,string> = {Vidéos:'video',Shorts:'short',Mangas:'manga',Animés:'anime',Séries:'drama'};
  const items = (publications.data ?? []).filter(item => !filters[tab] || item.contentType === filters[tab]);
  const following = 'followingCount' in profile ? profile.followingCount : undefined;
  return <>
    <div className="reference-banner reference-profile-banner"><img src={profile.bannerUrl || universe.url} alt={`Bannière de ${profile.displayName}`} /><div className="reference-banner-copy"><h2>GENOS</h2><p>{own ? 'Créer • Publier • Regarder' : 'Créateur sur GENOS'}</p></div></div>
    <div className="reference-profile-identity"><div className="reference-profile-avatar"><Avatar name={profile.displayName} url={profile.avatarUrl} size="lg" />{own && <Button asChild variant="outline" size="icon" className="reference-camera"><Link to="/onboarding" aria-label="Changer ma photo de profil" title="Changer ma photo de profil"><Camera /></Link></Button>}</div>
      <div className="reference-profile-text"><h1>{profile.displayName}{profile.isVerified && <Verified />}</h1><p>@{profile.username}</p><div className="reference-stats"><FollowList id={profile.id} mode="followers" count={profile.followersCount} />{following !== undefined && <FollowList id={profile.id} mode="following" count={following} />}<span>{'publicationCount' in profile ? profile.publicationCount : publications.data?.length ?? 0} contenus</span></div><div className="reference-profile-bio">{profile.bio || 'Créateur sur GENOS'}</div></div>
    </div>
    <div className="reference-profile-actions">{own ? <><Button asChild className="reference-cta"><Link to="/publish"><Plus />Publier</Link></Button><Button asChild variant="outline"><Link to="/onboarding"><Pencil />Éditer le profil</Link></Button></> : <CreatorFollowButton profileId={profile.id} username={profile.username} />}<ShareButton path={`/@${profile.username}`} title={profile.displayName} />{!own && <SafetyTools profileId={profile.id} />}</div>
    {own ? <div className="reference-profile-menu">
      {[{label:'Contenus',icon:Play},{label:'Favoris',icon:Bookmark},{label:'Historique',icon:Clock}].map(({label,icon:Icon}) => <Button key={label} variant="ghost" className="reference-menu-item" data-active={section===label} onClick={() => setSection(label)}><Icon />{label}</Button>)}
      <Button asChild variant="ghost" className="reference-menu-item"><Link to="/@{$username}" params={{username:profile.username}}><UserRound />Profil public</Link></Button>
      <Button asChild variant="ghost" className="reference-menu-item"><Link to="/studio"><Layers />IA Studio</Link></Button>
    </div> : null}
    {section !== 'Contenus' ? <MyLibrary /> : <>
      <ReferenceTabs items={own ? ['Tous','Vidéos','Shorts','Mangas','Animés'] : ['Tous','Vidéos','Shorts','Mangas','Séries']} value={tab} onChange={setTab} />
      {publications.isLoading ? <div className="h-48 animate-pulse bg-card" /> : publications.isError ? <QueryError retry={() => void publications.refetch()} /> : own ? <div className="reference-profile-list">{items.length ? items.map(item => <article key={item.id} className="reference-profile-row"><ContentLink item={item}><ReferenceMedia item={item} /></ContentLink><div className="min-w-0"><ContentLink item={item}><h3>{item.title}</h3></ContentLink><p>{item.viewsCount.toLocaleString('fr-FR')} vues{item.publishedAt && ` • ${new Date(item.publishedAt).toLocaleDateString('fr-FR')}`}</p><div className="reference-row-metrics"><span><Heart size={18} />{item.likesCount}</span><span><MessageCircle size={18} />{item.commentsCount}</span></div></div></article>) : <div className="reference-empty">Aucune création publiée pour le moment.</div>}</div> : <>
        <ReferenceSection title={`Créations de ${profile.displayName}`} icon={<Clapperboard />}><ReferenceRail items={items.filter(item => item.contentType !== 'short')} /></ReferenceSection>
        <ReferenceSection title="Nouveautés" icon={<Zap />} to="/shorts"><ReferenceRail items={items.filter(item => item.contentType === 'short')} shape="short" /></ReferenceSection>
      </>}
    </>}
  </>;
}

export const MOVIE_CATEGORIES = [
  {label:'Films',type:'film',icon:Clapperboard},{label:'Séries',type:'video',icon:Video},{label:'Animés',type:'anime',icon:Zap},
  {label:'Dramas',type:'drama',icon:BookOpen},{label:'Mangas',type:'manga',icon:BookOpen},{label:'Tous',type:'',icon:Layers},
] as const;