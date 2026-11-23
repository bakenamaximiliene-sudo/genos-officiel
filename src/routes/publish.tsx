import { useEffect, useState } from 'react';
import { createFileRoute, Link, useNavigate } from '@tanstack/react-router';
import { useQuery, useQueryClient } from '@tanstack/react-query';
import { Upload, LoaderCircle } from 'lucide-react';
import { Shell, PageHeading, seo } from '@/components/genos/ui';
import { Button } from '@/components/ui/button';
import { useAuth } from '@/hooks/use-auth';
import { myProfileQuery } from '@/lib/genos-api';
import { uploadMedia } from '@/lib/social-api';
import { publicationFields } from '@/lib/publishing';
import { supabase } from '@/integrations/supabase/client';
export const Route=createFileRoute('/publish')({head:()=>seo('Publier une création — GENOS','Publiez vos photos, vidéos et créations sur GENOS.'),component:Publish});
function Publish(){
 const {user}=useAuth();const mine=useQuery(myProfileQuery(user?.id??null));const client=useQueryClient();const navigate=useNavigate();const [file,setFile]=useState<File|null>(null);const [preview,setPreview]=useState('');const [title,setTitle]=useState('');const [description,setDescription]=useState('');const [short,setShort]=useState(false);const [busy,setBusy]=useState(false);const [error,setError]=useState('');
 useEffect(()=>{if(!file){setPreview('');return;}const u=URL.createObjectURL(file);setPreview(u);return()=>URL.revokeObjectURL(u);},[file]);
 return <Shell><section className="shell py-12"><PageHeading eyebrow="Votre espace" title="Publier une création" description="Photos, vidéos et nouvelles histoires." />{!user?<Button asChild><Link to="/sign-in">Se connecter pour publier</Link></Button>:!mine.data?<Button asChild><Link to="/onboarding">Créer mon profil</Link></Button>:<form className="max-w-2xl space-y-6" onSubmit={async e=>{e.preventDefault();if(!file||!mine.data)return;setBusy(true);setError('');try{if(file.size>200*1024*1024)throw new Error('Le fichier dépasse 200 Mo.');if(!file.type.startsWith('image/')&&!file.type.startsWith('video/'))throw new Error('Choisissez une photo ou une vidéo.');const url=await uploadMedia(user.id,file,'publications');const fields=publicationFields(title,description,file.type.startsWith('image/')?'post':short?'short':'video',url);const {data:c,error:err}=await supabase.from('published_contents').insert({...fields,creator_profile_id:mine.data.id,slug:`creation-${crypto.randomUUID()}`}).select('id').single();if(err||!c)throw new Error('Publication impossible.');await client.invalidateQueries();void navigate({to:'/content/$id',params:{id:String(c.id)}});}catch(e){setError(e instanceof Error?e.message:'Publication impossible.');}finally{setBusy(false);}}}>
 <label className="block border border-dashed rounded-lg p-6"><span className="flex gap-2 items-center mb-4"><Upload />Photo ou vidéo</span><input required type="file" accept="image/*,video/*" onChange={e=>setFile(e.target.files?.[0]??null)} className="block w-full text-sm" /></label>
 {preview&&(file?.type.startsWith('video/')?<video src={preview} controls className="max-h-96 w-full" />:<img src={preview} alt="Votre création" className="max-h-96 w-full object-contain" />)}
 <label className="block">Titre<input required maxLength={120} className="genos-input mt-2" value={title} onChange={e=>setTitle(e.target.value)} /></label><label className="block">Description<textarea maxLength={4000} className="genos-input h-28 py-3 mt-2" value={description} onChange={e=>setDescription(e.target.value)} /></label>
 {file?.type.startsWith('video/')&&<label className="flex gap-2 items-center"><input type="checkbox" checked={short} onChange={e=>setShort(e.target.checked)} />Publier dans Shorts</label>}{error&&<p role="alert" className="text-destructive">{error}</p>}<Button disabled={busy||!file}>{busy?<LoaderCircle className="animate-spin" />:<Upload />}{busy?'Publication…':'Publier maintenant'}</Button></form>}</section></Shell>;
}
