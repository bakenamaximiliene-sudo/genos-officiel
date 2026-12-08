import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { PartyPopper, Sparkles, X } from "lucide-react";
import { supabase } from "@/integrations/supabase/client";

type Outcome = { available:boolean; eventId?:string; myAnimeWon?:boolean; winnerName?:string|null; myVotes?:number };
export function AnimeVoteCelebration() {
  const [visible,setVisible]=useState(false);
  const outcome=useQuery({
    queryKey:["my-anime-vote-outcome"],
    queryFn:async()=>{const {data,error}=await (supabase as any).rpc("get_my_anime_vote_outcome");if(error) throw error;return data as Outcome;},
    staleTime:60_000,refetchInterval:60_000,
  });
  useEffect(()=>{
    const value=outcome.data;
    if(!value?.available || !value.myAnimeWon || !value.eventId) return;
    const key=`genos-anime-win-${value.eventId}`;
    try {
      if(window.localStorage.getItem(key)) return;
      window.localStorage.setItem(key,"shown");
      setVisible(true);
    } catch { setVisible(true); }
  },[outcome.data]);
  if(!visible) return null;
  return <div className="genos-vote-win-overlay" role="dialog" aria-modal="true" aria-label="Victoire de votre anime">
    <div className="genos-vote-fireworks" aria-hidden="true">{Array.from({length:24},(_,i)=><i key={i} style={{"--spark-index":i} as React.CSSProperties}/>)}</div>
    <div className="genos-vote-win-card">
      <button className="genos-vote-win-close" onClick={()=>setVisible(false)} aria-label="Fermer"><X size={20}/></button>
      <div className="genos-vote-win-icon"><PartyPopper size={34}/></div>
      <span className="genos-vote-win-eyebrow"><Sparkles size={14}/> VICTOIRE DU VOTE ANIME</span>
      <h2>Votre anime a gagné !</h2>
      <p><strong>{outcome.data?.winnerName}</strong> remporte le Vote Anime du Mois. GENOS célèbre votre choix avec vous !</p>
      <button onClick={()=>setVisible(false)}>Célébrer !</button>
    </div>
  </div>;
}
