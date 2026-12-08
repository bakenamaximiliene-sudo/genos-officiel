import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Share2, Flag, Ban, LoaderCircle, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/hooks/use-auth';
import { myProfileQuery, setFollow } from '@/lib/genos-api';
import { followListQuery, followedProfileIdsQuery, notificationsQuery, markNotificationsRead, shareUrl, report, setBlock, isBlockedQuery } from '@/lib/social-api';

export function CreatorFollowButton({ profileId, username, compact = false }: { profileId: number; username: string; compact?: boolean }) {
 const {user}=useAuth(); const client=useQueryClient(); const mine=useQuery(myProfileQuery(user?.id??null));
 const followed=useQuery(followedProfileIdsQuery(mine.data?.id??null,user?.id??null)); const [busy,setBusy]=useState(false);
 const isOwnProfile=mine.data?.id===profileId; const isFollowing=followed.data?.includes(profileId)??false;
 const size=compact?'h-9 px-3 text-[11px]':'h-10 px-5 text-xs';
 const base=`inline-flex shrink-0 items-center justify-center gap-1.5 rounded-full ${size} font-semibold transition disabled:cursor-wait disabled:opacity-60`;
 if(isOwnProfile)return null;
 if(!user)return <Link to="/sign-in" className={`${base} purple-button`} aria-label={`Se connecter pour suivre @${username}`}>Suivre</Link>;
 if(mine.isLoading)return <button type="button" disabled className={`${base} purple-button`}><LoaderCircle size={14} className="animate-spin" />Suivre</button>;
 if(mine.isError)return <button type="button" onClick={()=>void mine.refetch()} className={`${base} border border-red-300/20 text-red-200`} title="Réessayer le chargement du profil">Réessayer</button>;
 if(!mine.data)return <Link to="/onboarding" className={`${base} border border-white/15 bg-white/[.04] text-white`} title="Créez votre profil GENOS pour suivre des créateurs">Créer un profil</Link>;
 if(followed.isLoading)return <button type="button" disabled className={`${base} purple-button`}><LoaderCircle size={14} className="animate-spin" />Suivre</button>;
 if(followed.isError)return <button type="button" onClick={()=>void followed.refetch()} className={`${base} border border-red-300/20 text-red-200`} title="Réessayer le chargement des abonnements">Réessayer</button>;
 async function toggle(event?: { stopPropagation: () => void }) {
  event?.stopPropagation();
  const viewerId=mine.data!.id; const key=['followed-profile-ids',viewerId,user?.id??null]; const next=!isFollowing;
  setBusy(true);
  const previous=client.getQueryData<number[]>(key);
  client.setQueryData<number[]>(key,(ids=[])=>next?[...new Set([...ids,profileId])]:ids.filter((id)=>id!==profileId));
  try {
   try { await setFollow(viewerId,profileId,next); }
   catch(e) { const code=(e as {code?:string})?.code; if(!(next&&code==='23505')) throw e; }
   await Promise.all([
    client.invalidateQueries({queryKey:['followed-profile-ids']}),
    client.invalidateQueries({queryKey:['home-feed']}),
    client.invalidateQueries({queryKey:['home-overview']}),
    client.invalidateQueries({queryKey:['search-profiles']}),
    client.invalidateQueries({queryKey:['public-profile']}),
    client.invalidateQueries({queryKey:['my-profile']}),
   ]);
   toast.success(next?`Vous suivez @${username}.`:`Vous ne suivez plus @${username}.`);
  } catch(e) {
   client.setQueryData(key,previous);
   const message=(e as {message?:string})?.message;
   toast.error(message?`Action impossible : ${message}`:'Action impossible. Réessayez.');
  }
  finally { setBusy(false); }
 }
 return <button type="button" disabled={busy} onClick={(e)=>void toggle(e)} className={`${base} ${isFollowing?'border border-white/15 bg-white/[.04] text-white hover:border-red-300/30 hover:text-red-200':'purple-button'}`} aria-label={isFollowing?`Ne plus suivre @${username}`:`Suivre @${username}`} title={isFollowing?'Cliquer pour ne plus suivre':'Suivre ce créateur'}>
  {busy?<LoaderCircle size={14} className="animate-spin" />:<Users size={14} />}{isFollowing?'Abonné·e':'Suivre'}
 </button>;
}

export function ShareButton({ path, title }: { path: string; title: string }) {
 return <Button variant="ghost" size="icon" title="Partager" aria-label="Partager" onClick={() => void shareUrl(path,title).then(r => { if(r==='copied') toast.success('Lien copié.'); }).catch(() => toast.error('Partage indisponible.'))}><Share2 /></Button>;
}
export function NotificationBell() {
 const {user}=useAuth(); const q=useQuery(notificationsQuery(user?.id??null)); const client=useQueryClient(); const [open,setOpen]=useState(false);
 return <><Button variant="ghost" size="icon" aria-label="Notifications" title="Notifications" className="relative" onClick={()=>{setOpen(true); void markNotificationsRead().then(()=>client.invalidateQueries({queryKey:['notifications']}));}}><Bell />{q.data?.some(n=>!n.read_at)&&<span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-primary" />}</Button><Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogTitle>Notifications</DialogTitle><div className="max-h-96 overflow-y-auto space-y-3">{q.isError?<p>Notifications indisponibles.</p>:q.data?.length?q.data.map(n=><div key={n.id} className="flex items-start gap-3 border-b py-3 text-sm"><Link to="/@{$username}" params={{username:n.actor?.username??''}} className="shrink-0" aria-label={`Voir le profil de ${n.actor?.display_name??'ce créateur'}`}>{n.actor?.avatar_url ? <img src={n.actor.avatar_url} alt={`Photo de profil de ${n.actor.display_name??'ce créateur'}`} className="h-12 w-12 shrink-0 rounded-full object-cover" /> : <span aria-label={`Avatar de ${n.actor?.display_name??'GENOS'}`} className="grid h-12 w-12 shrink-0 place-items-center rounded-full border border-violet-300/20 bg-violet-500/15 font-semibold text-violet-200">{(n.actor?.display_name??'G').slice(0,1).toUpperCase()}</span>}</Link><div className="min-w-0 flex-1"><p><Link to="/@{$username}" params={{username:n.actor?.username??''}} className="font-semibold text-foreground hover:underline">{n.actor?.display_name??'Un créateur'}</Link> {({follow:'vous suit.',like:'a aimé votre publication.',comment:'a commenté votre publication.',publication:'a publié une création.'} as Record<string,string>)[n.type]??'a interagi avec vous.'}</p>{n.content_id&&<Button asChild variant="link" className="h-auto px-0 py-1"><Link to="/content/$id" params={{id:String(n.content_id)}}>Voir la publication</Link></Button>}</div></div>):<p className="text-muted-foreground">Aucune notification.</p>}</div></DialogContent></Dialog></>;
}
export function FollowList({id,mode,count}:{id:number;mode:'followers'|'following';count:number}) {
 const [open,setOpen]=useState(false); const q=useQuery({...followListQuery(id,mode),enabled:open});
 return <><Button variant="outline" className="h-auto justify-start py-4" onClick={()=>setOpen(true)}><Users /><span>{count} {mode==='followers'?'abonné·es':'abonnements'}</span></Button><Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogTitle>{mode==='followers'?'Abonné·es':'Abonnements'}</DialogTitle><div className="max-h-96 overflow-y-auto">{q.data?.map(p=><Link key={p.id} to="/@{$username}" params={{username:p.username}} className="block border-b py-3" onClick={()=>setOpen(false)}>{p.display_name} <span className="text-muted-foreground">@{p.username}</span></Link>)}{!q.data?.length&&<p>Aucun profil.</p>}</div></DialogContent></Dialog></>;
}
export function SafetyTools({profileId,contentId}:{profileId?:number;contentId?:number}) {
 const {user}=useAuth(); const [open,setOpen]=useState(false); const [reason,setReason]=useState(''); const [busy,setBusy]=useState(false); const client=useQueryClient(); const blocked=useQuery(isBlockedQuery(profileId??0,user?.id??null));
 if(!user)return null;
 return <><Button variant="ghost" size="icon" title="Signaler" aria-label="Signaler" onClick={()=>setOpen(true)}><Flag /></Button>{profileId&&<Button variant="ghost" size="icon" title={blocked.data?'Débloquer':'Bloquer'} aria-label={blocked.data?'Débloquer':'Bloquer'} onClick={()=>void setBlock(profileId,!blocked.data).then(()=>{toast.success(blocked.data?'Profil débloqué.':'Profil bloqué.');void client.invalidateQueries();}).catch(e=>toast.error(e.message))}><Ban /></Button>}<Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogTitle>Signaler</DialogTitle><form onSubmit={e=>{e.preventDefault();setBusy(true);void report(user.id,{...(profileId?{profileId}:{}),...(contentId?{contentId}:{})},reason).then(()=>{toast.success('Signalement envoyé.');setOpen(false);}).catch(()=>toast.error('Signalement impossible.')).finally(()=>setBusy(false));}}><label>Motif<textarea required minLength={3} maxLength={500} className="genos-input h-28 mt-2" value={reason} onChange={e=>setReason(e.target.value)} /></label><Button disabled={busy} className="mt-4">Envoyer le signalement</Button></form></DialogContent></Dialog></>;
}
