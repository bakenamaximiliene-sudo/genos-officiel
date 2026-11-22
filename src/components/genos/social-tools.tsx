import { useState } from 'react';
import { Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Bell, Share2, Flag, Ban, Users } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Dialog, DialogContent, DialogTitle } from '@/components/ui/dialog';
import { useAuth } from '@/hooks/use-auth';
import { followListQuery, notificationsQuery, markNotificationsRead, shareUrl, report, setBlock, isBlockedQuery } from '@/lib/social-api';

export function ShareButton({ path, title }: { path: string; title: string }) {
 return <Button variant="ghost" size="icon" title="Partager" aria-label="Partager" onClick={() => void shareUrl(path,title).then(r => { if(r==='copied') toast.success('Lien copié.'); }).catch(() => toast.error('Partage indisponible.'))}><Share2 /></Button>;
}
export function NotificationBell() {
 const {user}=useAuth(); const q=useQuery(notificationsQuery(user?.id??null)); const client=useQueryClient(); const [open,setOpen]=useState(false);
 return <><Button variant="ghost" size="icon" aria-label="Notifications" title="Notifications" className="relative" onClick={()=>{setOpen(true); void markNotificationsRead().then(()=>client.invalidateQueries({queryKey:['notifications']}));}}><Bell />{q.data?.some(n=>!n.read_at)&&<span className="absolute right-1 top-1 h-2 w-2 rounded-full bg-primary" />}</Button><Dialog open={open} onOpenChange={setOpen}><DialogContent><DialogTitle>Notifications</DialogTitle><div className="max-h-96 overflow-y-auto space-y-3">{q.isError?<p>Notifications indisponibles.</p>:q.data?.length?q.data.map(n=><div key={n.id} className="border-b py-3 text-sm"><Link to="/@{$username}" params={{username:n.actor?.username??''}}>{n.actor?.display_name??'Un créateur'}</Link> {({follow:'vous suit.',like:'a aimé votre publication.',comment:'a commenté votre publication.',publication:'a publié une création.'} as Record<string,string>)[n.type]??'a interagi avec vous.'}{n.content_id&&<Button asChild variant="link"><Link to="/content/$id" params={{id:String(n.content_id)}}>Voir</Link></Button>}</div>):<p className="text-muted-foreground">Aucune notification.</p>}</div></DialogContent></Dialog></>;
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
