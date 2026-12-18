import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, FlatList, Image, Linking, Pressable, SafeAreaView, Share,
  ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";

// Binge Theory — Android/iOS (Expo). Mesma identidade da versão web:
// paleta Nolan, botões grandes arredondados, botões pequenos circulares.
const C = {
  coal: "#050508", slate: "#141210", petrol: "#2a2118", teal: "#8a6a3b",
  amber: "#c9974f", bone: "#e8e0d0", muted: "#a9b4ba",
};
const TMDB = "https://api.themoviedb.org/3";
const TABS = ["Hoje", "Descobrir", "Prêmios", "Social", "Perfil"];
const PROVIDERS = [
  { name: "Netflix", id: 8, url: "https://www.netflix.com/search?q=" },
  { name: "Prime Video", id: 119, url: "https://www.primevideo.com/search/ref=atv_nb_sr?phrase=" },
  { name: "Disney+", id: 337, url: "https://www.disneyplus.com/search?q=" },
  { name: "Max", id: 1899, url: "https://play.max.com/search?q=" },
  { name: "Apple TV+", id: 350, url: "https://tv.apple.com/search?term=" },
];
const AWARDS = [
  { name: "Globo de Ouro 2027 · 10/01", categories: [
    { name: "Melhor Filme – Drama", items: ["A Odisseia","A Bola Preta","O Sentido da Vida","Amor Possível","Fjord","Club Kid"] },
    { name: "Melhor Filme – Comédia ou Musical", items: ["A Grande Estreia","Eu Sou o Rocky","O Convite","Obsession","Project Hail Mary","Wild Horse Nine"] },
    { name: "Melhor Série – Drama", items: ["Noturno","The Pitt","Ruptura","Slow Horses","The White Lotus"] },
    { name: "Melhor Série – Comédia", items: ["The Bear","Hacks","Abbott Elementary","Only Murders in the Building","Ninguém Quer"] },
  ]},
  { name: "Critics Choice 2027 · 03/01", categories: [
    { name: "Melhor Filme", items: ["A Odisseia","Duna: Parte Três","A Bola Preta","Project Hail Mary","O Convite","Eu Sou o Rocky","Amor Possível","Wild Horse Nine","Elsinore","You Can See Everything"] },
    { name: "Melhor Série – Drama", items: ["Noturno","The Pitt","Ruptura","Slow Horses"] },
    { name: "Melhor Série – Comédia", items: ["The Bear","Hacks","Abbott Elementary","Only Murders in the Building"] },
  ]},
  { name: "Oscar · edição anterior (indicações 21/01)", categories: [
    { name: "Melhor Filme", items: ["Uma Batalha Após a Outra","Pecadores","O Agente Secreto","Bugonia","F1","Frankenstein","Hamnet","Marty Supreme","Valor Sentimental","Sonhos de Trem"] },
    { name: "Melhor Direção", items: ["Paul Thomas Anderson","Ryan Coogler","Kleber Mendonça Filho","Chloé Zhao","Josh Safdie"] },
  ]},
  { name: "Framboesa de Ouro · edição anterior", categories: [
    { name: "Pior Filme", items: ["Guerra dos Mundos","Branca de Neve","The Electric State","Hurry Up Tomorrow","Star Trek: Section 31"] },
  ]},
];

export default function App() {
  const [tab, setTab] = useState("Descobrir");
  const [key, setKey] = useState("");
  const [keyInput, setKeyInput] = useState("");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState(null);
  const [saved, setSaved] = useState([]);
  const [sbUrl, setSbUrl] = useState("https://dogowonjwimyvlhriqts.supabase.co");
  const [sbKey, setSbKey] = useState("");
  const [sbKeyInput, setSbKeyInput] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [session, setSession] = useState(null);
  const [authMsg, setAuthMsg] = useState("");
  const [myState, setMyState] = useState({});
  const [comment, setComment] = useState("");
  const [discoverType, setDiscoverType] = useState("movie");
  const [sections, setSections] = useState([]);
  const [lists, setLists] = useState([]);
  const [newList, setNewList] = useState("");
  const [calendar, setCalendar] = useState([]);
  const [editingProfile, setEditingProfile] = useState(false);
  const [showAllImages, setShowAllImages] = useState(false);
  const [openAward, setOpenAward] = useState(null);
  const [episodes, setEpisodes] = useState([]);
  const [openSeason, setOpenSeason] = useState(1);
  const [profile, setProfile] = useState({ name: "Will", avatar: "🎬", bg: null, instagram: "", x: "", bio: "", photo: "" });
  const searchTimer = useRef(null);

  useEffect(() => {
    AsyncStorage.getItem("binge_tmdb_key").then((k) => { if (k) setKey(k); });
    AsyncStorage.multiGet(["binge_sb_key","binge_session","binge_my_state","binge_lists","binge_profile"]).then((pairs) => {
      const k = pairs[0][1], sess = pairs[1][1];
      if (k) setSbKey(k);
      if (sess) { try { setSession(JSON.parse(sess)); } catch (e) {} }
      const ms = pairs[2] && pairs[2][1];
      if (ms) { try { setMyState(JSON.parse(ms)); } catch (e) {} }
      const ls = pairs[3] && pairs[3][1];
      if (ls) { try { setLists(JSON.parse(ls)); } catch (e) {} }
      const pf = pairs[4] && pairs[4][1];
      if (pf) { try { setProfile(JSON.parse(pf)); } catch (e) {} }
    });
    AsyncStorage.getItem("binge_saved").then((v) => {
      if (v) { try { setSaved(JSON.parse(v)); } catch (e) {} }
    });
  }, []);
  useEffect(() => { if (key) { loadTrending(); loadSections(discoverType); loadCalendar(); } }, [key]);
  useEffect(() => { if (key) loadSections(discoverType); }, [discoverType]);

  async function tmdb(path, lang) {
    const sep = path.includes("?") ? "&" : "?";
    const r = await fetch(`${TMDB}${path}${sep}api_key=${encodeURIComponent(key)}&language=${lang || "pt-PT"}`);
    if (!r.ok) throw new Error("TMDB " + r.status);
    return r.json();
  }
  const savedIds = saved.map((x) => (typeof x === "string" ? x : x.media_type + "-" + x.id));
  async function toggleSaved(item) {
    const id = item.media_type + "-" + item.id;
    const exists = savedIds.includes(id);
    const next = exists
      ? saved.filter((x) => (typeof x === "string" ? x : x.media_type + "-" + x.id) !== id)
      : [...saved, { id: item.id, media_type: item.media_type,
          title: item.title || item.name, poster_path: item.poster_path,
          vote_average: item.vote_average }];
    setSaved(next);
    await AsyncStorage.setItem("binge_saved", JSON.stringify(next));
    if (session && sbKey) {
      try {
        if (exists) {
          await fetch(`${sbUrl}/rest/v1/user_titles?tmdb_id=eq.${item.id}&media_type=eq.${item.media_type}`, {
            method: "DELETE",
            headers: { apikey: sbKey, Authorization: `Bearer ${session.access_token}` },
          });
        } else {
          await fetch(`${sbUrl}/rest/v1/user_titles`, {
            method: "POST",
            headers: { apikey: sbKey, Authorization: `Bearer ${session.access_token}`,
              "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
            body: JSON.stringify({ user_id: session.user.id, tmdb_id: item.id,
              media_type: item.media_type, status: "want" }),
          });
        }
      } catch (e) {}
    }
  }
  async function loadTrending() {
    setLoading(true);
    try {
      const d = await tmdb("/trending/all/week");
      setItems((d.results || []).filter((x) => x.media_type === "movie" || x.media_type === "tv"));
    } catch (e) { setItems([]); }
    setLoading(false);
  }
  function search(q) {
    setQuery(q);
    if (!key) return;
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if (q.trim().length < 2) { loadTrending(); return; }
    // Mesma pesquisa da versão web: filmes e séries em PT e EN, mais pessoas,
    // sem duplicados e ordenados por popularidade — para "Duna" e séries
    // não ficarem enterrados, como aconteceu na web.
    searchTimer.current = setTimeout(async () => {
      setLoading(true);
      try {
        const enc = encodeURIComponent(q.trim());
        const [moviesPt, tvPt, moviesEn, tvEn, people] = await Promise.all([
          tmdb(`/search/movie?query=${enc}`), tmdb(`/search/tv?query=${enc}`),
          tmdb(`/search/movie?query=${enc}`, "en-US"), tmdb(`/search/tv?query=${enc}`, "en-US"),
          tmdb(`/search/person?query=${enc}`),
        ]);
        const seen = new Map();
        const add = (list, type) => (list || []).forEach((x) => {
          const k = type + "-" + x.id;
          if (!seen.has(k)) seen.set(k, { ...x, media_type: type });
        });
        add(moviesPt.results, "movie"); add(tvPt.results, "tv");
        add(moviesEn.results, "movie"); add(tvEn.results, "tv");
        const titles = [...seen.values()]
          .sort((a, b) => (b.popularity || 0) - (a.popularity || 0)).slice(0, 27);
        setItems([
          ...(people.results || []).slice(0, 3).map((x) => ({ ...x, media_type: "person" })),
          ...titles,
        ]);
      } catch (e) { setItems([]); }
      setLoading(false);
    }, 350);
  }
  async function sbAuth(path, body) {
    const r = await fetch(`${sbUrl}/auth/v1/${path}`, {
      method: "POST",
      headers: { apikey: sbKey, "Content-Type": "application/json" },
      body: JSON.stringify(body),
    });
    const d = await r.json();
    if (!r.ok) throw new Error(d.msg || d.error_description || d.message || "Erro de login");
    return d;
  }
  async function signIn() {
    if (!sbKey) { setAuthMsg("Cole primeiro a chave pública do Supabase abaixo."); return; }
    try {
      const d = await sbAuth("token?grant_type=password", { email: email.trim(), password });
      const sess = { access_token: d.access_token, user: d.user };
      setSession(sess);
      await AsyncStorage.setItem("binge_session", JSON.stringify(sess));
      setAuthMsg("Login feito. Sincronizando sua lista…");
      await syncSaved(sess);
    } catch (e) { setAuthMsg(e.message); }
  }
  async function signOut() {
    setSession(null);
    await AsyncStorage.removeItem("binge_session");
    setAuthMsg("Sessão encerrada neste aparelho.");
  }
  async function syncSaved(sess) {
    const s2 = sess || session;
    if (!s2 || !sbKey) return;
    try {
      const r = await fetch(`${sbUrl}/rest/v1/user_titles?select=tmdb_id,media_type,status`, {
        headers: { apikey: sbKey, Authorization: `Bearer ${s2.access_token}` },
      });
      const rows = await r.json();
      if (Array.isArray(rows) && rows.length) {
        const cloud = [];
        for (const x of rows) {
          let title = "Título " + x.tmdb_id, poster = null, vote = 0;
          if (key) {
            try {
              const d = await tmdb(`/${x.media_type}/${x.tmdb_id}`);
              title = d.title || d.name || title; poster = d.poster_path; vote = d.vote_average || 0;
            } catch (e) {}
          }
          cloud.push({ id: x.tmdb_id, media_type: x.media_type, title,
            poster_path: poster, vote_average: vote });
        }
        setSaved(cloud);
        await AsyncStorage.setItem("binge_saved", JSON.stringify(cloud));
        setAuthMsg(`Lista sincronizada: ${cloud.length} títulos da sua conta.`);
      } else if (saved.length) {
        for (const x of saved) {
          if (typeof x === "string") continue;
          await fetch(`${sbUrl}/rest/v1/user_titles`, {
            method: "POST",
            headers: { apikey: sbKey, Authorization: `Bearer ${s2.access_token}`,
              "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
            body: JSON.stringify({ user_id: s2.user.id, tmdb_id: x.id,
              media_type: x.media_type, status: "want" }),
          });
        }
        setAuthMsg(`Login feito. ${saved.length} título(s) deste aparelho enviados para a sua conta.`);
      } else setAuthMsg("Login feito. Sua lista na nuvem está vazia por enquanto.");
    } catch (e) { setAuthMsg("Login feito, mas a sincronização falhou: " + e.message); }
  }
  async function updateMy(item, patch) {
    const id = item.media_type + "-" + item.id;
    const next = { ...myState, [id]: { ...(myState[id] || {}), ...patch } };
    setMyState(next);
    await AsyncStorage.setItem("binge_my_state", JSON.stringify(next));
    if (session && sbKey && (patch.watched !== undefined || patch.rating !== undefined)) {
      try {
        await fetch(`${sbUrl}/rest/v1/user_titles`, {
          method: "POST",
          headers: { apikey: sbKey, Authorization: `Bearer ${session.access_token}`,
            "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
          body: JSON.stringify({ user_id: session.user.id, tmdb_id: item.id,
            media_type: item.media_type,
            status: next[id].watched ? "watched" : "want",
            rating: next[id].rating || null }),
        });
      } catch (e) {}
    }
  }
  async function loadSections(type) {
    try {
      const today = new Date().toISOString().slice(0,10);
      const soon = new Date(Date.now()+28*864e5).toISOString().slice(0,10);
      const dateField = type === "movie" ? "primary_release_date" : "first_air_date";
      const calls = [
        ["Em alta", tmdb(`/trending/${type}/week`)],
        ["Últimos lançamentos", tmdb(`/discover/${type}?sort_by=popularity.desc&${dateField}.lte=${today}&vote_count.gte=20`)],
        ["Estreia nas próximas semanas", tmdb(`/discover/${type}?sort_by=popularity.desc&${dateField}.gte=${today}&${dateField}.lte=${soon}`)],
        ...PROVIDERS.map((pr) => [`Top ${pr.name}`,
          tmdb(`/discover/${type}?sort_by=popularity.desc&watch_region=PT&with_watch_providers=${pr.id}`)]),
      ];
      const out = [];
      for (const [title, promise] of calls) {
        try { const d = await promise;
          out.push({ title, items: (d.results||[]).slice(0,12).map(x=>({...x,media_type:type})) });
        } catch(e) {}
      }
      setSections(out);
    } catch(e) {}
  }
  async function loadCalendar() {
    const tvs = saved.filter(x=>x.media_type==="tv");
    const out = [];
    for (const x of tvs) {
      try { const d = await tmdb(`/tv/${x.id}`);
        if (d.next_episode_to_air) out.push({ title: d.name, poster_path: d.poster_path,
          season_number: d.next_episode_to_air.season_number,
          episode_number: d.next_episode_to_air.episode_number,
          air_date: d.next_episode_to_air.air_date, ep: d.next_episode_to_air });
      } catch(e) {}
    }
    setCalendar(out.sort((a,b)=>String(a.air_date).localeCompare(String(b.air_date))));
  }
  async function createList() {
    if (!newList.trim()) return;
    const next = [...lists, { name: newList.trim(), items: [] }];
    setLists(next); setNewList("");
    await AsyncStorage.setItem("binge_lists", JSON.stringify(next));
  }
  async function saveProfile(patch) {
    const next = { ...profile, ...patch };
    setProfile(next);
    await AsyncStorage.setItem("binge_profile", JSON.stringify(next));
  }
  async function openDetail(item) {
    if (item.media_type === "person") {
      const d = await tmdb(`/person/${item.id}?append_to_response=combined_credits`);
      const credits = [...(d.combined_credits?.cast || []),
        ...(d.combined_credits?.crew || []).filter((c) => ["Director", "Writer", "Creator"].includes(c.job))];
      const seen = new Map();
      credits.forEach((c) => { const k = c.media_type + "-" + c.id; if (!seen.has(k)) seen.set(k, c); });
      const sorted = [...seen.values()].sort((a, b) =>
        String(b.release_date || b.first_air_date || "").localeCompare(
          String(a.release_date || a.first_air_date || "")));
      setDetail({ person: true, ...d, credits: sorted.slice(0, 30) });
      return;
    }
    const type = item.media_type;
    const [d, credits, providers, videos, similar, images] = await Promise.all([
      tmdb(`/${type}/${item.id}`), tmdb(`/${type}/${item.id}/credits`),
      tmdb(`/${type}/${item.id}/watch/providers`),
      tmdb(`/${type}/${item.id}/videos`).catch(() => ({ results: [] })),
      tmdb(`/${type}/${item.id}/similar`).catch(() => ({ results: [] })),
      tmdb(`/${type}/${item.id}/images?include_image_language=pt,en,null`).catch(() => ({ backdrops: [], posters: [] })),
    ]);
    const trailer = (videos.results || []).find((v) => v.site === "YouTube" && v.type === "Trailer")
      || (videos.results || []).find((v) => v.site === "YouTube");
    const pt = (providers.results || {}).PT || {};
    const watch = [...new Set([...(pt.flatrate || []), ...(pt.rent || []), ...(pt.buy || [])]
      .map((p) => p.provider_name))];
    setDetail({ ...d, media_type: type, cast: (credits.cast || []).slice(0, 12), watch, trailer, similar: (similar.results||[]).slice(0,12).map(x=>({...x,media_type:type})),
images: [...(images.backdrops||[]), ...(images.posters||[])].slice(0,24),
crew: (credits.crew||[]).filter(c=>["Director","Writer","Producer","Creator"].includes(c.job)).slice(0,12) });
    setShowAllImages(false);
    if (type === "tv" && d.seasons?.length) {
      const eps = [];
      for (const season of d.seasons.filter(x=>x.season_number>0).slice(0,3)) {
        try { const sd = await tmdb(`/tv/${item.id}/season/${season.season_number}`);
          (sd.episodes||[]).forEach(ep=>eps.push(ep)); } catch(e) {}
      }
      setEpisodes(eps);
    } else setEpisodes([]);
  }

  if (detail) {
    const title = detail.title || detail.name;
    const img = detail.backdrop_path || detail.profile_path;
    return (
      <SafeAreaView style={s.root}>
        <StatusBar style="light" />
        <ScrollView contentContainerStyle={s.pad}>
          <Pressable style={s.round} onPress={() => setDetail(null)} accessibilityLabel="Voltar">
            <Text style={s.roundText}>←</Text>
          </Pressable>
          {img ? <Image source={{ uri: `https://image.tmdb.org/t/p/w780${img}` }} style={s.hero} /> : null}
          <Text style={s.h1}>{title}</Text>
          <Text style={s.sub}>
            {detail.person ? (detail.known_for_department || "Cinema")
              : `${detail.media_type === "tv" ? "Série" : "Filme"} · TMDB ★ ${(detail.vote_average || 0).toFixed(1)} · Binge Theory ★ ${(() => { const r = myState[detail.media_type + "-" + detail.id]?.rating; return r ? (r*2).toFixed(1) : "sem avaliações"; })()}`}
          </Text>
          {!detail.person && (
            <View style={s.row}>
              {(detail.genres || []).map((g) => <Text key={g.id} style={s.pill}>{g.name}</Text>)}
              {detail.runtime ? <Text style={s.pill}>{detail.runtime} min</Text> : null}
              {detail.episode_run_time?.[0] ? <Text style={s.pill}>{detail.episode_run_time[0]} min/ep</Text> : null}
              {(detail.release_date || detail.first_air_date)
                ? <Text style={s.pill}>{detail.release_date || detail.first_air_date}</Text> : null}
              <Text style={s.pill}>{detail.watch?.length ? "Em streaming" : "Sem streaming em PT"}</Text>
              {detail.status ? <Text style={s.pill}>{detail.status}</Text> : null}
            </View>
          )}
          <Text style={s.body}>{detail.overview || detail.biography || "Sem sinopse em português."}</Text>
          {!detail.person && detail.trailer && (
            <Pressable style={s.bigPrimary}
              onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${detail.trailer.key}`)}>
              <Text style={s.bigPrimaryText}>▶ Assistir ao trailer</Text>
            </Pressable>
          )}
          {detail.watch?.length ? <>
            <Text style={s.h2}>Onde assistir (Portugal)</Text>
            <View style={s.row}>{detail.watch.map((w) => {
              const pr = PROVIDERS.find((x) => w.toLowerCase().includes(x.name.toLowerCase().split(" ")[0]));
              return (<Pressable key={w} onPress={() => pr && Linking.openURL(pr.url + encodeURIComponent(title))}>
                <Text style={s.pill}>{w}{pr ? " ↗" : ""}</Text></Pressable>);
            })}</View>
          </> : null}
          {detail.images?.length ? <>
            <Text style={s.h2}>Imagens ({detail.images.length})</Text>
            <Text style={s.sub}>Toque numa imagem para usar como fundo do perfil. Segure para abrir e salvar no telefone.</Text>
            <View style={s.imageGrid}>
              {(showAllImages ? detail.images : detail.images.slice(0,2)).map((im,i)=>(
                <Pressable key={i} style={s.imageCell}
                  onPress={async()=>{ await saveProfile({bg:`https://image.tmdb.org/t/p/w780${im.file_path}`}); }}
                  onLongPress={()=>Linking.openURL(`https://image.tmdb.org/t/p/original${im.file_path}`)}>
                  <Image source={{uri:`https://image.tmdb.org/t/p/w342${im.file_path}`}} style={s.imageThumb} />
                </Pressable>))}
</View>
            {detail.images.length>2 && (
              <Pressable style={s.bigGhost} onPress={()=>setShowAllImages(!showAllImages)}>
                <Text style={s.bigGhostText}>{showAllImages?"Mostrar menos":`Ver todas as ${detail.images.length} imagens`}</Text>
                <Text style={s.amber}>{showAllImages?"↑":"↓"}</Text>
              </Pressable>)}
          </> : null}
          {detail.media_type==="tv" && detail.seasons?.length ? <>
            <Text style={s.h2}>{detail.number_of_seasons} temporada(s) · {detail.number_of_episodes} episódios</Text>
{detail.seasons.filter(x=>x.season_number>0).map(season=>(
              <Pressable key={season.id} style={s.libraryRow}
                onPress={()=>setOpenSeason(openSeason===season.season_number?null:season.season_number)}>
                <Text style={[s.body,{flex:1,fontWeight:"700"}]}>Temp. {season.season_number}</Text>
                <Text style={s.sub}>{season.episode_count} episódios · {season.air_date||""}</Text>
                <Text style={s.amber}>{openSeason===season.season_number?"↑":"↓"}</Text>
              </Pressable>))}
            {detail.next_episode_to_air ? <Text style={s.amber}>Próximo: T{detail.next_episode_to_air.season_number}E{detail.next_episode_to_air.episode_number} · {detail.next_episode_to_air.air_date}</Text> : null}
          </> : null}
          {episodes.length ? <>
            <Text style={s.h2}>Episódios · Temp. {openSeason}</Text>
            {episodes.filter(ep=>ep.season_number===openSeason).map(ep=>{
              const eid = `ep-${detail.id}-${ep.season_number}-${ep.episode_number}`;
              const done = !!(myState[eid] && myState[eid].watched);
              return (
                <View key={eid} style={s.episodeRow}>
                  {ep.still_path
                    ? <Image source={{uri:`https://image.tmdb.org/t/p/w185${ep.still_path}`}} style={s.episodeThumb} />
                    : <View style={[s.episodeThumb,s.posterFallback]} />}
                  <View style={{flex:1}}>
                    <Text style={[s.body,{fontWeight:"700"}]}>T{ep.season_number}E{ep.episode_number} · {ep.name}</Text>
                    <Text style={s.sub}>{ep.air_date||""}{ep.runtime?` · ${ep.runtime}min`:""}</Text>
                  </View>
                  <Pressable style={[s.checkBtn, done && s.checkOn]}
onPress={async()=>{
                      const previous = episodes.filter(x=>x.season_number===ep.season_number && x.episode_number<ep.episode_number
                        && !(myState[`ep-${detail.id}-${x.season_number}-${x.episode_number}`]?.watched));
                      const apply = async(markPrevious)=>{
                        const next={...myState,[eid]:{watched:!done}};
                        if(markPrevious) previous.forEach(x=>{
                          next[`ep-${detail.id}-${x.season_number}-${x.episode_number}`]={watched:true};});
                        setMyState(next);
                        await AsyncStorage.setItem("binge_my_state",JSON.stringify(next));
                      };
                      if(!done && previous.length){
                        Alert.alert("Marcar episódios anteriores como assistido?",
                          `Você está marcando o T${ep.season_number}E${ep.episode_number}. Quer marcar também os ${previous.length} episódio(s) anteriores desta temporada?`,
                          [{text:"Só este",onPress:()=>apply(false)},
                           {text:"Marcar anteriores",onPress:()=>apply(true)}]);
                      } else apply(false);
                    }}>
                    <Text style={{color:done?"#1c1408":"#c9974f",fontWeight:"800"}}>✓</Text>
                  </Pressable>
                </View>);
            })}
          </> : null}
          {detail.belongs_to_collection ? <>
            <Text style={s.h2}>{detail.belongs_to_collection.name}</Text>
            {detail.belongs_to_collection.poster_path
              ? <Image source={{uri:`https://image.tmdb.org/t/p/w342${detail.belongs_to_collection.poster_path}`}} style={s.castPhoto} /> : null}
          </> : null}
          {detail.crew?.length ? <>
            <Text style={s.h2}>Equipe</Text>
            {detail.crew.map((c,i)=><Text key={i} style={s.body}>{c.name} — {c.job}</Text>)}
          </> : null}
          {detail.similar?.length ? <>
            <Text style={s.h2}>Semelhantes</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {detail.similar.map((x) => (
                <Pressable key={x.id} style={s.castCard} onPress={() => openDetail(x)}>
                  {x.poster_path
                    ? <Image source={{ uri: `https://image.tmdb.org/t/p/w185${x.poster_path}` }} style={s.castPhoto} />
                    : <View style={[s.castPhoto, s.posterFallback]}><Text style={s.posterText}>{x.title||x.name}</Text></View>}
                  <Text style={s.tileTitle} numberOfLines={2}>{x.title || x.name}</Text>
                  <Text style={s.amber}>★ {(x.vote_average||0).toFixed(1)}</Text>
                </Pressable>))}
            </ScrollView>
          </> : null}
          {detail.cast?.length ? <>
            <Text style={s.h2}>Elenco principal</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {detail.cast.map((c) => (
                <Pressable key={c.id} style={s.castCard}
                  onPress={() => openDetail({ id: c.id, media_type: "person" })}>
                  {c.profile_path
                    ? <Image source={{ uri: `https://image.tmdb.org/t/p/w185${c.profile_path}` }} style={s.castPhoto} />
                    : <View style={[s.castPhoto, s.posterFallback]}><Text style={s.posterText}>{c.name[0]}</Text></View>}
                  <Text style={s.tileTitle} numberOfLines={2}>{c.name}</Text>
                  <Text style={s.amber} numberOfLines={1}>{c.character}</Text>
                </Pressable>
              ))}
            </ScrollView>
          </> : null}
          {detail.credits?.length ? <>
            <Text style={s.h2}>Filmografia</Text>
            {detail.credits.map((c) => (
              <Pressable key={c.media_type + c.id} style={s.bigGhost} onPress={() => openDetail(c)}>
                <Text style={s.bigGhostText}>{c.title || c.name}</Text>
                <Text style={s.amber}>★ {(c.vote_average || 0).toFixed(1)}</Text>
              </Pressable>
            ))}
          </> : null}
          {!detail.person && (() => {
            const mine = myState[detail.media_type + "-" + detail.id] || {};
            return (<>
              <Pressable style={s.bigPrimary} onPress={() => toggleSaved(detail)}>
                <Text style={s.bigPrimaryText}>
                  {savedIds.includes(detail.media_type + "-" + detail.id) ? "✓ Na sua lista de desejos" : "＋ Quero ver"}
                </Text>
              </Pressable>
              <View style={s.row}>
                <Pressable style={[s.actionPill, mine.watched && s.actionOn]}
                  onPress={() => updateMy(detail, { watched: !mine.watched })}>
                  <Text style={s.actionText}>{mine.watched ? "✓ Assistido" : "Marcar assistido"}</Text>
                </Pressable>
                <Pressable style={[s.actionPill, mine.liked && s.actionOn]}
                  onPress={() => updateMy(detail, { liked: !mine.liked })}>
                  <Text style={s.actionText}>{mine.liked ? "♥ Curtido" : "♡ Curtir"}</Text>
                </Pressable>
              </View>
              <Text style={s.h2}>Sua classificação</Text>
              <View style={s.row}>
                {[1,2,3,4,5].map((n) => (
                  <Pressable key={n} style={s.starBtn} onPress={() => updateMy(detail, { rating: n, watched: true })}>
                    <Text style={[s.star, (mine.rating || 0) >= n && s.starOn]}>★</Text>
                  </Pressable>
                ))}
                {mine.rating ? <Text style={s.amber}>{mine.rating}/5</Text> : null}
              </View>
              <Text style={s.h2}>Comentários</Text>
{(mine.comments || []).map((c, i) => (
                <View key={i} style={s.card}>
                  {/^https?:\/\/\S+\.(gif|png|jpe?g|webp)/i.test(c)
                    ? <Image source={{uri:c}} style={s.commentImage} />
                    : <Text style={s.body}>{c}</Text>}
                </View>
              ))}
              <TextInput style={s.search} placeholder="Comentário, ou cole o link de uma imagem/GIF…"
                placeholderTextColor={C.muted} value={comment} onChangeText={setComment} />
              <Pressable style={s.bigGhost} onPress={() => {
                if (!comment.trim()) return;
                updateMy(detail, { comments: [...(mine.comments || []), comment.trim()] });
                setComment("");
              }}><Text style={s.bigGhostText}>Publicar comentário</Text><Text style={s.amber}>→</Text></Pressable>
              <Text style={s.sub}>Comentários de outros usuários chegam com o Social completo.</Text>
              {lists.length ? <>
                <Text style={s.h2}>Adicionar a uma lista</Text>
                <View style={s.row}>
                  {lists.map((l,i)=>(
                    <Pressable key={i} style={s.actionPill} onPress={async()=>{
                      const next=lists.map((x,j)=>j===i?{...x,items:[...(x.items||[]),
                        {id:detail.id,media_type:detail.media_type,title:detail.title||detail.name,poster_path:detail.poster_path}]}:x);
                      setLists(next); await AsyncStorage.setItem("binge_lists",JSON.stringify(next));
                    }}><Text style={s.actionText}>＋ {l.name}</Text></Pressable>))}
                </View>
              </> : null}
              <Pressable style={s.bigGhost} onPress={()=>Share.share({message:`🎬 ${detail.title||detail.name} — no Binge Theory`})}>
                <Text style={s.bigGhostText}>Compartilhar este título</Text><Text style={s.amber}>↗</Text>
              </Pressable>
            </>);
          })()}
        </ScrollView>
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.root}>
      <StatusBar style="light" />
      <View style={s.pad}>
        <Text style={s.brand}>● Binge Theory</Text>
        <Text style={s.h1}>{tab}</Text>
        {tab === "Descobrir" && (
          <>
            <TextInput style={s.search} placeholder="Pesquisar filmes, séries, pessoas…"
              placeholderTextColor={C.muted} value={query} onChangeText={search} />
            <Text style={s.sub}>{key ? "TMDB ligado · filmes, séries e pessoas"
              : "Sem chave TMDB neste aparelho · cole em Perfil"}</Text>
            <View style={s.row}>
              {[["movie","Filmes"],["tv","Séries"]].map(([v,label]) => (
                <Pressable key={v} style={[s.actionPill, discoverType===v && s.actionOn]}
                  onPress={() => setDiscoverType(v)}>
                  <Text style={s.actionText}>{label}</Text>
                </Pressable>))}
            </View>
          </>
        )}
        {tab !== "Descobrir" && (
          <ScrollView showsVerticalScrollIndicator={false}>
            {tab === "Hoje" && (<>
              <Text style={s.sub}>Sua maratona, suas regras.</Text>
              <View style={s.row}>
                <Text style={s.pill}>{saved.length} na sua lista</Text>
                <Text style={s.pill}>{saved.filter(x=>x.media_type==="tv").length} séries</Text>
                <Text style={s.pill}>{saved.filter(x=>x.media_type==="movie").length} filmes</Text>
              </View>
              <Text style={s.h2}>Assistindo · Próximo</Text>
              {saved.filter(x=>x.media_type==="tv").length===0
                ? <Text style={s.body}>Salve uma série e marque episódios para continuar de onde parou aqui.</Text>
                : saved.filter(x=>x.media_type==="tv").map(x=>{
                    const done=Object.keys(myState).filter(k=>k.startsWith(`ep-${x.id}-`)&&myState[k].watched).length;
                    const total=x.number_of_episodes||done+1;
                    const pct=Math.min(100,Math.round(done/Math.max(total,1)*100));
                    return (<Pressable key={"watch"+x.id} style={s.watchCard} onPress={()=>key&&openDetail(x)}>
                      {x.poster_path
                        ? <Image source={{uri:`https://image.tmdb.org/t/p/w185${x.poster_path}`}} style={s.watchPoster} />
                        : <View style={[s.watchPoster,s.posterFallback]} />}
                      <View style={{flex:1}}>
                        <Text style={[s.body,{fontWeight:"800",fontSize:15}]}>{x.title}</Text>
                        <Text style={s.body}>Próximo episódio para assistir</Text>
                        <Text style={s.amber}>{done}/{total} episódios</Text>
                        <View style={s.progressTrack}><View style={[s.progressFill,{width:pct+"%"}]} /></View>
                      </View>
                      <View style={s.checkBtn}><Text style={{color:"#c9974f",fontWeight:"800"}}>✓</Text></View>
                    </Pressable>);})}
              <Text style={s.h2}>Em breve</Text>
              {calendar.length===0
                ? <Text style={s.body}>Episódios futuros das suas séries salvas aparecem aqui, com quantos dias faltam.</Text>
                : <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {calendar.map((c,i)=>{
                      const days=Math.ceil((new Date(c.air_date)-new Date(new Date().toDateString()))/86400000);
                      return (<View key={i} style={s.soonCard}>
                        {c.poster_path
                          ? <Image source={{uri:`https://image.tmdb.org/t/p/w185${c.poster_path}`}} style={s.soonPoster} />
                          : <View style={[s.soonPoster,s.posterFallback]} />}
                        <Text style={[s.body,{textAlign:"center",fontWeight:"700"}]}>{c.title}</Text>
                        <Text style={[s.sub,{textAlign:"center"}]}>T{c.season_number}E{c.episode_number}</Text>
                        <Text style={[s.amber,{textAlign:"center"}]}>{days<=0?"hoje":days===1?"amanhã":`em ${days} dias`}</Text>
                      </View>);})}
                  </ScrollView>}
              <Pressable style={s.bigPrimary} onPress={()=>{
                const pool=saved.length?saved:items;
                if(pool.length) openDetail(pool[Math.floor(Math.random()*pool.length)]);
              }}><Text style={s.bigPrimaryText}>✨ O que assistir agora?</Text></Pressable>
              <Text style={s.h2}>Quero ver</Text>
              {saved.length === 0
                ? <Text style={s.body}>Sua lista está vazia. Vá em Descobrir, abra um título e toque em "Quero ver".</Text>
                : saved.map((x) => (
                  <Pressable key={x.media_type + x.id} style={s.bigGhost} onPress={() => key && openDetail(x)}>
                    <Text style={s.bigGhostText}>{x.title || "Título"}</Text>
                    <Text style={s.amber}>{x.media_type === "tv" ? "Série" : "Filme"} · ★ {(x.vote_average||0).toFixed(1)}</Text>
                  </Pressable>))}
              <Text style={s.h2}>Calendário de episódios</Text>
              {calendar.length === 0
                ? <Text style={s.body}>Salve séries na sua lista para ver aqui as datas dos próximos episódios.</Text>
                : calendar.map((c,i) => (
                  <View key={i} style={s.card}>
                    <Text style={s.body}><Text style={{fontWeight:"800"}}>{c.title}</Text></Text>
                    <Text style={s.sub}>T{c.ep.season_number} E{c.ep.episode_number} · {c.ep.air_date} · </Text>
                  </View>))}
              <Pressable style={s.bigPrimary} onPress={() => setTab("Descobrir")}>
                <Text style={s.bigPrimaryText}>Descobrir o que assistir</Text>
              </Pressable>
            </>)}
            {tab === "Prêmios" && (<>
              <Text style={s.sub}>Toque numa premiação para abrir as categorias. Marque o que já viu e faça seu bolão de quem vai ganhar.</Text>
              {AWARDS.map((a) => (
                <View key={a.name} style={s.card}>
                  <Pressable onPress={()=>setOpenAward(openAward===a.name?null:a.name)}>
                    <View style={s.sectionHead}>
                      <Text style={[s.body,{fontWeight:"800",fontSize:15}]}>🏆 {a.name}</Text>
                      <Text style={s.amber}>{openAward===a.name?"↑":"↓"}</Text>
                    </View>
                  </Pressable>
                  {openAward===a.name && a.categories.map((cat)=>(
                    <View key={cat.name}>
                      <Text style={s.h2}>{cat.name}</Text>
                      {cat.items.map((title)=>{
                        const id="award-"+a.name+"-"+cat.name+"-"+title;
                        const done=!!(myState[id]&&myState[id].watched);
                        const pick=!!(myState[id]&&myState[id].pick);
                        return (
                          <View key={id} style={s.libraryRow}>
                            <Text style={[s.body,{flex:1}]}>{title}</Text>
                            <Pressable style={[s.checkBtn,done&&s.checkOn]} onPress={async()=>{
                              const next={...myState,[id]:{...(myState[id]||{}),watched:!done}};
                              setMyState(next); await AsyncStorage.setItem("binge_my_state",JSON.stringify(next));
                            }}><Text style={{color:done?"#1c1408":"#c9974f",fontWeight:"800"}}>✓</Text></Pressable>
                            <Pressable style={[s.checkBtn,pick&&s.checkOn]} onPress={async()=>{
                              const next={...myState};
                              cat.items.forEach(t=>{const k="award-"+a.name+"-"+cat.name+"-"+t;
                                next[k]={...(next[k]||{}),pick:false};});
                              next[id]={...(next[id]||{}),pick:!pick};
                              setMyState(next); await AsyncStorage.setItem("binge_my_state",JSON.stringify(next));
                            }}><Text style={{fontSize:16}}>🏆</Text></Pressable>
                          </View>);
                      })}
                      <Text style={s.sub}>✓ = já vi · 🏆 = meu bolão</Text>
                    </View>))}
                </View>))}
            </>)}
            {tab === "Social" && (<>
              <Text style={s.sub}>Atividade da sua rede de cinéfilos.</Text>
              {saved.length === 0
                ? <Text style={s.body}>Quando você salvar títulos e seguir amigos, a atividade aparece aqui — sem spoilers.</Text>
                : saved.slice().reverse().map((x) => (
                  <View key={"act"+x.media_type+x.id} style={s.card}>
                    <Text style={s.body}><Text style={s.amber}>Você</Text> quer ver <Text style={{fontWeight:"800"}}>{x.title}</Text></Text>
                    <Text style={s.sub}>{x.media_type === "tv" ? "Série" : "Filme"} · ★ {(x.vote_average||0).toFixed(1)} no TMDB</Text>
                  </View>))}
              <Text style={s.h2}>Amigos</Text>
              <Text style={s.body}>Seguir amigos e comentar chega com o login ligado — é o próximo passo depois desta tela.</Text>
            </>)}
            {tab === "Perfil" && (<>
              <View style={s.row}>
                <Text style={s.pill}>{saved.length} títulos salvos</Text>
                <Text style={s.pill}>{key ? "TMDB ligado" : "Sem chave TMDB"}</Text>
              </View>
              <Text style={s.h2}>Minha lista</Text>
              {saved.length === 0
                ? <Text style={s.body}>Nada salvo ainda.</Text>
                : saved.map((x) => (
                  <Pressable key={"pf"+x.media_type+x.id} style={s.bigGhost} onPress={() => key && openDetail(x)}>
                    <Text style={s.bigGhostText}>{x.title || "Título"}</Text>
                    <Text style={s.amber}>★ {(x.vote_average||0).toFixed(1)}</Text>
                  </Pressable>))}
              {(() => {
                const watched = Object.entries(myState).filter(([k,v]) => v.watched && !k.startsWith("award-"));
                const comments = Object.values(myState).reduce((n,v)=>n+((v.comments||[]).length),0);
                const ratings = Object.values(myState).filter(v=>v.rating).length;
                const points = watched.length*10 + comments*5 + ratings*3 + saved.length*2;
                const level = points>=1000?"Cineasta Master":points>=500?"Diretor":points>=250?"Crítico":points>=100?"Cinéfilo":points>=30?"Espectador":"Iniciante";
                const nextAt = points>=1000?1000:points>=500?1000:points>=250?500:points>=100?250:points>=30?100:30;
                const films = saved.filter(x=>x.media_type==="movie");
                const series = saved.filter(x=>x.media_type==="tv");
                const hours = Math.round(watched.length*1.8);
                const pending = saved.filter(x=>myState[x.media_type+"-"+x.id]?.watched && !myState[x.media_type+"-"+x.id]?.rating);
                const topRated = saved.filter(x=>myState[x.media_type+"-"+x.id]?.rating)
                  .sort((a,b)=>(myState[b.media_type+"-"+b.id].rating)-(myState[a.media_type+"-"+a.id].rating));
                return (<>
{profile.bg ? <Image source={{uri:profile.bg}} style={s.cover} /> : <View style={[s.cover,{backgroundColor:"#141210"}]} />}
                  <View style={s.avatarRing}>
                    {profile.photo
                      ? <Image source={{uri:profile.photo}} style={s.avatarPhoto} />
                      : <Text style={{fontSize:52}}>{profile.avatar}</Text>}
                  </View>
<Text style={[s.h1,{textAlign:"center"}]}>{profile.name}</Text>
<Text style={[s.sub,{textAlign:"center"}]}>{profile.instagram ? "@"+profile.instagram.replace("@","") : "@bingetheory"}</Text>
<Pressable style={[s.editBtn,{alignSelf:"center",marginVertical:8}]} onPress={()=>setEditingProfile(!editingProfile)}>
                    <Text style={s.actionText}>{editingProfile?"Fechar edição":"✏️ Editar perfil"}</Text>
                  </Pressable>
                  {profile.bio ? <Text style={[s.body,{textAlign:"center"}]}>{profile.bio}</Text> : null}
                  <View style={[s.row,{justifyContent:"center"}]}>
                    {profile.instagram ? <Pressable onPress={()=>Linking.openURL("https://instagram.com/"+profile.instagram.replace("@",""))}><Text style={s.pill}>Instagram ↗</Text></Pressable> : null}
                    {profile.x ? <Pressable onPress={()=>Linking.openURL("https://x.com/"+profile.x.replace("@",""))}><Text style={s.pill}>X ↗</Text></Pressable> : null}
                  </View>
                  <View style={s.levelCard}>
                    <Text style={s.body}>🎬 <Text style={{fontWeight:"800"}}>{level}</Text></Text>
                    <View style={s.progressTrack}><View style={[s.progressFill,{width: Math.min(100,Math.round(points/nextAt*100))+"%"}]} /></View>
                    <Text style={s.amber}>{points} / {nextAt} pontos · {Math.min(100,Math.round(points/nextAt*100))}%</Text>
                  </View>
                  <View style={s.statsGrid}>
                    {[[watched.length,"Assistidos"],[films.length,"Filmes"],[hours+"h","Tempo total"],
                      [0,"Seguindo"],[0,"Seguidores"],[comments,"Comentários"]].map(([n,label])=>(
                      <View key={label} style={s.statBox}>
                        <Text style={s.statNum}>{n}</Text><Text style={s.sub}>{label}</Text>
                      </View>))}
                  </View>
                  {editingProfile && (<>
<Text style={s.h2}>Seu nome</Text>
                  <TextInput style={s.search} placeholder="Como quer ser chamado"
                    placeholderTextColor={C.muted} value={profile.name}
                    onChangeText={(t)=>saveProfile({name:t})} />
<Text style={s.h2}>Sobre você</Text>
                  <TextInput style={s.search} placeholder="Uma frase sobre você, cinéfilo…"
                    placeholderTextColor={C.muted} value={profile.bio} multiline
                    onChangeText={(t)=>saveProfile({bio:t})} />
                  <TextInput style={s.search} placeholder="Seu @ do Instagram"
                    placeholderTextColor={C.muted} value={profile.instagram} autoCapitalize="none"
                    onChangeText={(t)=>saveProfile({instagram:t})} />
                  <TextInput style={s.search} placeholder="Seu @ do X"
                    placeholderTextColor={C.muted} value={profile.x} autoCapitalize="none"
                    onChangeText={(t)=>saveProfile({x:t})} />
                  <Text style={s.h2}>Avatar</Text>
                  <Text style={s.body}>Personagens e clima de cinema: heróis, vilões, cientistas malucos e clássicos.</Text>
                  <View style={s.row}>
                    {["🎬","🍿","🕶️","🤠","🦸","🦹","👽","🧙","🕵️","🚀","🎭","🧪","🛸","⚡","🛡️","👑","🤖","🧛","🐺","🦇"].map(a=>(
                      <Pressable key={a} style={s.starBtn} onPress={()=>saveProfile({avatar:a})}>
                        <Text style={{fontSize:24}}>{a}</Text></Pressable>))}
                  </View>

</>)}
{(() => {
                    const favSeries = series.filter(x=>myState["tv-"+x.id]?.liked);
                    const favFilms = films.filter(x=>myState["movie-"+x.id]?.liked);
                    const Row = ({title, data, empty}) => (<>
                      <View style={s.sectionHead}>
                        <Text style={s.h2}>{title}</Text>
                        <Text style={s.amber}>Ver tudo ({data.length})</Text>
                      </View>
                      {data.length===0 ? <Text style={s.body}>{empty}</Text> : (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                          {data.map(x=>(
                            <Pressable key={title+x.id} style={s.posterCard} onPress={()=>key&&openDetail(x)}>
                              {x.poster_path
                                ? <Image source={{uri:`https://image.tmdb.org/t/p/w342${x.poster_path}`}} style={s.posterBig} />
                                : <View style={[s.posterBig,s.posterFallback]}><Text style={s.posterText}>{x.title}</Text></View>}
                              <View style={s.progressTrack}><View style={[s.progressFill,{width: myState[x.media_type+"-"+x.id]?.watched?"100%":"35%"}]} /></View>
                              <Text style={s.tileTitle} numberOfLines={1}>{x.title}</Text>
                            </Pressable>))}
                        </ScrollView>)}
                    </>);
                    return (<>
                      <Row title="Minhas séries" data={series} empty="Nenhuma série salva ainda." />
                      <Row title="Séries favoritas" data={favSeries} empty="Curta uma série para ela ficar fixada aqui." />
                      <Row title="Meus filmes" data={films} empty="Nenhum filme salvo ainda." />
                      <Row title="Filmes favoritos" data={favFilms} empty="Curta um filme para ele ficar fixado aqui." />
                    </>);
                  })()}
                  <Text style={s.h2}>Sua biblioteca</Text>
{[["◷","Histórico",watched.length],["☰","Listas pessoais",lists.length],
                      ["?","Avaliação pendente",pending.length],
                      ["♥","Avaliações",ratings],["★","Mais bem avaliados",topRated.length]].map(([icon,label,count])=>(
                      <View key={label} style={s.libraryRow}>
                        <View style={s.libraryIcon}><Text style={s.shortcutIcon}>{icon}</Text></View>
                        <Text style={[s.body,{flex:1,fontWeight:"700"}]}>{label}</Text>
                        <Text style={s.libraryCount}>{count}</Text>
                        <Text style={s.amber}>›</Text>
                      </View>))}
                  <Text style={s.h2}>Avaliações pendentes</Text>
                  {pending.length===0?<Text style={s.body}>Nada pendente. Assistiu, avaliou!</Text>
                    :pending.map(x=>(<Pressable key={"pend"+x.id} style={s.bigGhost} onPress={()=>key&&openDetail(x)}>
                      <Text style={s.bigGhostText}>{x.title}</Text><Text style={s.amber}>Avaliar ★</Text></Pressable>))}
                  <Text style={s.h2}>Mais bem avaliados por você</Text>
                  {topRated.length===0?<Text style={s.body}>Avalie títulos para montar seu ranking.</Text>
                    :topRated.map(x=>(<Pressable key={"top"+x.id} style={s.bigGhost} onPress={()=>key&&openDetail(x)}>
                      <Text style={s.bigGhostText}>{x.title}</Text>
                      <Text style={s.amber}>{"★".repeat(myState[x.media_type+"-"+x.id].rating)}</Text></Pressable>))}
                  <Text style={s.h2}>Notificações</Text>
                  {calendar.length===0
                    ?<Text style={s.body}>Quando sair episódio novo das suas séries ou estrear um filme guardado, avisamos aqui.</Text>
                    :calendar.map((c,i)=>(<View key={"not"+i} style={s.card}>
                      <Text style={s.body}>🔔 {c.title}: novo episódio em {c.ep.air_date}</Text></View>))}
                  <Text style={s.h2}>Compartilhar</Text>
                  <TextInput style={s.search} placeholder="Seu @ do Instagram"
                    placeholderTextColor={C.muted} value={profile.instagram}
                    onChangeText={(t)=>saveProfile({instagram:t})} autoCapitalize="none" />
                  <Pressable style={s.bigPrimary} onPress={()=>Share.share({
                    message:`🎬 No Binge Theory sou nível ${level}, com ${points} pontos, ${watched.length} títulos assistidos e ${hours}h de cinema! ${profile.instagram?"@"+profile.instagram.replace("@",""):""}`})}>
                    <Text style={s.bigPrimaryText}>Compartilhar minha classificação</Text>
                  </Pressable>
                  <Text style={s.sub}>Abre a folha de compartilhamento — escolha Instagram para postar ou mandar para os stories.</Text>
                  <Text style={s.h2}>Review do ano</Text>
                  <View style={s.card}>
                    <Text style={s.body}>Seu {new Date().getFullYear()} até agora: {watched.length} títulos assistidos, {hours}h de tela, {ratings} avaliações, {comments} comentários, nível {level}.</Text>
                    <Text style={s.sub}>Em dezembro, o review completo do ano aparece aqui.</Text>
                  </View>
                </>);
              })()}
              <Text style={s.h2}>Filmes favoritos</Text>
              {saved.filter(x=>x.media_type==="movie" && myState["movie-"+x.id]?.liked).length===0
                ? <Text style={s.body}>Curta um filme no detalhe para ele aparecer aqui.</Text>
                : saved.filter(x=>x.media_type==="movie" && myState["movie-"+x.id]?.liked).map(x=>(
                  <Pressable key={"fav"+x.id} style={s.bigGhost} onPress={()=>key&&openDetail(x)}>
                    <Text style={s.bigGhostText}>♥ {x.title}</Text><Text style={s.amber}>★ {(x.vote_average||0).toFixed(1)}</Text>
                  </Pressable>))}
              <Text style={s.h2}>Séries favoritas</Text>
              {saved.filter(x=>x.media_type==="tv" && myState["tv-"+x.id]?.liked).length===0
                ? <Text style={s.body}>Curta uma série no detalhe para ela aparecer aqui.</Text>
                : saved.filter(x=>x.media_type==="tv" && myState["tv-"+x.id]?.liked).map(x=>(
                  <Pressable key={"favs"+x.id} style={s.bigGhost} onPress={()=>key&&openDetail(x)}>
                    <Text style={s.bigGhostText}>♥ {x.title}</Text><Text style={s.amber}>★ {(x.vote_average||0).toFixed(1)}</Text>
                  </Pressable>))}
              <Text style={s.h2}>Minhas listas</Text>
              {lists.map((l,i)=>(<View key={i} style={s.card}>
                <Text style={s.body}><Text style={{fontWeight:"800"}}>{l.name}</Text></Text>
                <Text style={s.sub}>{(l.items||[]).length} títulos · lista pessoal</Text>
                {(l.items||[]).map((x,j)=><Text key={j} style={s.body}>• {x.title}</Text>)}</View>))}
              <TextInput style={s.search} placeholder="Nome da nova lista (ex.: Maratona Nolan)"
                placeholderTextColor={C.muted} value={newList} onChangeText={setNewList} />
              <Pressable style={s.bigGhost} onPress={createList}>
                <Text style={s.bigGhostText}>Criar lista</Text><Text style={s.amber}>＋</Text>
              </Pressable>
              <Text style={s.h2}>Conta Binge Theory</Text>
              {session ? (<>
                <Text style={s.body}>Logado como {session.user?.email}</Text>
                <Pressable style={s.bigGhost} onPress={() => syncSaved()}>
                  <Text style={s.bigGhostText}>Sincronizar minha lista</Text><Text style={s.amber}>↻</Text>
                </Pressable>
                <Pressable style={s.bigGhost} onPress={signOut}>
                  <Text style={s.bigGhostText}>Sair da conta</Text><Text style={s.amber}>→</Text>
                </Pressable>
              </>) : (<>
                <TextInput style={s.search} placeholder="Seu email" placeholderTextColor={C.muted}
                  value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
                <TextInput style={s.search} placeholder="Sua senha" placeholderTextColor={C.muted}
                  value={password} onChangeText={setPassword} secureTextEntry />
                <Pressable style={s.bigPrimary} onPress={signIn}>
                  <Text style={s.bigPrimaryText}>Entrar com email</Text>
                </Pressable>
              </>)}
              {authMsg ? <Text style={s.sub}>{authMsg}</Text> : null}
              <Text style={s.h2}>Chave pública do Supabase</Text>
              <Text style={s.body}>A publishable key do seu projeto. Fica só neste aparelho.</Text>
              <TextInput style={s.search} placeholder="sb_publishable_…" placeholderTextColor={C.muted}
                value={sbKeyInput} onChangeText={setSbKeyInput} autoCapitalize="none" secureTextEntry />
              <Pressable style={s.bigGhost} onPress={async () => {
                await AsyncStorage.setItem("binge_sb_key", sbKeyInput.trim());
                setSbKey(sbKeyInput.trim()); setAuthMsg("Chave do Supabase guardada neste aparelho.");
              }}><Text style={s.bigGhostText}>Guardar chave do Supabase</Text><Text style={s.amber}>✓</Text></Pressable>
              <Text style={s.h2}>Chave TMDB</Text>
              <Text style={s.body}>Cole a sua chave gratuita da API do TMDB. Fica só neste aparelho.</Text>
              <TextInput style={s.search} placeholder="A sua chave de API" placeholderTextColor={C.muted}
                value={keyInput} onChangeText={setKeyInput} autoCapitalize="none" secureTextEntry />
              <Pressable style={s.bigPrimary} onPress={async () => {
                await AsyncStorage.setItem("binge_tmdb_key", keyInput.trim());
                setKey(keyInput.trim()); setTab("Descobrir");
              }}><Text style={s.bigPrimaryText}>Guardar chave e carregar tendências</Text></Pressable>
            </>)}
          </ScrollView>
        )}
      </View>
      {tab === "Descobrir" && !query && (
        <ScrollView contentContainerStyle={s.pad}>
          {sections.map((sec) => (
            <View key={sec.title}>
              <Text style={s.h2}>{sec.title}</Text>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {sec.items.map((x) => (
                  <Pressable key={sec.title+x.id} style={s.castCard} onPress={() => openDetail(x)}>
                    {x.poster_path
                      ? <Image source={{ uri: `https://image.tmdb.org/t/p/w185${x.poster_path}` }} style={s.castPhoto} />
                      : <View style={[s.castPhoto, s.posterFallback]}><Text style={s.posterText}>{x.title||x.name}</Text></View>}
                    <Text style={s.tileTitle} numberOfLines={2}>{x.title || x.name}</Text>
                    <Text style={s.amber}>★ {(x.vote_average||0).toFixed(1)}</Text>
                  </Pressable>))}
              </ScrollView>
            </View>))}
        </ScrollView>
      )}
      {tab === "Descobrir" && !!query && (loading
        ? <ActivityIndicator color={C.amber} size="large" />
        : <FlatList data={items} keyExtractor={(x) => x.media_type + x.id} numColumns={3}
            contentContainerStyle={s.grid}
            renderItem={({ item }) => {
              const title = item.title || item.name;
              const img = item.poster_path || item.profile_path;
              return (
                <Pressable style={s.tile} onPress={() => openDetail(item)}>
                  {img
                    ? <Image source={{ uri: `https://image.tmdb.org/t/p/w342${img}` }} style={s.poster} />
                    : <View style={[s.poster, s.posterFallback]}><Text style={s.posterText}>{title}</Text></View>}
                  <Text style={s.tileTitle} numberOfLines={2}>{title}</Text>
                  <Text style={s.amber}>
                    {item.media_type === "person" ? (item.known_for_department || "Pessoa")
                      : `${item.media_type === "tv" ? "Série" : "Filme"} · ★ ${(item.vote_average || 0).toFixed(1)}`}
                  </Text>
                </Pressable>
              );
            }} />)}
      <View style={s.tabbar}>
        {TABS.map((t) => (
          <Pressable key={t} style={[s.tab, tab === t && s.tabOn]} onPress={() => setTab(t)}>
            <Text style={[s.tabText, tab === t && s.tabTextOn]}>{t}</Text>
          </Pressable>
        ))}
      </View>
    </SafeAreaView>
  );
}

const s = StyleSheet.create({
  root: { flex: 1, backgroundColor: C.coal },
  pad: { padding: 20, paddingBottom: 110 },
  brand: { color: C.bone, fontSize: 22, fontWeight: "800" },
  h1: { color: C.bone, fontSize: 24, fontWeight: "800", marginVertical: 10 },
  h2: { color: C.bone, fontSize: 16, fontWeight: "700", marginTop: 24, marginBottom: 10 },
  sub: { color: C.muted, marginBottom: 12 },
  body: { color: C.bone, fontSize: 14, lineHeight: 20, marginVertical: 6 },
  amber: { color: C.amber, fontSize: 13, fontWeight: "700" },
  search: {
    backgroundColor: "#ffffff14", borderColor: "#ffffff2b", borderWidth: 1,
    borderRadius: 999, color: C.bone, fontSize: 16, minHeight: 56,
    paddingHorizontal: 22, marginVertical: 10,
  },
  grid: { paddingHorizontal: 14, paddingBottom: 110 },
  tile: { flex: 1, margin: 6, maxWidth: "31%" },
  poster: { width: "100%", height: 150, borderRadius: 20, backgroundColor: C.petrol },
  posterFallback: { justifyContent: "flex-end", padding: 8 },
  posterText: { color: "#fff", fontWeight: "800" },
  tileTitle: { color: C.bone, fontWeight: "700", marginTop: 8 },
  hero: { width: "100%", height: 200, borderRadius: 26, marginVertical: 14 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    color: C.bone, backgroundColor: C.petrol, borderRadius: 999,
    paddingHorizontal: 16, paddingVertical: 9, overflow: "hidden", fontWeight: "700",
  },
  bigPrimary: {
    backgroundColor: C.amber, borderRadius: 999, minHeight: 56,
    alignItems: "center", justifyContent: "center", marginTop: 20, paddingHorizontal: 22,
  },
  bigPrimaryText: { color: "#1c1408", fontSize: 17, fontWeight: "800" },
  bigGhost: {
    backgroundColor: "#ffffff10", borderColor: "#ffffff2b", borderWidth: 1, borderRadius: 999,
    minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 22, marginVertical: 5,
  },
  bigGhostText: { color: C.bone, fontSize: 16, fontWeight: "700", flex: 1 },
  round: {
    width: 48, height: 48, borderRadius: 24, borderColor: "#ffffff2b", borderWidth: 1,
    backgroundColor: "#ffffff12", alignItems: "center", justifyContent: "center",
  },
  roundText: { color: C.bone, fontSize: 20 },
  tabbar: {
    position: "absolute", bottom: 16, left: 16, right: 16, flexDirection: "row",
    backgroundColor: "#100e0cee", borderColor: "#ffffff22", borderWidth: 1,
    borderRadius: 999, padding: 8,
  },
  tab: { flex: 1, minHeight: 52, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  tabOn: { backgroundColor: C.petrol },
  tabText: { color: C.muted, fontWeight: "700" },
  tabTextOn: { color: C.bone },
  castCard: { width: 110, marginRight: 12 },
  castPhoto: { width: 110, height: 140, borderRadius: 20, backgroundColor: "#2a2118" },
  actionPill: { borderColor: "#ffffff2b", borderWidth: 1, borderRadius: 999,
    paddingHorizontal: 20, paddingVertical: 14, marginTop: 14, marginRight: 10,
    backgroundColor: "#ffffff10" },
  actionOn: { backgroundColor: "#c9974f" },
  actionText: { color: "#e8e0d0", fontWeight: "800", fontSize: 16 },
  starBtn: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center",
    backgroundColor: "#ffffff10", marginRight: 8 },
  star: { color: "#5a5348", fontSize: 24 },
  starOn: { color: "#c9974f" },
  cover: { width: "100%", height: 210, borderRadius: 28 },
  avatarRing: { width: 118, height: 118, borderRadius: 59, alignSelf: "center",
    marginTop: -59, backgroundColor: "#141210", borderColor: "#c9974f", borderWidth: 3,
    alignItems: "center", justifyContent: "center" },
  levelCard: { backgroundColor: "#141210", borderColor: "#c9974f55", borderWidth: 1,
    borderRadius: 24, padding: 18, marginVertical: 10 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginVertical: 8 },
  statBox: { width: "31%", backgroundColor: "#141210", borderRadius: 20,
    paddingVertical: 14, alignItems: "center" },
  statNum: { color: "#e8e0d0", fontSize: 20, fontWeight: "800" },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  posterCard: { width: 128, marginRight: 12 },
  posterBig: { width: 128, height: 188, borderRadius: 18, backgroundColor: "#2a2118" },
  progressTrack: { height: 5, borderRadius: 3, backgroundColor: "#ffffff22", marginTop: 8, overflow: "hidden" },
  progressFill: { height: 5, borderRadius: 3, backgroundColor: "#c9974f" },
  libraryRow: { flexDirection: "row", alignItems: "center", gap: 14,
    backgroundColor: "#0d0b09", borderLeftColor: "#c9974f", borderLeftWidth: 3,
    borderRadius: 999, paddingVertical: 12, paddingHorizontal: 16, marginVertical: 5 },
  libraryIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: "#2a2118",
    alignItems: "center", justifyContent: "center" },
  libraryCount: { color: "#e8e0d0", fontSize: 18, fontWeight: "800" },
  shortcutIcon: { color: "#c9974f", fontSize: 22, fontWeight: "800" },
  avatarPhoto: { width: 112, height: 112, borderRadius: 56 },
  commentImage: { width: "100%", height: 220, borderRadius: 18 },
  editBtn: { backgroundColor: "#2a2118", borderColor: "#c9974f", borderWidth: 1,
    borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10, marginLeft: 12 },
  imageGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  imageCell: { width: "48%" },
  imageThumb: { width: "100%", height: 104, borderRadius: 14, backgroundColor: "#2a2118" },
  episodeRow: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 6 },
  episodeThumb: { width: 96, height: 56, borderRadius: 12, backgroundColor: "#2a2118" },
  checkBtn: { width: 40, height: 40, borderRadius: 20, borderColor: "#c9974f", borderWidth: 2,
    alignItems: "center", justifyContent: "center" },
  checkOn: { backgroundColor: "#c9974f" },
  watchCard: { flexDirection: "row", gap: 14, alignItems: "center", marginVertical: 8 },
  watchPoster: { width: 84, height: 126, borderRadius: 14, backgroundColor: "#2a2118" },
  progressTrack: { height: 6, borderRadius: 3, backgroundColor: "#2a2118", marginTop: 8 },
  progressFill: { height: 6, borderRadius: 3, backgroundColor: "#c9974f" },
  soonCard: { width: 120, marginRight: 14 },
  soonPoster: { width: 120, height: 180, borderRadius: 16, backgroundColor: "#2a2118" },
  card: { backgroundColor: "#ffffff0d", borderColor: "#ffffff1f", borderWidth: 1,
    borderRadius: 24, padding: 18, marginVertical: 6 },
});
