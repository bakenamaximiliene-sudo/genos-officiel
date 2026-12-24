import { useEffect, useState, useRef, type FormEvent, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, Bookmark, MessageCircle, Play, Pause, Volume2, VolumeX, Maximize2, Trash2, Send, BadgeCheck, Download } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { Avatar } from '@/components/genos/ui';
import { myProfileQuery, recordContentView } from '@/lib/genos-api';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { contentsQuery, commentsQuery, addComment, deleteComment, toggleLike, toggleFavorite, saveProgress, favoritesQuery, historyQuery, recordRecommendationEvent, type ContentItem } from '@/lib/social-api';
import { ShareButton, SafetyTools } from './social-tools';
import { syncViewCount } from '@/lib/view-counts';
import './shorts-feed.css';
import './movie-box-intro.css';
import { AAdsPlacement } from '@/components/genos/aads-ad';
import { saveOfflineVideo, listOfflineVideos } from '@/lib/offline-library';
import { useLanguage } from '@/lib/language';

export function ContentGrid({items}:{items:ContentItem[]}) {
 return items.length ? (
  <div className="grid grid-cols-1 gap-6 sm:grid-cols-2 lg:grid-cols-3">
   {items.map(c => (
    <article key={c.id} className="min-w-0 overflow-hidden rounded-lg border bg-card">
     <ContentLink item={c} className="block">
      <div className="aspect-video overflow-hidden bg-muted">
       {c.posterUrl || c.imageUrl ? (
        <img src={c.posterUrl || c.imageUrl || ''} alt={c.title} className="h-full w-full object-cover" loading="lazy" />
       ) : c.playbackUrl ? (
        <video src={c.playbackUrl} preload="metadata" className="h-full w-full object-cover" />
       ) : (
        <div className="grid h-full place-items-center"><Play className="text-primary" /></div>
       )}
      </div>
      <h3 className="truncate px-4 pt-4 font-semibold">{c.title}</h3>
     </ContentLink>
     <div className="flex items-center justify-between px-4 pb-4 pt-2 text-xs text-muted-foreground">
      <Link to="/@{$username}" params={{username:c.creatorUsername}}>{c.creatorName}</Link>
      <span>{c.likesCount} j’aime</span>
     </div>
    </article>
   ))}
  </div>
 ) : <p className="py-10 text-muted-foreground">Aucune création publiée pour le moment.</p>;
}

export function ContentLink({item,className,children}:{item:Pick<ContentItem,'id'|'contentType'>;className?:string;children:ReactNode}) {
 if (item.contentType === 'short') {
  return <Link to="/shorts" search={{contentId:item.id}} className={className}>{children}</Link>;
 }
 return <Link to="/content/$id" params={{id:String(item.id)}} className={className}>{children}</Link>;
}

export function CreatorContents({id}:{id:number}) {const {user}=useAuth();const q=useQuery(contentsQuery({creator:id,limit:50},user?.id??null));return q.isError?<p role="alert">Publications indisponibles.</p>:<ContentGrid items={q.data??[]} />;}
export function ContentActions({id,liked,favorite,likes,title}:{id:number;liked:boolean;favorite:boolean;likes:number;title:string}) {
 const {user}=useAuth();const client=useQueryClient();const [busy,setBusy]=useState(false);
 const run=async(fn:()=>Promise<void>)=>{setBusy(true);try{await fn();await client.invalidateQueries();}catch(e){toast.error(e instanceof Error?e.message:'Action impossible.');}finally{setBusy(false);}};
 return <div className="flex flex-wrap items-center gap-2 py-4">{user?<><Button variant={liked?'default':'outline'} disabled={busy} onClick={()=>void run(()=>toggleLike(id,liked))}><Heart />{likes}</Button><Button variant={favorite?'default':'outline'} disabled={busy} onClick={()=>void run(()=>toggleFavorite(user.id,id,favorite))}><Bookmark />{favorite?'Enregistré':'Favoris'}</Button></>:<Button asChild variant="outline"><Link to="/sign-in">Se connecter pour aimer</Link></Button>}<ShareButton path={`/content/${id}`} title={title} /><SafetyTools contentId={id} /></div>;
}
export function CommentsDialog({id,title,open,onOpenChange}:{id:number;title:string;open:boolean;onOpenChange:(open:boolean)=>void}) {
 return (
  <Dialog open={open} onOpenChange={onOpenChange}>
   <DialogContent className="genos-comments-sheet">
    <DialogTitle className="sr-only">Commentaires · {title}</DialogTitle>
    <Comments id={id} mode="sheet" enabled={open} />
   </DialogContent>
  </Dialog>
 );
}

export function ResponsiveComments({id}:{id:number;title:string}) {
 return (
  <div className="genos-responsive-comments">
   <Comments id={id} />
  </div>
 );
}

export function Comments({id,mode='embedded',enabled=true}:{id:number;mode?:'embedded'|'sheet'|'compact';enabled?:boolean}) {
 const q=useQuery(commentsQuery(id,enabled));
 const {user}=useAuth();
 const mine=useQuery(myProfileQuery(user?.id??null));
 const client=useQueryClient();
 const [body,setBody]=useState('');
 const [busy,setBusy]=useState(false);
 const isSheet=mode==='sheet';
 const isCompact=mode==='compact';
 function addQuickReaction(emoji:string) { setBody((value)=>`${value}${emoji}`); }

 async function submitComment(event:FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const message=body.trim();
  if(!message)return;
  setBusy(true);
  try {
   await addComment(id,message);
   await recordRecommendationEvent(id,"home","comment").catch(()=>undefined);
   setBody('');
   await client.invalidateQueries({queryKey:['comments',id]});
   await client.invalidateQueries({queryKey:["personalized-contents"]});
  } catch(error) {
   toast.error(error instanceof Error?error.message:'Commentaire non envoyé.');
  } finally {
   setBusy(false);
  }
 }

 return (
  <section className={`comments-panel ${isSheet?'comments-panel--sheet':isCompact?'comments-panel--compact':'comments-panel--embedded'}`}>
   <header className="comments-panel__header">
    {isSheet&&<span className="comments-panel__handle" aria-hidden="true" />}
    {isSheet&&<MessageCircle className="comments-panel__title-icon" size={22} />}
    <h2>Commentaires</h2>
    <span className="comments-panel__count">({q.data?.length??0})</span>
   </header>
   <div className="comments-panel__list">
    {q.isLoading&&<p className="comments-panel__status" role="status">Chargement des commentaires…</p>}
    {q.isError&&<p className="comments-panel__status" role="alert">Commentaires indisponibles.</p>}
    {q.data?.length===0&&!q.isLoading&&!q.isError&&<p className="comments-panel__empty">Aucun commentaire pour le moment.</p>}
    {q.data?.map(comment=>(
     <article key={comment.id} className="comments-panel__row">
      <Avatar
       name={comment.author?.display_name??comment.author?.username??'Compte GENOS'}
       url={comment.author?.avatar_url ?? null}
       size="md"
      />
      <div className="comments-panel__body">
       <div className="comments-panel__meta">
        <Link to="/@{$username}" params={{username:comment.author?.username??''}}>
         {comment.author?.display_name??`@${comment.author?.username??'compte'}`}
        </Link>
        {comment.author?.is_verified&&<BadgeCheck className="comments-panel__verified" size={15} aria-label="Créateur vérifié" />}
        <time dateTime={comment.created_at}>· {formatCommentTime(comment.created_at)}</time>
       </div>
       <p className="comments-panel__bubble"><TextWithLinks text={comment.body} /></p>
       <button type="button" className="comments-panel__reply" onClick={()=>setBody((value)=>value.startsWith("@"+(comment.author?.username??"")+" ")?value:"@"+(comment.author?.username??"compte")+" "+value)}>Répondre</button>
      </div>
      {mine.data?.id===comment.profile_id&&(
       <button
        type="button"
        className="comments-panel__delete"
        title="Supprimer mon commentaire"
        aria-label="Supprimer mon commentaire"
        onClick={()=>void deleteComment(comment.id).then(()=>client.invalidateQueries({queryKey:['comments',id]})).catch(()=>toast.error('Vous ne pouvez supprimer que vos commentaires.'))}
       >
        <Trash2 size={16} />
       </button>
      )}
     </article>
    ))}
   </div>
   <footer className="comments-panel__footer">
    {user ? (
     <>
     <div className="comments-panel__reactions" aria-label="Réactions rapides">{["❤️","🙌","🔥","👏","😢","😍","😮","😂"].map((emoji)=><button key={emoji} type="button" onClick={()=>addQuickReaction(emoji)} aria-label={"Ajouter "+emoji}>{emoji}</button>)}</div>
     <form className="comments-panel__composer" onSubmit={submitComment}>
      <div className="comments-panel__composer-field">
       <textarea
        required
        maxLength={2000}
        rows={1}
        aria-label="Votre commentaire"
        placeholder={isCompact ? `Commenter en tant que ${mine.data?.display_name ?? mine.data?.username ?? "vous"}…` : "Écrire un commentaire…"}
        value={body}
        onChange={event=>setBody(event.target.value)}
       />
       <span className="comments-panel__composer-hint">{body.length}/2000</span>
      </div>
      <Button type="submit" disabled={busy||!body.trim()} aria-label="Envoyer le commentaire" className="comments-panel__send">
       <Send size={18} />
       <span className="sr-only">Envoyer</span>
      </Button>
     </form>
     </>
    ) : (
     <Button asChild variant="link">
      <Link to="/sign-in">Se connecter pour commenter</Link>
     </Button>
    )}
   </footer>
  </section>
 );
}

function formatCommentTime(value:string) {
 const timestamp=new Date(value).getTime();
 if(!Number.isFinite(timestamp))return '';
 const seconds=Math.max(1,Math.round((Date.now()-timestamp)/1000));
 const units:[number,Intl.RelativeTimeFormatUnit][]=[
  [60,'second'],[60,'minute'],[24,'hour'],[7,'day'],[4.345,'week'],[12,'month'],[Number.POSITIVE_INFINITY,'year'],
 ];
 let amount=seconds;
 for(const [limit,unit] of units){
  if(amount<limit||unit==='year'){
   return new Intl.RelativeTimeFormat('fr',{numeric:'auto'}).format(-Math.round(amount),unit);
  }
  amount/=limit;
 }
 return '';
}
export function Player({url,id,title="Vidéo GENOS",posterUrl=null,episodeId=null,resume=0,contentType,trackingEnabled=true,allowDownload=true,playbackMode="direct"}:{url:string;id:number;title?:string;posterUrl?:string|null;episodeId?:number|null;resume?:number;contentType?:string;trackingEnabled?:boolean;allowDownload?:boolean;playbackMode?:"direct"|"embed"}) {
 const {user}=useAuth();const {t}=useLanguage();const last=useRef(0);const lastRecommendationProgress=useRef(0);const recommendationCompletionSent=useRef(false);const videoRef=useRef<HTMLVideoElement>(null);const playerRef=useRef<HTMLDivElement>(null);const timerRef=useRef<number|null>(null);const viewCountSentRef=useRef(false);const queryClient=useQueryClient();const [playing,setPlaying]=useState(false);const [muted,setMuted]=useState(false);const [currentTime,setCurrentTime]=useState(0);const [duration,setDuration]=useState(0);
 const [introPending,setIntroPending]=useState(playbackMode==="direct"&&["film","drama","manga","anime","cartoon"].includes((contentType??"").toLowerCase())&&(contentType??"").toLowerCase()!=="drama");const [introPlaying,setIntroPlaying]=useState(false);const [videoAdStage,setVideoAdStage]=useState<"pre"|"mid"|"post"|null>(playbackMode==="direct"?"pre":null);const midRollShown=useRef(false);const [downloading,setDownloading]=useState(false);const [downloaded,setDownloaded]=useState(false);const [playbackError,setPlaybackError]=useState(false);
 const normalizedType=(contentType??"").toLowerCase();
 const isMovieBoxTitle=["film","drama","manga","anime","cartoon"].includes(normalizedType);
 const isDrama=normalizedType==="drama";const isDirect=playbackMode==="direct";const recommendationSurface=isMovieBoxTitle?"moviebox":"home";
 useEffect(()=>{setIntroPending(isDirect&&isMovieBoxTitle&&!isDrama);setPlaybackError(false);viewCountSentRef.current=false;midRollShown.current=false;setVideoAdStage(isDirect?"pre":null);},[isDirect,isMovieBoxTitle,isDrama,url,episodeId,id]);
 useEffect(()=>{let active=true;setDownloaded(false);if(!user||!allowDownload)return;void listOfflineVideos(user.id).then(items=>{if(active)setDownloaded(items.some(item=>item.contentId===id));}).catch(()=>undefined);return()=>{active=false;};},[user?.id,id,allowDownload]);
 useEffect(()=>()=>{if(timerRef.current!==null)window.clearTimeout(timerRef.current);},[]);
 function playVroom(){
  const AudioContextClass=window.AudioContext;
  if(!AudioContextClass)return;
  const context=new AudioContextClass();
  void context.resume();
  const now=context.currentTime;
  // Vroom moteur cinématique : montée en régime, légère vibration, puis retombée grave.
  const engine=context.createOscillator();
  const harmonic=context.createOscillator();
  const engineGain=context.createGain();
  const harmonicGain=context.createGain();
  const filter=context.createBiquadFilter();
  engine.type="sawtooth";
  engine.frequency.setValueAtTime(58,now);
  engine.frequency.exponentialRampToValueAtTime(168,now+0.72);
  engine.frequency.exponentialRampToValueAtTime(92,now+1.9);
  harmonic.type="triangle";
  harmonic.frequency.setValueAtTime(116,now);
  harmonic.frequency.exponentialRampToValueAtTime(336,now+0.72);
  harmonic.frequency.exponentialRampToValueAtTime(184,now+1.9);
  filter.type="lowpass";
  filter.frequency.setValueAtTime(520,now);
  filter.frequency.exponentialRampToValueAtTime(1550,now+0.65);
  filter.frequency.exponentialRampToValueAtTime(620,now+1.95);
  filter.Q.value=1.1;
  engineGain.gain.setValueAtTime(0.0001,now);
  engineGain.gain.exponentialRampToValueAtTime(0.19,now+0.14);
  engineGain.gain.setValueAtTime(0.15,now+0.72);
  engineGain.gain.exponentialRampToValueAtTime(0.0001,now+2.08);
  harmonicGain.gain.setValueAtTime(0.0001,now);
  harmonicGain.gain.exponentialRampToValueAtTime(0.055,now+0.18);
  harmonicGain.gain.exponentialRampToValueAtTime(0.0001,now+1.95);
  engine.connect(filter);harmonic.connect(filter);
  filter.connect(engineGain);engineGain.connect(context.destination);
  harmonic.connect(harmonicGain);harmonicGain.connect(context.destination);
  engine.start(now);harmonic.start(now);
  engine.stop(now+2.12);harmonic.stop(now+2.02);
  window.setTimeout(()=>void context.close(),2400);
 }
 function beginPlayback(){
  const video=videoRef.current;if(!video)return;
  if(!introPending){void video.play().catch(()=>undefined);return;}
  setIntroPlaying(true);
  playVroom();
  timerRef.current=window.setTimeout(()=>{
   setIntroPending(false);setIntroPlaying(false);
   void video.play().catch(()=>undefined);
  },1500);
 }
 function continueAfterVideoAd(){
  const stage=videoAdStage;
  setVideoAdStage(null);
  const video=videoRef.current;
  if(!video)return;
  if(stage==="post"){video.currentTime=0;setIntroPending(isMovieBoxTitle&&!isDrama);}
  if(stage==="pre"&&introPending){beginPlayback();return;}
  void video.play().catch(()=>setPlaybackError(true));
 }
 return <div ref={playerRef} className="genos-player-wrap group relative isolate w-full overflow-hidden bg-black text-white">
  {isDirect ? <video
    ref={videoRef}
    key={url}
    src={url}
    poster={posterUrl ?? undefined}
    controls={false}
    playsInline
    preload="metadata"
    className="aspect-video w-full bg-background"
    onLoadedMetadata={e=>{setDuration(Number.isFinite(e.currentTarget.duration)?e.currentTarget.duration:0);if(resume>0&&resume<e.currentTarget.duration)e.currentTarget.currentTime=resume;}}
    onError={()=>setPlaybackError(true)}
    onPlay={e=>{
      setPlaying(true);
      const video=e.currentTarget;
      if(isMovieBoxTitle&&!isDrama&&introPending&&!introPlaying){
        video.pause();setIntroPlaying(true);playVroom();
        timerRef.current=window.setTimeout(()=>{setIntroPending(false);setIntroPlaying(false);void video.play().catch(()=>undefined);},1500);
        return;
      }
      if(trackingEnabled&&id>0)void recordRecommendationEvent(id,recommendationSurface,"watch_start").catch(()=>undefined);
    }}
    onSeeked={e=>{const video=e.currentTarget;if(isMovieBoxTitle&&!isDrama&&video.currentTime<=0.5&&!introPlaying&&!introPending){video.pause();setIntroPending(true);}}}
    onTimeUpdate={e=>{
      const v=e.currentTarget;
      setCurrentTime(v.currentTime);
      if(trackingEnabled&&id>0&&v.currentTime>=3&&!viewCountSentRef.current){viewCountSentRef.current=true;void recordContentView(id).then(count=>{if(count!==null)syncViewCount(queryClient,id,count);else viewCountSentRef.current=false;});}
      if(v.currentTime>=60&&!midRollShown.current&&videoAdStage===null){midRollShown.current=true;v.pause();setVideoAdStage("mid");}
      if(trackingEnabled&&id>0&&Number.isFinite(v.duration)&&v.duration>0){
        if(v.currentTime+0.75<lastRecommendationProgress.current){
          recommendationCompletionSent.current=false;
          void recordRecommendationEvent(id,recommendationSurface,"replay").catch(()=>undefined);
        }
        const ratio=Math.min(1,v.currentTime/v.duration);
        if(ratio>=0.9&&!recommendationCompletionSent.current){
          recommendationCompletionSent.current=true;
          void recordRecommendationEvent(id,recommendationSurface,"watch_complete",v.currentTime,ratio).catch(()=>undefined);
        }else if(v.currentTime-lastRecommendationProgress.current>=15){
          void recordRecommendationEvent(id,recommendationSurface,"watch_progress",v.currentTime,ratio).catch(()=>undefined);
        }
        lastRecommendationProgress.current=v.currentTime;
      }
      if(trackingEnabled&&user&&v.currentTime-last.current>10){
        last.current=v.currentTime;
        void saveProgress(user.id,id,v.currentTime,Number.isFinite(v.duration)?v.duration:null,episodeId);
      }
    }}
    onEnded={e=>{
      setPlaying(false);
      if(trackingEnabled&&id>0&&!recommendationCompletionSent.current){recommendationCompletionSent.current=true;void recordRecommendationEvent(id,recommendationSurface,"watch_complete",e.currentTarget.duration,1).catch(()=>undefined);}
      if(isMovieBoxTitle&&!isDrama){e.currentTarget.currentTime=0;setIntroPending(true);}
      setVideoAdStage("post");
    }}
    onPause={e=>{setPlaying(false);const v=e.currentTarget;if(isMovieBoxTitle&&!isDrama&&v.currentTime>0.5&&v.currentTime<v.duration-0.5&&!introPlaying&&!introPending)setIntroPending(true);if(trackingEnabled&&user)void saveProgress(user.id,id,v.currentTime,Number.isFinite(v.duration)?v.duration:null,episodeId);}}
  /> : <div className="aspect-video w-full bg-black"><iframe key={url} src={url} title={title} allow="autoplay; fullscreen; picture-in-picture" allowFullScreen referrerPolicy="strict-origin-when-cross-origin" className="h-full w-full border-0 bg-black" /></div>}
  {isDirect&&<><div className="pointer-events-none absolute inset-x-0 bottom-0 h-28 bg-gradient-to-t from-black/90 via-black/35 to-transparent"/><span className="absolute right-3 top-3 rounded-lg border border-violet-400/40 bg-black/65 px-2.5 py-1 text-xs font-black text-violet-300">HD</span>{!introPending&&!introPlaying&&<button type="button" onClick={()=>{const v=videoRef.current;if(v){if(v.paused)void v.play().catch(()=>setPlaybackError(true));else v.pause();}}} aria-label={playing?"Pause":"Lecture"} className="absolute left-1/2 top-1/2 grid h-16 w-16 -translate-x-1/2 -translate-y-1/2 place-items-center rounded-full bg-black/60 text-white shadow-xl backdrop-blur-sm">{playing?<Pause size={30} fill="currentColor"/>:<Play size={30} fill="currentColor"/>}</button>}<div className="absolute inset-x-0 bottom-0 z-10 px-3 pb-3 pt-8 sm:px-5"><input aria-label="Progression de la vidéo" type="range" min={0} max={duration||1} step={0.1} value={Math.min(currentTime,duration||0)} onChange={e=>{const v=videoRef.current;if(v){v.currentTime=Number(e.target.value);setCurrentTime(v.currentTime);}}} className="mb-2 h-1.5 w-full cursor-pointer accent-violet-600"/><div className="flex items-center gap-3 text-xs font-semibold"><span className="tabular-nums">{Math.floor(currentTime/60)}:{String(Math.floor(currentTime%60)).padStart(2,"0")}</span><button type="button" onClick={()=>{const v=videoRef.current;if(v){if(v.paused)void v.play().catch(()=>undefined);else v.pause();}}} aria-label={playing?"Pause":"Lecture"}>{playing?<Pause size={19}/>:<Play size={19} fill="currentColor"/>}</button><span className="mr-auto tabular-nums text-white/75">{Math.floor(duration/60)}:{String(Math.floor(duration%60)).padStart(2,"0")}</span><button type="button" onClick={()=>{const v=videoRef.current;if(v){v.muted=!v.muted;setMuted(v.muted);}}} aria-label={muted?"Activer le son":"Couper le son"}>{muted?<VolumeX size={19}/>:<Volume2 size={19}/>}</button><button type="button" onClick={()=>{const p=playerRef.current;if(!p)return;if(document.fullscreenElement)void document.exitFullscreen();else void p.requestFullscreen();}} aria-label="Plein écran"><Maximize2 size={19}/></button></div></div></>}
  {isDirect&&playbackError&&<div className="absolute inset-0 z-20 flex flex-col items-center justify-center gap-3 bg-black/90 p-5 text-center text-white"><p className="text-sm font-semibold">Cette vidéo ne peut pas être lue avec cette source.</p><button type="button" className="rounded-full bg-violet-600 px-4 py-2 text-xs font-bold" onClick={()=>{const video=videoRef.current;if(!video)return;setPlaybackError(false);video.load();void video.play().catch(()=>setPlaybackError(true));}}>Réessayer</button></div>}
  {isDirect&&user&&allowDownload&&!downloaded&&<div className="mt-3 flex justify-end"><Button type="button" variant="outline" disabled={downloading} onClick={()=>{setDownloading(true);void saveOfflineVideo({userId:user.id,contentId:id,title,sourceUrl:url,posterUrl}).then(()=>{setDownloaded(true);toast.success(t("player.saved"));}).catch(error=>toast.error(error instanceof Error?error.message:t("player.downloadError"))).finally(()=>setDownloading(false));}}><Download size={16}/>{downloading?t("player.saving"):t("player.download")}</Button></div>}
  {isDirect&&isMovieBoxTitle&&<div className="genos-movie-watermark" aria-label="Movie by GENOS"><span className="genos-movie-watermark-g">G</span><span className="genos-movie-watermark-label">MOVIE BY GENOS</span></div>}
  {isDirect&&videoAdStage&&<div className="absolute inset-0 z-30 flex flex-col items-center justify-center gap-4 bg-black/95 p-5 text-center"><span className="rounded-full border border-violet-400/40 bg-violet-500/15 px-3 py-1 text-[10px] font-bold uppercase tracking-[.2em] text-violet-200">Publicité · HilltopAds</span><div className="max-w-md"><h3 className="text-lg font-black text-white">{videoAdStage==="pre"?"Avant votre vidéo":videoAdStage==="mid"?"Pause publicitaire":"Fin de la vidéo"}</h3><p className="mt-2 text-sm text-slate-300">Soutenez GENOS. Consultez l’annonce sponsorisée, puis reprenez votre lecture.</p></div><a href="https://delicious-group.com/dnm/FxzVd.G/NXvbZiGgUA/oeimk9kuEZaUwl/kFPPT/c/3UNhzaIb4JM/DbUstrN/zCcy3aMijIgWwKO/Qr" target="_blank" rel="sponsored noopener noreferrer" className="rounded-xl border border-violet-300/40 bg-violet-600/20 px-5 py-3 text-sm font-bold text-white hover:bg-violet-600/35">Voir la publicité</a><button type="button" onClick={continueAfterVideoAd} className="rounded-xl bg-white px-5 py-3 text-sm font-bold text-black">{videoAdStage==="post"?"Revoir la vidéo":"Continuer la vidéo"}</button><p className="text-[10px] text-slate-500">Annonce cliquable · la lecture ne démarre pas automatiquement</p></div>}
  {isDirect&&introPending&&!introPlaying&&<button type="button" className="genos-intro-start" onClick={beginPlayback} aria-label="Lancer la vidéo"><span className="genos-intro-start-icon">▶</span><span>Lire</span></button>}
  {isDirect&&introPlaying&&<div className="genos-intro-overlay genos-intro-overlay--cinematic" role="status" aria-label="Introduction GENOS">
   <span className="genos-intro-light-trail" aria-hidden="true" />
   <span className="genos-intro-cinematic-logo">GENOS</span>
  </div>}
 </div>;
}
export function MyLibrary() {
 const {user}=useAuth();const fav=useQuery(favoritesQuery(user?.id??null));const history=useQuery(historyQuery(user?.id??null));const all=useQuery(contentsQuery({limit:50},user?.id??null));const [tab,setTab]=useState('history');
 return <section className="mt-10"><div className="flex gap-2 mb-5"><Button variant={tab==='history'?'default':'outline'} onClick={()=>setTab('history')}>Reprendre</Button><Button variant={tab==='favorites'?'default':'outline'} onClick={()=>setTab('favorites')}>Favoris</Button></div>{tab==='favorites'?<ContentGrid items={(all.data??[]).filter(c=>fav.data?.includes(c.id))} />:<div className="grid gap-3">{history.data?.length?history.data.map(h=><Link key={h.content_id} to="/content/$id" params={{id:String(h.content_id)}} className="flex justify-between border-b py-3"><span>{h.content?.title}</span><span className="text-muted-foreground">{Math.floor(h.position_seconds)} s</span></Link>):<p className="text-muted-foreground">Aucune lecture récente.</p>}</div>}</section>;
}
