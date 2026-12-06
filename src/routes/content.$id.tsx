import { useEffect, useState } from 'react';
import { Eye } from 'lucide-react';
import { recordContentView } from '@/lib/genos-api';
import { syncViewCount } from '@/lib/view-counts';
import { createFileRoute, Link } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Shell, Verified, seo } from '@/components/genos/ui';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { contentDetailQuery } from '@/lib/social-api';
import { Player, ContentActions, Comments } from '@/components/genos/content-tools';
export const Route=createFileRoute('/content/$id')({head:({params})=>seo(`Création ${params.id} — GENOS`,'Regardez et partagez les créations de la communauté GENOS.'),component:Content});
function Content(){const {id}=Route.useParams();const {user}=useAuth();const q=useQuery(contentDetailQuery(Number(id),user?.id??null));const [episode,setEpisode]=useState<number|null>(null);const d=q.data;const c=d?.content;const ep=d?.episodes.find(e=>e.id===(episode??d.history?.episode_id))??d?.episodes[0];const url=ep?.playback_url??c?.playback_url;
 const client=useQueryClient();
 useEffect(()=>{if(!c)return;void recordContentView(c.id).then(count=>{if(count!==null)syncViewCount(client,c.id,count);});},[c?.id,client]);
 return <Shell><section className="shell py-10">{q.isLoading?<p>Chargement…</p>:q.isError||!c?<p role="alert">Cette création est indisponible.</p>:<><div className="max-w-5xl mx-auto">{url?<Player url={url} id={c.id} episodeId={ep?.id??null} resume={episode===null?d?.history?.position_seconds??0:0} contentType={c.content_type} />:c.image_url||c.poster_path?<img src={c.image_url??c.poster_path??''} alt={c.title} className="max-h-[70vh] w-full object-contain" />:null}
 <h1 className="mt-6 text-3xl font-semibold break-words">{c.title}</h1><Link to="/@{$username}" params={{username:c.creator?.username??''}} className="mt-3 flex items-center gap-1 text-muted-foreground">{c.creator?.display_name}{c.creator?.is_verified&&<Verified />}</Link><p className="mt-2 flex items-center gap-1 text-sm text-muted-foreground" aria-live="polite"><Eye size={16} />{c.views_count.toLocaleString('fr-FR')} vues</p><ContentActions id={c.id} title={c.title} liked={d?.liked??false} favorite={d?.favorite??false} likes={d?.likes??0} /><p className="whitespace-pre-wrap text-muted-foreground">{c.synopsis}</p>{c.body&&<p className="whitespace-pre-wrap mt-4">{c.body}</p>}
 {!!d?.episodes.length&&<div className="my-6 flex flex-wrap gap-2">{d.episodes.map(e=><Button key={e.id} variant={ep?.id===e.id?'default':'outline'} onClick={()=>setEpisode(e.id)}>Épisode {e.number} : {e.title}</Button>)}</div>}<Comments id={c.id} /></div></>}</section></Shell>;}
