import { useState, useRef, type FormEvent, type ReactNode } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Heart, Bookmark, MessageCircle, Play, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { Avatar } from '@/components/genos/ui';
import { myProfileQuery } from '@/lib/genos-api';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { contentsQuery, commentsQuery, addComment, deleteComment, toggleLike, toggleFavorite, saveProgress, favoritesQuery, historyQuery, type ContentItem } from '@/lib/social-api';
import { ShareButton, SafetyTools } from './social-tools';
import './shorts-feed.css';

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

export function Comments({id,mode='embedded',enabled=true}:{id:number;mode?:'embedded'|'sheet';enabled?:boolean}) {
 const q=useQuery(commentsQuery(id,enabled));
 const {user}=useAuth();
 const mine=useQuery(myProfileQuery(user?.id??null));
 const client=useQueryClient();
 const [body,setBody]=useState('');
 const [busy,setBusy]=useState(false);
 const isSheet=mode==='sheet';

 async function submitComment(event:FormEvent<HTMLFormElement>) {
  event.preventDefault();
  const message=body.trim();
  if(!message)return;
  setBusy(true);
  try {
   await addComment(id,message);
   setBody('');
   await client.invalidateQueries({queryKey:['comments',id]});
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
    <h2>Commentaires</h2>
    <span className="comments-panel__count">{q.data?.length??0}</span>
   </header>
   <div className="comments-panel__list">
    {q.isLoading&&<p className="comments-panel__status" role="status">Chargement des commentaires…</p>}
    {q.isError&&<p className="comments-panel__status" role="alert">Commentaires indisponibles.</p>}
    {q.data?.length===0&&!q.isLoading&&!q.isError&&<p className="comments-panel__empty">Aucun commentaire pour le moment.</p>}
    {q.data?.map(comment=>(
     <article key={comment.id} className="comments-panel__row">
      <Avatar
       name={comment.author?.display_name??comment.author?.username??'Compte GENOS'}
       url={comment.author?.avatar_url}
       size="md"
      />
      <div className="comments-panel__body">
       <div className="comments-panel__meta">
        <Link to="/@{$username}" params={{username:comment.author?.username??''}}>
         {comment.author?.display_name??`@${comment.author?.username??'compte'}`}
        </Link>
        {comment.author?.username&&<span>@{comment.author.username}</span>}
        <time dateTime={comment.created_at}>{formatCommentTime(comment.created_at)}</time>
       </div>
       <p className="comments-panel__bubble">{comment.body}</p>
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
     <form className="comments-panel__composer" onSubmit={submitComment}>
      <input
       required
       maxLength={2000}
       aria-label="Votre commentaire"
       placeholder="Commenter…"
       value={body}
       onChange={event=>setBody(event.target.value)}
      />
      <Button disabled={busy||!body.trim()} aria-label="Envoyer le commentaire">
       <MessageCircle size={17} />
       <span className="sr-only">Envoyer</span>
      </Button>
     </form>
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
 for(let index=0;index<units.length;index++){
  const [limit,unit]=units[index];
  if(amount<limit||index===units.length-1){
   return new Intl.RelativeTimeFormat('fr',{numeric:'auto'}).format(-Math.round(amount),unit);
  }
  amount/=limit;
 }
 return '';
}
export function Player({url,id,episodeId=null,resume=0}:{url:string;id:number;episodeId?:number|null;resume?:number}) {
 const {user}=useAuth();const last=useRef(0);
 return <video key={url} src={url} controls playsInline preload="metadata" className="aspect-video w-full bg-background" onLoadedMetadata={e=>{if(resume>0&&resume<e.currentTarget.duration)e.currentTarget.currentTime=resume;}} onTimeUpdate={e=>{const v=e.currentTarget;if(user&&v.currentTime-last.current>10){last.current=v.currentTime;void saveProgress(user.id,id,v.currentTime,Number.isFinite(v.duration)?v.duration:null,episodeId);}}} onPause={e=>{const v=e.currentTarget;if(user)void saveProgress(user.id,id,v.currentTime,Number.isFinite(v.duration)?v.duration:null,episodeId);}} />;
}
export function MyLibrary() {
 const {user}=useAuth();const fav=useQuery(favoritesQuery(user?.id??null));const history=useQuery(historyQuery(user?.id??null));const all=useQuery(contentsQuery({limit:50},user?.id??null));const [tab,setTab]=useState('history');
 return <section className="mt-10"><div className="flex gap-2 mb-5"><Button variant={tab==='history'?'default':'outline'} onClick={()=>setTab('history')}>Reprendre</Button><Button variant={tab==='favorites'?'default':'outline'} onClick={()=>setTab('favorites')}>Favoris</Button></div>{tab==='favorites'?<ContentGrid items={(all.data??[]).filter(c=>fav.data?.includes(c.id))} />:<div className="grid gap-3">{history.data?.length?history.data.map(h=><Link key={h.content_id} to="/content/$id" params={{id:String(h.content_id)}} className="flex justify-between border-b py-3"><span>{h.content?.title}</span><span className="text-muted-foreground">{Math.floor(h.position_seconds)} s</span></Link>):<p className="text-muted-foreground">Aucune lecture récente.</p>}</div>}</section>;
}
