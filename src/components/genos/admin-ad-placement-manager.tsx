import { useEffect, useState } from "react";
import { useQuery, useQueryClient } from "@tanstack/react-query";
import { useServerFn } from "@tanstack/react-start";
import { Save, RefreshCw, Megaphone } from "lucide-react";
import { toast } from "sonner";
import { Button } from "@/components/ui/button";
import { getAdPlacementSettings, saveAdPlacementSettings } from "@/lib/admin.functions";

type Placement = {
  placement_key: "home" | "feed" | "shorts" | "moviebox" | "video";
  network: "off" | "aads" | "monetag";
  enabled: boolean;
  aads_unit_id: string;
  monetag_zone_id: string;
  monetag_script_url: string;
  frequency: number;
};
const defaults: Placement[] = [
  { placement_key:"home",network:"aads",enabled:true,aads_unit_id:"2464558",monetag_zone_id:"",monetag_script_url:"",frequency:6 },
  { placement_key:"feed",network:"aads",enabled:true,aads_unit_id:"2464558",monetag_zone_id:"",monetag_script_url:"",frequency:6 },
  { placement_key:"shorts",network:"aads",enabled:true,aads_unit_id:"2464558",monetag_zone_id:"",monetag_script_url:"",frequency:6 },
  { placement_key:"moviebox",network:"aads",enabled:true,aads_unit_id:"2464558",monetag_zone_id:"",monetag_script_url:"",frequency:6 },
  { placement_key:"video",network:"off",enabled:false,aads_unit_id:"2464558",monetag_zone_id:"",monetag_script_url:"",frequency:6 },
];
const labels: Record<Placement["placement_key"],string> = {
  home:"Accueil",feed:"Fil d’actualité",shorts:"Shorts",moviebox:"Movie Box",video:"Pendant une vidéo",
};
export function AdminAdPlacementManager({ adminToken }: { adminToken: string }) {
  const fetchSettings=useServerFn(getAdPlacementSettings);
  const saveSettings=useServerFn(saveAdPlacementSettings);
  const client=useQueryClient();
  const query=useQuery({queryKey:["admin-ad-placement-settings"],queryFn:()=>fetchSettings(),retry:false});
  const [rows,setRows]=useState<Placement[]>(defaults);
  const [saving,setSaving]=useState(false);
  useEffect(()=>{
    if(query.data?.length) setRows(defaults.map(fallback=>{const saved=query.data.find((row:any)=>row.placement_key===fallback.placement_key);return saved?({...fallback,...saved,network:saved.network==="off"?"off":"aads"}):fallback;}));
  },[query.data]);
  const patch=(key:Placement["placement_key"],patch:Partial<Placement>)=>setRows(current=>current.map(row=>row.placement_key===key?{...row,...patch}:row));
  async function save(){
    setSaving(true);
    try{
      await saveSettings({data:{rows,adminToken}});
      await client.invalidateQueries({queryKey:["genos-ad-placement-settings"]});
      await client.invalidateQueries({queryKey:["admin-ad-placement-settings"]});
      toast.success("Répartition publicitaire enregistrée.");
    }catch(error){toast.error(error instanceof Error?error.message:"Enregistrement impossible.");}
    finally{setSaving(false);}
  }
  return <section className="space-y-4">
    <div><h1 className="text-2xl font-extrabold">Répartition publicitaire</h1><p className="mt-1 text-sm text-slate-400">Activez ou désactivez les emplacements publicitaires de GENOS. Le script éditeur HilltopAds est chargé sur les emplacements actifs.</p></div>
    {query.isError&&<p role="alert" className="rounded-xl border border-red-500/30 bg-red-500/10 p-3 text-sm text-red-300">Impossible de charger la configuration. Vérifiez que la migration 0017 est appliquée dans Supabase.</p>}
    <div className="grid gap-3">
      {rows.map(row=><article key={row.placement_key} className="space-y-3 rounded-2xl border border-white/10 bg-[#11101b] p-4">
        <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-2"><Megaphone size={17} className="text-violet-300"/><h2 className="font-bold">{labels[row.placement_key]}</h2></div>
          <label className="flex items-center gap-2 text-xs text-slate-300"><input type="checkbox" checked={row.enabled} onChange={e=>patch(row.placement_key,{enabled:e.target.checked})}/> Emplacement actif</label>
        </div>
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="block text-xs text-slate-400">Réseau publicitaire<select className="genos-input mt-1" value={row.network} onChange={e=>patch(row.placement_key,{network:e.target.value as Placement["network"]})}><option value="off">Désactivé</option><option value="aads">HilltopAds</option></select></label>
          {(row.placement_key==="feed"||row.placement_key==="shorts"||row.placement_key==="moviebox")&&<label className="block text-xs text-slate-400">Intervalle entre annonces (publications)<input className="genos-input mt-1" type="number" min="1" max="100" value={row.frequency} onChange={e=>patch(row.placement_key,{frequency:Math.max(1,Math.min(100,Number(e.target.value)||1))})}/></label>}
          {row.network==="aads"&&<p className="sm:col-span-2 rounded-xl border border-violet-300/20 bg-violet-500/5 p-3 text-xs leading-5 text-violet-100">Le script éditeur HilltopAds fourni est utilisé automatiquement sur cet emplacement. L’identifiant A-Ads historique n’est plus utilisé pour l’affichage.</p>}
          {row.network==="monetag"&&<>
            <label className="block text-xs text-slate-400">Zone ID Monetag<input className="genos-input mt-1" value={row.monetag_zone_id} onChange={e=>patch(row.placement_key,{monetag_zone_id:e.target.value})} placeholder="Identifiant de zone"/></label>
            <label className="block text-xs text-slate-400 sm:col-span-2">URL du script d’annonce Monetag<input className="genos-input mt-1" type="url" value={row.monetag_script_url} onChange={e=>patch(row.placement_key,{monetag_script_url:e.target.value})} placeholder="URL exacte fournie par Monetag"/></label>
          </>}
        </div>
        {row.network==="monetag"&&<p className="text-[11px] leading-relaxed text-amber-200/80">Collez le script/URL du format de bannière fourni dans votre tableau de bord Monetag. Le code In-Page Push (service worker) n’est pas un code de bannière et ne doit pas être utilisé ici.</p>}
      </article>)}
    </div>
    <div className="flex flex-wrap items-center justify-between gap-3"><p className="text-[11px] text-slate-500">Les changements s’appliquent après actualisation du cache des emplacements (environ 1 minute).</p><div className="flex gap-2"><Button variant="outline" onClick={()=>void query.refetch()} disabled={query.isFetching}><RefreshCw size={15}/>Actualiser</Button><Button onClick={()=>void save()} disabled={saving||query.isLoading}><Save size={15}/>{saving?"Enregistrement…":"Enregistrer"}</Button></div></div>
  </section>;
}
