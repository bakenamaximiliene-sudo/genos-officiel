import { useEffect, useState, useRef, type FormEvent, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, Bookmark, MessageCircle, Play, Trash2, Send, BadgeCheck, Download } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { Avatar } from '@/components/genos/ui';
import { myProfileQuery } from '@/lib/genos-api';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { contentsQuery, commentsQuery, addComment, deleteComment, toggleLike, toggleFavorite, saveProgress, favoritesQuery, historyQuery, recordRecommendationEvent, type ContentItem } from '@/lib/social-api';
import { ShareButton, SafetyTools } from './social-tools';
import './shorts-feed.css';
import './movie-box-intro.css';
import { AAdsPlacement } from '@/components/genos/aads-ad';
import { saveOfflineVideo } from '@/lib/offline-library';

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

export function ResponsiveComments({id,title}:{id:number;title:string}) {
 const [open,setOpen]=useState(false);
 const count=useQuery(commentsQuery(id));
 return (
  <div className="genos-responsive-comments">
   <div className="genos-responsive-comments__desktop"><Comments id={id} /></div>
   <div className="genos-responsive-comments__mobile">
    <button type="button" className="genos-mobile-comments-trigger" onClick={()=>setOpen(true)}>
     <MessageCircle size={20} />
     <span>Voir les commentaires</span>
     <strong>{count.data?.length??0}</strong>
    </button>
    <CommentsDialog id={id} title={title} open={open} onOpenChange={setOpen} />
   </div>
  </div>
 );
}

export function Comments({id,mode='embedded',enabled=true}:{id:number;mode?:'embedded'|'sheet';enabled?:boolean}) {
 const q=useQuery(commentsQuery(id,enabled));
 const {user}=useAuth();
 const mine=useQuery(myProfileQuery(user?.id??null));
 const client=useQueryClient();
 const [body,setBody]=useState('');
 const [busy,setBusy]=useState(false);
 const isSheet=mode==='sheet';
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
  <section className={`comments-panel ${isSheet?'comments-panel--sheet':'comments-panel--embedded'}`}>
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
        placeholder={`Écrire un commentaire…`}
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
export function Player({url,id,title="Vidéo GENOS",posterUrl=null,episodeId=null,resume=0,contentType}:{url:string;id:number;title?:string;posterUrl?:string|null;episodeId?:number|null;resume?:number;contentType?:string}) {
 const {user}=useAuth();const last=useRef(0);const lastRecommendationProgress=useRef(0);const recommendationCompletionSent=useRef(false);const videoRef=useRef<HTMLVideoElement>(null);const timerRef=useRef<number|null>(null);
 const [introPending,setIntroPending]=useState(false);const [introPlaying,setIntroPlaying]=useState(false);const [videoAdVisible,setVideoAdVisible]=useState(false);const [downloading,setDownloading]=useState(false);
 const normalizedType=(contentType??"").toLowerCase();
 const isMovieBoxTitle=["film","drama","manga","anime","cartoon","video"].includes(normalizedType);
 const isDrama=normalizedType==="drama";
 useEffect(()=>{setIntroPending(isMovieBoxTitle&&!isDrama);},[isMovieBoxTitle,isDrama,url,episodeId]);
 useEffect(()=>()=>{if(timerRef.current!==null)window.clearTimeout(timerRef.current);},[]);
 function playOuKling(){
  const AudioContextClass=window.AudioContext;
  if(!AudioContextClass)return;
  const context=new AudioContextClass();
  void context.resume();
  const now=context.currentTime;
  // Stable synthesized low "Ou" vowel, followed by a bright metallic three-part chime.
  const voice=context.createOscillator();const voiceGain=context.createGain();const voiceFilter=context.createBiquadFilter();
  voice.type="sawtooth";voice.frequency.setValueAtTime(112,now);voice.frequency.exponentialRampToValueAtTime(96,now+0.48);
  voiceFilter.type="lowpass";voiceFilter.frequency.setValueAtTime(720,now);voiceFilter.Q.value=0.7;
  voiceGain.gain.setValueAtTime(0.0001,now);voiceGain.gain.exponentialRampToValueAtTime(0.16,now+0.12);voiceGain.gain.setValueAtTime(0.13,now+0.34);voiceGain.gain.exponentialRampToValueAtTime(0.0001,now+0.62);
  voice.connect(voiceFilter);voiceFilter.connect(voiceGain);voiceGain.connect(context.destination);voice.start(now);voice.stop(now+0.64);
  [880,1320,1760].forEach((frequency,index)=>{
   const chime=context.createOscillator();const gain=context.createGain();const start=now+0.52+index*0.018;
   chime.type="sine";chime.frequency.setValueAtTime(frequency,start);
   gain.gain.setValueAtTime(0.0001,start);gain.gain.exponentialRampToValueAtTime(index===0?0.12:0.065,start+0.012);gain.gain.exponentialRampToValueAtTime(0.0001,start+0.62-index*0.08);
   chime.connect(gain);gain.connect(context.destination);chime.start(start);chime.stop(start+0.66);
  });
  window.setTimeout(()=>void context.close(),1800);
 }
 function beginPlayback(){
  const video=videoRef.current;if(!video)return;
  if(!introPending){void video.play().catch(()=>undefined);return;}
  setIntroPlaying(true);
  playOuKling();
  timerRef.current=window.setTimeout(()=>{
   setIntroPending(false);setIntroPlaying(false);
   void video.play().catch(()=>undefined);
  },5000);
 }
 return <div className="genos-player-wrap">
  <video
    ref={videoRef}
    key={url}
    src={url}
    controls={!introPending&&!introPlaying}
    playsInline
    preload="metadata"
    className="aspect-video w-full bg-background"
    onLoadedMetadata={e=>{if(resume>0&&resume<e.currentTarget.duration)e.currentTarget.currentTime=resume;}}
    onPlay={e=>{
      const video=e.currentTarget;
      if(isMovieBoxTitle&&!isDrama&&introPending&&!introPlaying){
        video.pause();setIntroPlaying(true);playOuKling();
        timerRef.current=window.setTimeout(()=>{setIntroPending(false);setIntroPlaying(false);void video.play().catch(()=>undefined);},5000);
        return;
      }
      if(isMovieBoxTitle)void recordRecommendationEvent(id,"moviebox","watch_start").catch(()=>undefined);
    }}
    onSeeked={e=>{const video=e.currentTarget;if(isMovieBoxTitle&&!isDrama&&video.currentTime<=0.5&&!introPlaying&&!introPending){video.pause();setIntroPending(true);}}}
    onTimeUpdate={e=>{
      const v=e.currentTarget;
      if(v.currentTime>=60)setVideoAdVisible(true);
      if(isMovieBoxTitle&&Number.isFinite(v.duration)&&v.duration>0){
        if(v.currentTime+0.75<lastRecommendationProgress.current){
          recommendationCompletionSent.current=false;
          void recordRecommendationEvent(id,"moviebox","replay").catch(()=>undefined);
        }
        const ratio=Math.min(1,v.currentTime/v.duration);
        if(ratio>=0.9&&!recommendationCompletionSent.current){
          recommendationCompletionSent.current=true;
          void recordRecommendationEvent(id,"moviebox","watch_complete",v.currentTime,ratio).catch(()=>undefined);
        }else if(v.currentTime-lastRecommendationProgress.current>=15){
          void recordRecommendationEvent(id,"moviebox","watch_progress",v.currentTime,ratio).catch(()=>undefined);
        }
        lastRecommendationProgress.current=v.currentTime;
      }
      if(user&&v.currentTime-last.current>10){
        last.current=v.currentTime;
        void saveProgress(user.id,id,v.currentTime,Number.isFinite(v.duration)?v.duration:null,episodeId);
      }
    }}
    onEnded={e=>{
      if(isMovieBoxTitle&&!recommendationCompletionSent.current){recommendationCompletionSent.current=true;void recordRecommendationEvent(id,"moviebox","watch_complete",e.currentTarget.duration,1).catch(()=>undefined);}
      if(isMovieBoxTitle&&!isDrama){e.currentTarget.currentTime=0;setIntroPending(true);}
    }}
    onPause={e=>{const v=e.currentTarget;if(isMovieBoxTitle&&!isDrama&&v.currentTime>0.5&&v.currentTime<v.duration-0.5&&!introPlaying&&!introPending)setIntroPending(true);if(user)void saveProgress(user.id,id,v.currentTime,Number.isFinite(v.duration)?v.duration:null,episodeId);}}
  />
  {user&&<div className="mt-3 flex justify-end"><Button type="button" variant="outline" disabled={downloading} onClick={()=>{setDownloading(true);void saveOfflineVideo({userId:user.id,contentId:id,title,sourceUrl:url,posterUrl}).then(()=>toast.success("Vidéo enregistrée dans Ma bibliothèque GENOS.")).catch(error=>toast.error(error instanceof Error?error.message:"Téléchargement impossible.")).finally(()=>setDownloading(false));}}><Download size={16}/>{downloading?"Enregistrement…":"Télécharger dans GENOS"}</Button></div>}
  {isMovieBoxTitle&&<div className="genos-movie-watermark" aria-label="Movie by GENOS"><span className="genos-movie-watermark-g">G</span><span className="genos-movie-watermark-label">MOVIE BY GENOS</span></div>}
  {videoAdVisible&&<div className="mt-3"><AAdsPlacement placement="video" /></div>}
  {introPending&&!introPlaying&&<button type="button" className="genos-intro-start" onClick={beginPlayback} aria-label="Lancer la vidéo"><span className="genos-intro-start-icon">▶</span><span>Lire</span></button>}
  {introPlaying&&<div className="genos-intro-overlay genos-intro-overlay--cinematic" role="status" aria-label="Introduction GENOS">
   <span className="genos-intro-light-trail" aria-hidden="true" />
   <span className="genos-intro-cinematic-logo">GENOS</span>
  </div>}
 </div>;
}
export function MyLibrary() {
 const {user}=useAuth();const fav=useQuery(favoritesQuery(user?.id??null));const history=useQuery(historyQuery(user?.id??null));const all=useQuery(contentsQuery({limit:50},user?.id??null));const [tab,setTab]=useState('history');
 return <section className="mt-10"><div className="flex gap-2 mb-5"><Button variant={tab==='history'?'default':'outline'} onClick={()=>setTab('history')}>Reprendre</Button><Button variant={tab==='favorites'?'default':'outline'} onClick={()=>setTab('favorites')}>Favoris</Button></div>{tab==='favorites'?<ContentGrid items={(all.data??[]).filter(c=>fav.data?.includes(c.id))} />:<div className="grid gap-3">{history.data?.length?history.data.map(h=><Link key={h.content_id} to="/content/$id" params={{id:String(h.content_id)}} className="flex justify-between border-b py-3"><span>{h.content?.title}</span><span className="text-muted-foreground">{Math.floor(h.position_seconds)} s</span></Link>):<p className="text-muted-foreground">Aucune lecture récente.</p>}</div>}</section>;
}
