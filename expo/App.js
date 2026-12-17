import React, { useEffect, useRef, useState } from "react";
import {
  ActivityIndicator, FlatList, Image, Pressable, SafeAreaView,
  ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";

// Binge Theory — Android/iOS (Expo). Mesma identidade da versão web:
// paleta Nolan, botões grandes arredondados, botões pequenos circulares.
const C = {
  coal: "#10151c", slate: "#1b2733", petrol: "#2e4a5a", teal: "#3a6b6b",
  amber: "#c9974f", bone: "#e8e0d0", muted: "#a9b4ba",
};
const TMDB = "https://api.themoviedb.org/3";
const TABS = ["Hoje", "Descobrir", "Social", "Perfil"];

export default function App() {
  const [tab, setTab] = useState("Descobrir");
  const [key, setKey] = useState("");
  const [keyInput, setKeyInput] = useState("");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState(null);
  const [saved, setSaved] = useState([]);
  const searchTimer = useRef(null);

  useEffect(() => {
    AsyncStorage.getItem("binge_tmdb_key").then((k) => { if (k) setKey(k); });
    AsyncStorage.getItem("binge_saved").then((v) => {
      if (v) { try { setSaved(JSON.parse(v)); } catch (e) {} }
    });
  }, []);
  useEffect(() => { if (key) loadTrending(); }, [key]);

  async function tmdb(path, lang) {
    const sep = path.includes("?") ? "&" : "?";
    const r = await fetch(`${TMDB}${path}${sep}api_key=${encodeURIComponent(key)}&language=${lang || "pt-PT"}`);
    if (!r.ok) throw new Error("TMDB " + r.status);
    return r.json();
  }
  async function toggleSaved(item) {
    const id = item.media_type + "-" + item.id;
    const next = saved.includes(id) ? saved.filter((x) => x !== id) : [...saved, id];
    setSaved(next);
    await AsyncStorage.setItem("binge_saved", JSON.stringify(next));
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
    const [d, credits, providers] = await Promise.all([
      tmdb(`/${type}/${item.id}`), tmdb(`/${type}/${item.id}/credits`),
      tmdb(`/${type}/${item.id}/watch/providers`),
    ]);
    const pt = (providers.results || {}).PT || {};
    const watch = [...new Set([...(pt.flatrate || []), ...(pt.rent || []), ...(pt.buy || [])]
      .map((p) => p.provider_name))];
    setDetail({ ...d, media_type: type, cast: (credits.cast || []).slice(0, 10), watch });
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
              : `${detail.media_type === "tv" ? "Série" : "Filme"} · ★ ${(detail.vote_average || 0).toFixed(1)}`}
          </Text>
          <Text style={s.body}>{detail.overview || detail.biography || "Sem sinopse em português."}</Text>
          {detail.watch?.length ? <>
            <Text style={s.h2}>Onde assistir (Portugal)</Text>
            <View style={s.row}>{detail.watch.map((w) => <Text key={w} style={s.pill}>{w}</Text>)}</View>
          </> : null}
          {detail.cast?.length ? <>
            <Text style={s.h2}>Elenco</Text>
            {detail.cast.map((c) => <Text key={c.id} style={s.body}>{c.name} — {c.character}</Text>)}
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
          {!detail.person && (
            <Pressable style={s.bigPrimary} onPress={() => toggleSaved(detail)}>
              <Text style={s.bigPrimaryText}>
                {saved.includes(detail.media_type + "-" + detail.id) ? "✓ Na tua lista" : "＋ Quero ver"}
              </Text>
            </Pressable>
          )}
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
              : "Sem chave TMDB neste aparelho · cola em Perfil"}</Text>
          </>
        )}
        {tab === "Perfil" && (
          <>
            <Text style={s.body}>Cola a tua chave gratuita da API do TMDB. Fica só neste aparelho.</Text>
            <TextInput style={s.search} placeholder="A tua chave de API" placeholderTextColor={C.muted}
              value={keyInput} onChangeText={setKeyInput} autoCapitalize="none" secureTextEntry />
            <Pressable style={s.bigPrimary} onPress={async () => {
              await AsyncStorage.setItem("binge_tmdb_key", keyInput.trim());
              setKey(keyInput.trim()); setTab("Descobrir");
            }}><Text style={s.bigPrimaryText}>Guardar chave e carregar tendências</Text></Pressable>
          </>
        )}
        {(tab === "Hoje" || tab === "Social") && (
          <Text style={s.body}>Em construção — o mesmo ecrã da versão web, a caminho do telemóvel.</Text>
        )}
      </View>
      {tab === "Descobrir" && (loading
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
  h1: { color: C.bone, fontSize: 30, fontWeight: "800", marginVertical: 10 },
  h2: { color: C.bone, fontSize: 19, fontWeight: "700", marginTop: 24, marginBottom: 10 },
  sub: { color: C.muted, marginBottom: 12 },
  body: { color: C.bone, fontSize: 16, lineHeight: 24, marginVertical: 6 },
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
    backgroundColor: "#16202bee", borderColor: "#ffffff22", borderWidth: 1,
    borderRadius: 999, padding: 8,
  },
  tab: { flex: 1, minHeight: 52, borderRadius: 999, alignItems: "center", justifyContent: "center" },
  tabOn: { backgroundColor: C.petrol },
  tabText: { color: C.muted, fontWeight: "700" },
  tabTextOn: { color: C.bone },
});
