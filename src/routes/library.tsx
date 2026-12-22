import { useEffect, useState } from "react";
import { createFileRoute, Link } from "@tanstack/react-router";
import { Bookmark, Download, Film, HardDrive, Play, Trash2 } from "lucide-react";
import { Shell, seo } from "@/components/genos/ui";
import { Button } from "@/components/ui/button";
import { useAuth } from "@/hooks/use-auth";
import { deleteOfflineVideo, listOfflineVideos, type OfflineVideo } from "@/lib/offline-library";
import { useLanguage } from "@/lib/language";

export const Route=createFileRoute("/library")({head:()=>seo("Ma bibliothèque — GENOS","Retrouvez vos vidéos téléchargées et gardées dans GENOS."),component:Library});

function Library(){
 const {user,loading}=useAuth();
 const {t,language}=useLanguage();
 const [items,setItems]=useState<OfflineVideo[]>([]);
 const [urls,setUrls]=useState<Record<string,string>>({});
 const [busy,setBusy]=useState(true);
 const [error,setError]=useState("");
 const userId=user?.id;
 useEffect(()=>{let active=true;if(!userId){setItems([]);setBusy(false);return;}setBusy(true);setError("");void listOfflineVideos(userId).then(rows=>{if(active)setItems(rows);}).catch(e=>{if(active)setError(e instanceof Error?e.message:"Bibliothèque inaccessible.");}).finally(()=>{if(active)setBusy(false);});return()=>{active=false;};},[userId]);
 useEffect(()=>{const next:Record<string,string>={};for(const item of items)next[item.key]=URL.createObjectURL(item.blob);setUrls(next);return()=>Object.values(next).forEach(URL.revokeObjectURL);},[items]);
 async function remove(item:OfflineVideo){try{await deleteOfflineVideo(item.userId,item.contentId);setItems(current=>current.filter(row=>row.key!==item.key));}catch(e){setError(e instanceof Error?e.message:"Suppression impossible.");}}
 return <Shell reference><main className="shell min-h-[calc(100dvh-7rem)] py-7 sm:py-10">
  <Link to="/profile" className="mb-6 inline-flex items-center gap-2 text-sm text-zinc-400 hover:text-white">← {t("library.back")}</Link>
  <header className="mb-8 overflow-hidden rounded-3xl border border-violet-300/15 bg-gradient-to-br from-[#211039] via-[#100d1a] to-[#08080d] p-6 sm:p-9">
   <div className="flex items-center gap-3 text-violet-200"><div className="grid h-12 w-12 place-items-center rounded-2xl border border-violet-300/20 bg-violet-400/10"><Bookmark size={24}/></div><span className="text-xs font-bold uppercase tracking-[.2em]">Espace personnel</span></div>
   <h1 className="mt-5 text-3xl font-black text-white sm:text-4xl">{t("library.title")}</h1>
   <p className="mt-2 max-w-xl text-sm leading-6 text-zinc-400">{t("library.description")}</p>
   <div className="mt-5 inline-flex items-center gap-2 rounded-full border border-white/10 bg-black/20 px-3 py-2 text-xs text-zinc-300"><HardDrive size={15}/>{items.length} vidéo{items.length>1?"s":""} enregistrée{items.length>1?"s":""}</div>
  </header>
  {!user&&!loading?<div className="rounded-2xl border border-white/10 bg-white/[.03] p-7 text-center"><Bookmark className="mx-auto mb-3 text-violet-300"/><h2 className="font-bold text-white">Connectez-vous pour accéder à votre bibliothèque.</h2><Button asChild className="mt-4"><Link to="/sign-in">Se connecter</Link></Button></div>:busy?<p className="py-12 text-center text-sm text-zinc-400">Ouverture de votre bibliothèque…</p>:error?<p role="alert" className="rounded-xl border border-red-400/20 p-4 text-sm text-red-200">{error}</p>:items.length===0?<div className="rounded-2xl border border-dashed border-white/15 bg-white/[.02] px-6 py-14 text-center"><Download size={32} className="mx-auto mb-4 text-violet-300"/><h2 className="text-lg font-bold text-white">{t("library.empty")}</h2><p className="mx-auto mt-2 max-w-md text-sm text-zinc-400">Sur une vidéo de Movie Box, appuyez sur Télécharger. Elle apparaîtra ici et restera disponible sur cet appareil.</p><Button asChild variant="outline" className="mt-5"><Link to="/movie-box">{t("library.explore")}</Link></Button></div>:<section className="grid gap-5 sm:grid-cols-2 lg:grid-cols-3">{items.map(item=><article key={item.key} className="overflow-hidden rounded-2xl border border-white/10 bg-[#111019]"><div className="aspect-video bg-black">{urls[item.key]?<video src={urls[item.key]} poster={item.posterUrl??undefined} controls playsInline preload="metadata" className="h-full w-full"/>:<div className="grid h-full place-items-center text-violet-300"><Film/></div>}</div><div className="p-4"><h2 className="truncate font-bold text-white">{item.title}</h2><p className="mt-1 text-xs text-zinc-500">{new Date(item.savedAt).toLocaleDateString(language === "fr" ? "fr-FR" : "en-US")} · {formatSize(item.size)}</p><div className="mt-4 flex items-center justify-between gap-3"><Link to="/content/$id" params={{id:String(item.contentId)}} className="inline-flex items-center gap-2 text-xs font-semibold text-violet-300"><Play size={14}/>Ouvrir la fiche</Link><Button variant="ghost" size="sm" onClick={()=>void remove(item)} className="text-zinc-400 hover:text-red-300"><Trash2 size={15}/>Supprimer</Button></div></div></article>)}</section>}
 </main></Shell>;
}
function formatSize(bytes:number){if(bytes<1024*1024)return `${(bytes/1024).toFixed(0)} Ko`;return `${(bytes/(1024*1024)).toFixed(1)} Mo`;}
