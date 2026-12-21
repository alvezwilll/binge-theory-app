import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  ActivityIndicator, Alert, Animated, Easing, FlatList, Image, Linking, PanResponder, Platform, Pressable, SafeAreaView, Share,
  ScrollView, StyleSheet, Text, TextInput, View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
import { StatusBar } from "expo-status-bar";
// Recursos nativos do app instalável (não existem no Expo Go):
// notificações push, detecção de print e foto da galeria.
let Notifications = null, ScreenCapture = null, ImagePicker = null;
try { Notifications = require("expo-notifications"); } catch (err) {}
try { ScreenCapture = require("expo-screen-capture"); } catch (err) {}
try { ImagePicker = require("expo-image-picker"); } catch (err) {}
let WebBrowser = null;
try { WebBrowser = require("expo-web-browser"); } catch (err) {}
let AppleAuth = null;
try { AppleAuth = require("expo-apple-authentication"); } catch (err) {}
let BlurView = null;
try { BlurView = require("expo-blur").BlurView; } catch (err) {}
let Sharing = null, FileSystem = null, ViewShot = null;
try { ViewShot = require("react-native-view-shot"); } catch (err) {}
try { Sharing = require("expo-sharing"); } catch (err) {}
try { FileSystem = require("expo-file-system/legacy"); } catch (err) {
  try { FileSystem = require("expo-file-system"); } catch (e2) {} }
const TERMS_URL = "https://alvezwilll.github.io/binge-theory-app/termos.html";
const PRIVACY_URL = "https://alvezwilll.github.io/binge-theory-app/privacidade.html";
const SUPPORT_EMAIL = "willalvezfotografias@gmail.com";
// Filtro básico de conteúdo ofensivo (diretriz 1.2 da App Store):
// comentários com estas palavras não são publicados.
const BAD_WORDS = ["porra","caralho","puta","merda","foda","foder","fodase","buceta",
  "piroca","viado","bicha","cuzao","arrombado","vagabunda","piranha","cu",
  "fuck","shit","bitch","asshole","nigger","faggot","cunt","whore","bastard","dick","pussy"];
function hasOffensiveWord(text) {
  const norm = String(text || "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").toLowerCase();
  return BAD_WORDS.some((w) => new RegExp("\\b" + w + "\\b").test(norm));
}
function todayLocal() {
  const d = new Date();
  return d.getFullYear() + "-" + String(d.getMonth() + 1).padStart(2, "0") +
    "-" + String(d.getDate()).padStart(2, "0");
}
if (Notifications) {
  Notifications.setNotificationHandler({
    handleNotification: async () => ({
      shouldShowBanner: true, shouldShowList: true,
      shouldPlaySound: false, shouldSetBadge: false }),
  });
}

// Binge Theory — Android/iOS (Expo). Mesma identidade da versão web:
// paleta Nolan, botões grandes arredondados, botões pequenos circulares.
// Temas do Binge Theory (Configurações → Aparência). O padrão é o
// Preto & Âmbar Cinema; os outros trocam as cores do app inteiro.
const THEMES = {
  ambar: { name: "Preto & Âmbar Cinema", desc: "Fundo âmbar de cinema · cartões redondos", dark: true,
    bg: "cinema", bgGlow: "rgba(201,151,79,0.20)", bgGlow2: "rgba(138,106,59,0.16)", pattern: "rgba(232,192,122,0.10)", layout: { radius: 20, chip: 999, button: 999, dock: 999, poster: 16, pad: 20, gap: 28 },
    coal: "#050508", slate: "#141210", petrol: "#2a2118", teal: "#8a6a3b",
    amber: "#c9974f", amberLight: "#e8c07a", bone: "#e8e0d0", muted: "#a9b4ba",
    card: "rgba(255,255,255,0.06)", border: "rgba(255,235,200,0.22)",
    borderAccent: "rgba(201,151,79,0.55)", actionOn: "#3a2a16",
    onAmber: "#1c1408", glow: "rgba(201,151,79,0.13)",
    glass: "rgba(26,20,14,0.52)", glassSolid: "rgba(28,22,16,0.92)",
    glassBorder: "rgba(255,235,200,0.22)" },
  polar: { name: "Polar", desc: "Fundo claro gelado · cartões amplos e arejados", dark: false,
    bg: "polar", bgGlow: "rgba(185,126,44,0.20)", bgGlow2: "rgba(140,180,220,0.22)", pattern: "rgba(29,23,16,0.08)", layout: { radius: 28, chip: 16, button: 20, dock: 28, poster: 20, pad: 24, gap: 34 },
    coal: "#f4f0e8", slate: "#ffffff", petrol: "#e9e0cf", teal: "#b08a4f",
    amber: "#b97e2c", amberLight: "#8a5a12", bone: "#1d1710", muted: "#6f6455",
    card: "rgba(255,255,255,0.72)", border: "rgba(29,23,16,0.16)",
    borderAccent: "rgba(185,126,44,0.6)", actionOn: "#f3dfba",
    onAmber: "#fff8ec", glow: "rgba(185,126,44,0.16)",
    glass: "rgba(255,255,255,0.55)", glassSolid: "rgba(255,255,255,0.94)",
    glassBorder: "rgba(29,23,16,0.16)" },
  pbEscuro: { name: "Noir", desc: "Fundo granulado · cantos retos, denso", dark: true,
    bg: "grain", bgGlow: "rgba(255,255,255,0.10)", bgGlow2: "rgba(255,255,255,0.06)", pattern: "rgba(255,255,255,0.16)", layout: { radius: 6, chip: 6, button: 8, dock: 10, poster: 6, pad: 16, gap: 20 },
    coal: "#000000", slate: "#111111", petrol: "#1e1e1e", teal: "#8a8a8a",
    amber: "#f5f5f5", amberLight: "#ffffff", bone: "#ffffff", muted: "#a8a8a8",
    card: "rgba(255,255,255,0.07)", border: "rgba(255,255,255,0.24)",
    borderAccent: "rgba(255,255,255,0.6)", actionOn: "#2c2c2c",
    onAmber: "#000000", glow: "rgba(255,255,255,0.10)",
    glass: "rgba(18,18,18,0.55)", glassSolid: "rgba(18,18,18,0.94)",
    glassBorder: "rgba(255,255,255,0.24)" },
  pbClaro: { name: "Estúdio", desc: "Fundo de estúdio em grade · linhas retas", dark: false,
    bg: "studio", bgGlow: "rgba(0,0,0,0.07)", bgGlow2: "rgba(0,0,0,0.05)", pattern: "rgba(10,10,10,0.09)", layout: { radius: 12, chip: 10, button: 12, dock: 18, poster: 10, pad: 20, gap: 26 },
    coal: "#fafafa", slate: "#ffffff", petrol: "#e8e8e8", teal: "#777777",
    amber: "#111111", amberLight: "#000000", bone: "#0a0a0a", muted: "#666666",
    card: "rgba(255,255,255,0.8)", border: "rgba(10,10,10,0.16)",
    borderAccent: "rgba(10,10,10,0.55)", actionOn: "#e2e2e2",
    onAmber: "#ffffff", glow: "rgba(0,0,0,0.08)",
    glass: "rgba(255,255,255,0.6)", glassSolid: "rgba(255,255,255,0.95)",
    glassBorder: "rgba(10,10,10,0.16)" },
  vermelho: { name: "Cortina Vermelha", desc: "Cortina com vinheta · veludo arredondado", dark: true,
    bg: "curtain", bgGlow: "rgba(229,72,77,0.22)", bgGlow2: "rgba(120,20,28,0.30)", pattern: "rgba(0,0,0,0.28)", layout: { radius: 22, chip: 999, button: 999, dock: 999, poster: 18, pad: 20, gap: 30 },
    coal: "#120405", slate: "#1e0a0c", petrol: "#351116", teal: "#a04a50",
    amber: "#e5484d", amberLight: "#ff8589", bone: "#f8e9e9", muted: "#c9a6a6",
    card: "rgba(255,255,255,0.06)", border: "rgba(255,205,205,0.22)",
    borderAccent: "rgba(229,72,77,0.6)", actionOn: "#47161b",
    onAmber: "#ffffff", glow: "rgba(229,72,77,0.16)",
    glass: "rgba(34,10,12,0.55)", glassSolid: "rgba(34,10,12,0.94)",
    glassBorder: "rgba(255,205,205,0.22)" },
  verde: { name: "Neon da Madrugada", desc: "Grade neon brilhante · chips retos", dark: true,
    bg: "neon", bgGlow: "rgba(47,224,122,0.20)", bgGlow2: "rgba(20,180,160,0.14)", pattern: "rgba(47,224,122,0.14)", layout: { radius: 16, chip: 12, button: 16, dock: 22, poster: 12, pad: 18, gap: 24 },
    coal: "#03110a", slate: "#071a10", petrol: "#0d2b1a", teal: "#3f9e68",
    amber: "#2fe07a", amberLight: "#7dffb0", bone: "#e6fff0", muted: "#9fc7ae",
    card: "rgba(255,255,255,0.06)", border: "rgba(190,255,215,0.22)",
    borderAccent: "rgba(47,224,122,0.6)", actionOn: "#0f3d24",
    onAmber: "#04150a", glow: "rgba(47,224,122,0.15)",
    glass: "rgba(6,26,15,0.55)", glassSolid: "rgba(6,26,15,0.94)",
    glassBorder: "rgba(190,255,215,0.22)" },
};
const DEFAULT_PREFS = { theme: "ambar", ratingScale: 5, ratingSymbol: "star",
  animations: true, hideSpoilers: true, originalTitles: false,
  region: "PT", notifications: false };
// Níveis 1 a 100 do Perfil, calculados pelo que foi assistido:
// episódio = 10 XP, filme = 25 XP (dura ~2,5 episódios), série marcada
// inteira sem episódios individuais = 100 XP. A curva é longa de
// propósito: o XP acumulado para o nível L é 90*(L-1) + 4*(L-1)^2,2.
// Nível 100 pede ~107 mil XP (~10.700 episódios ou ~4.300 filmes);
// quem tem ~1.600 episódios fica por volta do nível 39, não em 100%.
const LEVEL_BANDS = [
  "Figurante Dedicado",            // 1–10
  "Caçador de Trailers",           // 11–20
  "Maratonista do Sofá",           // 21–30
  "Crítico de Boteco",             // 31–40
  "Diretor de Maratonas",          // 41–50
  "Mestre da Pipoca",              // 51–60
  "Lenda da Sessão da Meia-Noite", // 61–70
  "Imperador do Streaming",        // 71–80
  "Oráculo da Sétima Arte",        // 81–90
  "Divindade do Cinema",           // 91–100
];
function xpForLevel(level) {
  const n = Math.max(0, Math.min(100, level) - 1);
  return Math.round(90 * n + 4 * Math.pow(n, 2.2));
}
function levelFromXp(xp) {
  let level = 1;
  while (level < 100 && xp >= xpForLevel(level + 1)) level += 1;
  const current = xpForLevel(level);
  const next = level >= 100 ? current : xpForLevel(level + 1);
  const progress = level >= 100 ? 1
    : Math.max(0, Math.min(1, (xp - current) / Math.max(1, next - current)));
  return { level, band: LEVEL_BANDS[Math.floor((level - 1) / 10)],
    current, next, progress, remaining: Math.max(0, next - xp) };
}

// Conquistas do Binge Theory: 60 medalhas em famílias com escadas,
// calculadas de dados reais (episódios, filmes, horas, temporadas,
// avaliações, comentários, listas, seguidores, gêneros, décadas,
// países, nível...). Cinco são secretas: aparecem como "?" até
// desbloquear. Nomes próprios, no humor da casa.
function buildAchievements(st) {
  const A = [];
  const fam = (key, icon, how, tiers) => tiers.forEach(([goal, name, desc]) =>
    A.push({ id: key + "-" + goal, icon, name, desc, how,
      value: Math.min(st[key] || 0, goal), goal, secret: false }));
  fam("episodes", "📺", "Marque episódios como assistidos.", [
    [1, "Primeiro play", "O episódio que começou tudo. O sofá nem sabia o que vinha."],
    [10, "Dez episódios, já era", "10 episódios. A maratona começou sem você perceber."],
    [25, "Aquecimento de maratona", "25 episódios. O controle já reconhece sua digital."],
    [100, "Centenário do controle", "100 episódios. A pilha do controle pediu aposentadoria."],
    [250, "Duzentos e cinquenta episódios", "250 episódios. O sofá já decorou seu nome."],
    [500, "Quinhentos e contando", "500 episódios. Você já viu mais TV que muita emissora."],
    [1000, "Mil episódios, zero arrependimento", "1000 episódios. Arrependimento? Só o de não ter começado antes."],
    [1500, "Mil e quinhentos episódios", "1500 episódios. Currículo de maratonista profissional."],
    [2500, "Lenda do “só mais um”", "2500 episódios. “Só mais um” virou estilo de vida."],
    [5000, "Cinco mil episódios, lenda viva", "5000 episódios. Nem a TV a cabo acompanhou você."]]);
  fam("movies", "🍿", "Marque filmes como assistidos.", [
    [1, "Estreia na sala", "Primeiro filme registrado. Que comecem os créditos."],
    [10, "Dez sessões, dez pipocas", "10 filmes. A pipoca já tem seu lugar cativo."],
    [25, "Vinte e cinco sessões", "25 filmes. A pipoca já vem no automático."],
    [50, "Meio século de filmes", "50 filmes. Meio caminho para o clube dos cem."],
    [100, "Clube dos cem", "100 filmes. Carteirinha de cinéfilo carimbada."],
    [200, "Duzentos filmes, duzentos mundos", "200 filmes. Passaporte cinematográfico carimbado."],
    [250, "Duzentos e cinquenta créditos finais", "250 filmes. Você lê crédito final por esporte."],
    [500, "Quinhentos pôsteres na parede", "500 filmes. A parede acabou, a coleção não."],
    [1000, "Mil filmes, mil vidas", "1000 filmes. Você viveu mil vidas sem sair do sofá."]]);
  fam("hours", "⏳", "Acumule horas de filmes e episódios assistidos.", [
    [10, "Dez horas de tela", "10 horas. Um fim de semana bem gasto."],
    [50, "Fim de semana perdido (bem perdido)", "50 horas. Perdido nada: investido."],
    [100, "Cem horas de cinema", "100 horas no escuro, do melhor jeito."],
    [250, "Duzentas e cinquenta horas", "250 horas. Uma semana inteira de cinema."],
    [500, "Quinhentas horas no escuro", "500 horas. A luz do dia virou coadjuvante."],
    [1000, "Mil horas, luz do dia é lenda", "1000 horas assistidas. O sol que lute."],
    [2000, "Duas mil horas de escuridão boa", "2000 horas. O projetor te chama pelo nome."]]);
  fam("seasons", "🏁", "Conclua temporadas inteiras (todos os episódios lançados).", [
    [1, "Temporada fechada com chave de ouro", "Primeira temporada zerada. Final de temporada respeitado."],
    [5, "Cinco temporadas fechadas", "5 temporadas zeradas. Final nenhum te intimida."],
    [10, "Dez temporadas no bolso", "10 temporadas concluídas. Cliffhanger nenhum te segura."],
    [25, "Vinte e cinco finais de temporada", "25 temporadas. Você sobreviveu a todos os finais."],
    [50, "Cinquenta temporadas, um sofá", "50 temporadas. O sofá já tem seu formato."],
    [100, "Cem temporadas, um trono", "100 temporadas concluídas. O sofá virou trono."]]);
  fam("seriesDone", "🏆", "Conclua séries encerradas ou canceladas assistindo tudo.", [
    [1, "Primeira série zerada", "Uma série inteira, do piloto ao adeus."],
    [3, "Três séries zeradas", "3 séries inteiras. O museu abriu as portas."],
    [5, "Cinco séries no museu", "5 séries concluídas, expostas com orgulho."],
    [10, "Dez séries concluídas", "10 adeus difíceis, todos enfrentados."],
    [25, "Vinte e cinco adeus difíceis", "25 séries zeradas. Coração de maratonista."],
    [50, "Cinquenta séries no museu", "50 séries concluídas. Curadoria de respeito."]]);
  fam("ratings", "⭐", "Avalie filmes e séries com estrelas.", [
    [1, "Primeira estrela lançada", "Primeira avaliação. O júri abriu a sessão."],
    [10, "Crítico em formação", "10 avaliações. O boteco já ouve sua opinião."],
    [25, "Vinte e cinco vereditos", "25 avaliações. O júri está aquecido."],
    [50, "Cinquenta vereditos", "50 avaliações. Nenhum filme escapa do julgamento."],
    [100, "Cem avaliações, nenhuma piedade", "100 vereditos. A nota é sua, a fama também."],
    [250, "Duzentos e cinquenta julgamentos", "250 avaliações. Cannes está de olho."]]);
  fam("comments", "💬", "Comente em filmes, séries e episódios.", [
    [1, "Primeira fala no debate", "Primeiro comentário. A sessão virou debate."],
    [10, "Dez comentários sem spoiler", "10 comentários e nenhum spoiler vazado. Herói."],
    [25, "Vinte e cinco pitacos", "25 comentários. Pitaco com fundamento."],
    [50, "Cinquenta opiniões fortes", "50 comentários. A comunidade já te reconhece."],
    [100, "Cem comentários, voz da comunidade", "100 comentários. Sua voz ecoa na sessão."]]);
  fam("lists", "☰", "Crie listas pessoais no Perfil.", [
    [1, "Primeira lista, primeiro orgulho", "Primeira lista criada. Curadoria começou."],
    [3, "Curador de prateleira", "3 listas. Cada uma com sua personalidade."],
    [5, "Cinco prateleiras", "5 listas. Cada humor tem sua prateleira."],
    [10, "Dez listas, zero bagunça", "10 listas organizadas. Inveja de qualquer arquivo."],
    [25, "Vinte e cinco listas, arquivo vivo", "25 listas. Você virou o arquivo do cinema."]]);
  fam("followers", "👥", "Ganhe seguidores no Binge Theory.", [
    [1, "Primeiro fã", "Alguém seguiu seu gosto. Pressão boa."],
    [5, "Cinco fãs na primeira fila", "5 seguidores. A primeira fila é sua."],
    [10, "Plateia de dez", "10 seguidores. A sala está enchendo."],
    [50, "Cinquenta seguidores na sessão", "50 seguidores. Sessão lotada, pode começar."],
    [100, "Cem seguidores, sala cheia", "100 seguidores. Precisa de sala maior."],
    [500, "Quinhentos seguidores, estreia lotada", "500 seguidores. Fila na porta do cinema."]]);
  fam("following", "🧭", "Siga outros cinéfilos.", [
    [1, "Primeiro colega de sessão", "Você seguiu alguém. Cinema é melhor acompanhado."],
    [5, "Cinco colegas de sessão", "5 pessoas seguidas. A roda de debate formou."],
    [10, "Dez cinéfilos no radar", "10 pessoas seguidas. O feed nunca mais dorme."],
    [50, "Cinquenta cinéfilos no radar", "50 pessoas seguidas. Você conhece a cidade inteira do cinema."]]);
  fam("genres", "🎭", "Assista títulos de gêneros diferentes.", [
    [3, "Três gêneros, três humores", "3 gêneros explorados. Versatilidade detectada."],
    [6, "Seis gêneros explorados", "6 gêneros. Do terror ao romance sem piscar."],
    [8, "Oito gêneros, zero preconceito", "8 gêneros. Do musical ao terror, sem piscar."],
    [10, "Dez gêneros, um camaleão", "10 gêneros. Você assiste de tudo, e bem."]]);
  fam("decades", "🕰️", "Assista títulos de décadas diferentes.", [
    [2, "Viajante de duas décadas", "Duas décadas de cinema no passaporte."],
    [4, "Quatro décadas de cinema", "Quatro décadas. A máquina do tempo funciona."],
    [5, "Cinco décadas no passaporte", "Cinco décadas de cinema visitadas."],
    [6, "Seis décadas, máquina do tempo", "Seis décadas assistidas. Doutor do cinema."],
    [8, "Oito décadas, viajante supremo", "Oito décadas assistidas. O tempo é seu cinema."]]);
  fam("countries", "🌍", "Assista títulos de países diferentes.", [
    [3, "Três países, três sotaques", "3 países na tela. Legenda é sua amiga."],
    [5, "Cinco países, cinco línguas", "5 países na tela. A legenda virou amiga."],
    [6, "Seis países na tela", "6 países explorados sem sair do sofá."],
    [10, "Dez países, passaporte carimbado", "10 países. O sofá virou aeroporto."],
    [20, "Vinte países, cidadão do cinema", "20 países explorados. Cidadania cinematográfica."]]);
  fam("level", "👑", "Suba de nível assistindo filmes e episódios.", [
    [10, "Nível 10: saiu da figuração", "Nível 10 alcançado. Agora você tem fala."],
    [25, "Nível 25: maratona é profissão", "Nível 25. Currículo atualizado."],
    [50, "Nível 50: metade da lenda", "Nível 50. A outra metade que se prepare."],
    [100, "Nível 100: divindade confirmada", "Nível 100. O cinema se curva."]]);
  fam("favorites", "★", "Favorite títulos para fixar no perfil.", [
    [1, "Primeiro favorito fixado", "Primeiro ★ no perfil. Escolha de respeito."],
    [5, "Cinco favoritos no altar", "5 favoritos fixados. Altar em construção."],
    [10, "Dez favoritos no altar", "10 favoritos fixados. Altar montado."],
    [25, "Vinte e cinco favoritos, galeria pessoal", "25 favoritos. Seu perfil virou galeria."]]);
  fam("liked", "♥", "Curta filmes e séries que você amou.", [
    [1, "Primeiro coração", "Primeira curtida. O coração falou."],
    [10, "Dez corações distribuídos", "10 curtidas. Coração generoso."],
    [50, "Cinquenta corações, coração mole", "50 curtidas. Você ama cinema e não esconde."]]);
  fam("want", "🔖", "Guarde títulos no Quero ver para depois.", [
    [10, "Dez na fila do cinema", "10 títulos esperando. A fila está bonita."],
    [50, "Cinquenta na fila, sem pressa", "50 no Quero ver. Pressa é para os fracos."],
    [100, "Cem na fila, lenda da espera", "100 títulos guardados. Um dia você zera. Um dia."]]);
  const secret = (key, goal, icon, name, desc, how) =>
    A.push({ id: "secret-" + key, icon, name, desc, how,
      value: Math.min(st[key] || 0, goal), goal, secret: true });
  secret("fiveStars", 10, "💛", "Mão generosa",
    "Dez avaliações máximas. Você distribui estrela como quem distribui pipoca.",
    "Avalie 10 títulos com a nota máxima.");
  secret("oneStars", 5, "🍓", "Framboesa pessoal",
    "Cinco notas mínimas. Alguns filmes merecem, e você não perdoa.",
    "Avalie 5 títulos com a nota mínima.");
  secret("oldFilms", 1, "🎞️", "Tesouro em preto e branco",
    "Um filme de antes de 1970 assistido. Respeito aos clássicos.",
    "Assista um filme lançado antes de 1970.");
  secret("animation", 25, "🎨", "Coração de desenho",
    "25 animações assistidas. Adulto por fora, desenho por dentro.",
    "Assista 25 títulos de animação.");
  secret("profileComplete", 1, "🪞", "Cartaz de si mesmo",
    "Foto, bio e Instagram no perfil. Você virou o pôster.",
    "Complete o perfil com foto, bio e Instagram.");
  secret("listItems", 50, "🗂️", "Bibliotecário do caos",
    "50 títulos guardados nas suas listas. Caos organizado é arte.",
    "Guarde 50 títulos somando todas as suas listas.");
  secret("combo", 20, "🧭", "Passaporte completo",
    "Gêneros, décadas e países somando 20. Explorador completo.",
    "Some 20 entre gêneros, décadas e países explorados.");
  secret("librarySize", 100, "🏛️", "Colecionador com orgulho",
    "100 títulos na biblioteca. Coleção que impõe respeito.",
    "Tenha 100 títulos na sua biblioteca.");
  return A.map((a) => ({ ...a, unlocked: a.value >= a.goal }));
}
// Estado de uma série na biblioteca, para separar "Minhas séries":
// assistindo (episódio lançado pendente), atualizadas (em dia, terá
// nova temporada), concluidas (encerrada e tudo assistido — inclusive
// cancelada que ele zerou), comecar (nenhum episódio assistido) e
// canceladas (cancelada e não zerada).
function classifySeriesState(info, watchedEps, wholeWatched) {
  const status = info?.status || "";
  const released = info?.releasedCount || 0;
  const done = wholeWatched ? Math.max(watchedEps, released) : watchedEps;
  const allDone = released > 0 && done >= released;
  if (status === "Canceled") return allDone || wholeWatched ? "concluidas" : "canceladas";
  if (done === 0) return "comecar";
  if (status === "Ended") return allDone || wholeWatched ? "concluidas" : "assistindo";
  if (released > 0 && done < released) return "assistindo";
  if (released > 0 && done >= released) return "atualizadas";
  return "assistindo";
}
function timeAgo(iso) {
  const t = new Date(iso).getTime();
  if (!Number.isFinite(t)) return "";
  const min = Math.max(0, Math.floor((Date.now() - t) / 60000));
  if (min < 1) return "agora";
  if (min < 60) return `há ${min} min`;
  const h = Math.floor(min / 60);
  if (h < 24) return `há ${h}h`;
  const d = Math.floor(h / 24);
  if (d === 1) return "ontem";
  if (d < 7) return `há ${d} dias`;
  if (d < 30) return `há ${Math.floor(d / 7)} sem`;
  return new Date(iso).toLocaleDateString("pt-BR");
}
let CURRENT_THEME = THEMES.ambar;
const C = THEMES.ambar;
// Liquid Glass: superfície translúcida com blur real (expo-blur) e borda
// luminosa. Sem o módulo (ex.: Expo Go antigo), cai para vidro fosco sólido.
function Glass({ style, children, intensity = 55, pointerEvents }) {
  const T = CURRENT_THEME;
  const glassStyle = [{ overflow: "hidden",
    backgroundColor: T.glass,
    borderColor: T.glassBorder, borderWidth: 1 }, style];
  if (BlurView) {
    return (<BlurView intensity={intensity} tint={T.dark ? "dark" : "light"}
      style={glassStyle} pointerEvents={pointerEvents}>
      {children}</BlurView>);
  }
  return (<View style={[glassStyle, { backgroundColor: T.glassSolid }]}
    pointerEvents={pointerEvents}>
    {children}</View>);
}
// Fundo próprio de cada tema: além das cores, cada tema tem um fundo
// (brilho, grade, grão, cortina...) e um layout (raio/densidade/dock).
function ThemeBackground() {
  const T = CURRENT_THEME;
  const dots = [];
  if (T.bg === "grain") {
    for (let i = 0; i < 90; i++) {
      const x = (i * 37.7) % 100, y = (i * 53.3) % 100;
      dots.push(<View key={i} style={{ position: "absolute", left: x + "%", top: y + "%",
        width: i % 5 === 0 ? 2.4 : 1.4, height: i % 5 === 0 ? 2.4 : 1.4,
        borderRadius: 2, backgroundColor: T.pattern }} />);
    }
  }
  const stripes = [];
  if (T.bg === "curtain") {
    for (let i = 0; i < 9; i++) {
      stripes.push(<View key={i} style={{ position: "absolute", top: 0, bottom: 0,
        left: (i * 12.5) + "%", width: "6.5%", backgroundColor: T.pattern }} />);
    }
  }
  const grid = [];
  if (T.bg === "neon" || T.bg === "studio") {
    for (let i = 1; i < 8; i++) {
      grid.push(<View key={"v"+i} style={{ position: "absolute", top: 0, bottom: 0,
        left: (i * 12.5) + "%", width: 1, backgroundColor: T.pattern }} />);
      grid.push(<View key={"h"+i} style={{ position: "absolute", left: 0, right: 0,
        top: (i * 12.5) + "%", height: 1, backgroundColor: T.pattern }} />);
    }
  }
  return (
    <View pointerEvents="none" style={{ position: "absolute", top: 0, left: 0,
      right: 0, bottom: 0, backgroundColor: T.coal, overflow: "hidden" }}>
      <View style={{ position: "absolute", top: -150, right: -100, width: 340, height: 340,
        borderRadius: 170, backgroundColor: T.bgGlow }} />
      <View style={{ position: "absolute", bottom: -170, left: -120, width: 360, height: 360,
        borderRadius: 180, backgroundColor: T.bgGlow2 }} />
      {T.bg === "cinema" ? (<>
        <View style={{ position: "absolute", top: 90, left: -60, width: 420, height: 46,
          backgroundColor: T.pattern, transform: [{ rotate: "-14deg" }] }} />
        <View style={{ position: "absolute", top: 170, left: -80, width: 420, height: 16,
          backgroundColor: T.pattern, transform: [{ rotate: "-14deg" }] }} />
      </>) : null}
      {T.bg === "polar" ? (<>
        <View style={{ position: "absolute", top: 120, left: -70, width: 240, height: 240,
          borderRadius: 120, borderWidth: 1.5, borderColor: T.pattern }} />
        <View style={{ position: "absolute", top: 330, right: -90, width: 280, height: 280,
          borderRadius: 140, borderWidth: 1.5, borderColor: T.pattern }} />
      </>) : null}
      {stripes}{grid}{dots}
      {(T.bg === "curtain" || T.bg === "cinema" || T.bg === "grain") ? (<>
        <View style={{ position: "absolute", top: 0, bottom: 0, left: 0, width: 46,
          backgroundColor: "rgba(0,0,0,0.35)" }} />
        <View style={{ position: "absolute", top: 0, bottom: 0, right: 0, width: 46,
          backgroundColor: "rgba(0,0,0,0.35)" }} />
        <View style={{ position: "absolute", left: 0, right: 0, bottom: 0, height: 120,
          backgroundColor: "rgba(0,0,0,0.30)" }} />
      </>) : null}
    </View>
  );
}
const TMDB_PROXY = "https://dogowonjwimyvlhriqts.supabase.co/functions/v1/tmdb";
const TABS = ["Hoje", "Buscar", "Premiações", "Social", "Perfil"];
const PROVIDERS = [
  { name: "Netflix", id: 8, url: "https://www.netflix.com/search?q=" },
  { name: "Prime Video", id: 119, url: "https://www.primevideo.com/search/ref=atv_nb_sr?phrase=" },
  { name: "Disney+", id: 337, url: "https://www.disneyplus.com/search?q=" },
  { name: "Max", id: 1899, url: "https://play.max.com/search?q=" },
  { name: "Apple TV+", id: 350, url: "https://tv.apple.com/search?term=" },
];
// Busca do título dentro de cada streaming (o TMDB/JustWatch não entrega
// deep link direto do título; tocar no logo abre a busca já preenchida).
const PROVIDER_SEARCH = {
  8: "https://www.netflix.com/search?q=", 119: "https://www.primevideo.com/search/ref=atv_nb_sr?phrase=",
  9: "https://www.primevideo.com/search/ref=atv_nb_sr?phrase=",
  337: "https://www.disneyplus.com/search?q=", 1899: "https://play.max.com/search?q=",
  384: "https://play.max.com/search?q=", 350: "https://tv.apple.com/search?term=",
  2: "https://tv.apple.com/search?term=", 15: "https://www.hulu.com/search?q=",
  531: "https://www.paramountplus.com/search/?q=", 386: "https://www.peacocktv.com/search?q=",
  283: "https://www.crunchyroll.com/search?q=", 307: "https://globoplay.globo.com/busca/?q=",
  11: "https://mubi.com/search?query=", 192: "https://www.youtube.com/results?search_query=",
  3: "https://play.google.com/store/search?q=", 68: "https://www.microsoft.com/pt-pt/search?q=",
  35: "https://www.rakuten.tv/pt/search?q=", 188: "https://www.youtube.com/results?search_query=",
};
// Listas prontas do Buscar (caixas lado a lado). Montadas via discover do
// TMDB: keywords verificadas no catálogo (MCU 180547, super-herói 9715,
// thriller psicológico 12565, linha do tempo não linear 157171, loop
// temporal 10854, identidade dupla 851, realidade simulada 3972) e gêneros.
const CURATED_LISTS = [
  { id: "mcu", title: "MCU", emoji: "🦸", color: "#6e1414",
    subtitle: "O Universo Cinematográfico Marvel, filmes e séries",
    paths: ["/discover/movie?with_keywords=180547&sort_by=popularity.desc&vote_count.gte=80",
            "/discover/tv?with_keywords=180547&sort_by=popularity.desc&vote_count.gte=40"] },
  { id: "blockbusters", title: "Blockbusters", emoji: "💥", color: "#7a4a12",
    subtitle: "Os gigantes de bilheteria que todo mundo viu",
    paths: ["/discover/movie?sort_by=popularity.desc&vote_count.gte=3000&vote_average.gte=7",
            "/discover/tv?sort_by=popularity.desc&vote_count.gte=1200&vote_average.gte=7.5"] },
  { id: "mindfuckers", title: "Mindfuckers", emoji: "🤯", color: "#3d2a6e",
    subtitle: "Para explodir a cabeça e rever o final",
    paths: ["/discover/movie?with_keywords=12565|157171|10854|851|3972&sort_by=popularity.desc&vote_count.gte=600&vote_average.gte=7",
            "/discover/tv?with_keywords=10854|12565|9887&sort_by=popularity.desc&vote_count.gte=150&vote_average.gte=7.5"] },
  { id: "animacoes", title: "Animações", emoji: "🎨", color: "#14586e",
    subtitle: "Animação para todas as idades, do clássico ao novo",
    paths: ["/discover/movie?with_genres=16&sort_by=popularity.desc&vote_count.gte=500&vote_average.gte=7",
            "/discover/tv?with_genres=16&sort_by=popularity.desc&vote_count.gte=200&vote_average.gte=7.5"] },
  { id: "scifi", title: "Ficção científica / Fantasia", emoji: "🚀", color: "#123a6e",
    subtitle: "Outros mundos, futuros e magias",
    paths: ["/discover/movie?with_genres=878|14&sort_by=popularity.desc&vote_count.gte=800&vote_average.gte=7",
            "/discover/tv?with_genres=10765&sort_by=popularity.desc&vote_count.gte=300&vote_average.gte=7.5"] },
  { id: "crime", title: "Crime", emoji: "🕵️", color: "#2c2c34",
    subtitle: "Máfia, detetives e o lado errado da lei",
    paths: ["/discover/movie?with_genres=80&sort_by=popularity.desc&vote_count.gte=800&vote_average.gte=7",
            "/discover/tv?with_genres=80&sort_by=popularity.desc&vote_count.gte=300&vote_average.gte=7.5"] },
  { id: "docs", title: "Documentários", emoji: "🎥", color: "#14532d",
    subtitle: "Histórias reais que prendem como ficção",
    paths: ["/discover/movie?with_genres=99&sort_by=popularity.desc&vote_count.gte=150&vote_average.gte=7",
            "/discover/tv?with_genres=99&sort_by=popularity.desc&vote_count.gte=60&vote_average.gte=7.5"] },
  { id: "herois", title: "Super-heróis", emoji: "⚡", color: "#8a5a00",
    subtitle: "Marvel, DC e todos os capas e máscaras",
    paths: ["/discover/movie?with_keywords=9715&sort_by=popularity.desc&vote_count.gte=400&vote_average.gte=6.5",
            "/discover/tv?with_keywords=9715&sort_by=popularity.desc&vote_count.gte=150&vote_average.gte=7"] },
  { id: "terror", title: "Terror", emoji: "👻", color: "#1c1c22",
    subtitle: "Para assistir de luz apagada (ou não)",
    paths: ["/discover/movie?with_genres=27&sort_by=popularity.desc&vote_count.gte=600&vote_average.gte=6.5",
            "/discover/tv?with_genres=9648&sort_by=popularity.desc&vote_count.gte=250&vote_average.gte=7.5"] },
  { id: "maratonar", title: "Séries para maratonar", emoji: "🍿", color: "#6e1450",
    subtitle: "As séries mais bem avaliadas para devorar",
    paths: ["/discover/tv?sort_by=popularity.desc&vote_count.gte=800&vote_average.gte=8"] },
  { id: "classicos", title: "Clássicos", emoji: "🏛️", color: "#4a3a1a",
    subtitle: "Obras-primas de antes de 2000",
    paths: ["/discover/movie?sort_by=vote_average.desc&vote_count.gte=2500&primary_release_date.lte=1999-12-31"] },
  { id: "comedia", title: "Comédia", emoji: "😂", color: "#7a6e12",
    subtitle: "Para rir sem pensar em nada",
    paths: ["/discover/movie?with_genres=35&sort_by=popularity.desc&vote_count.gte=800&vote_average.gte=6.8",
            "/discover/tv?with_genres=35&sort_by=popularity.desc&vote_count.gte=300&vote_average.gte=7.5"] },
];
const GENRE_NAMES = { 28:"Ação", 12:"Aventura", 16:"Animação", 35:"Comédia",
  80:"Crime", 99:"Documentário", 18:"Drama", 10751:"Família", 14:"Fantasia",
  36:"História", 27:"Terror", 10402:"Música", 9648:"Mistério", 10749:"Romance",
  878:"Ficção científica", 53:"Thriller", 10752:"Guerra", 37:"Faroeste",
  10759:"Ação & Aventura", 10762:"Kids", 10763:"Notícias", 10764:"Reality",
  10765:"Ficção & Fantasia", 10766:"Novela", 10767:"Talk show",
  10768:"Guerra & Política" };
const COUNTRY_NAMES = { US:"EUA", GB:"Reino Unido", PT:"Portugal", BR:"Brasil",
  ES:"Espanha", FR:"França", DE:"Alemanha", IT:"Itália", JP:"Japão",
  KR:"Coreia do Sul", CA:"Canadá", AU:"Austrália", MX:"México", IN:"Índia",
  en:"Inglês", pt:"Português", es:"Espanhol", fr:"Francês", de:"Alemão",
  ja:"Japonês", ko:"Coreano", it:"Italiano" };
const AWARDS = [
  {
    "name": "Globo de Ouro 2027 · 10/01",
    "categories": [
      {
        "name": "Melhor Filme – Drama",
        "items": [
          "All of a Sudden",
          "Club Kid",
          "Fjord",
          "La Bola Negra",
          "A Odisseia",
          "Possible Love"
        ]
      },
      {
        "name": "Melhor Filme – Musical ou Comédia",
        "items": [
          "The Debut",
          "I Play Rocky",
          "The Invite",
          "Obsession",
          "Project Hail Mary",
          "Wild Horse Nine"
        ]
      },
      {
        "name": "Melhor Filme de Animação",
        "items": [
          "Coyote vs. Acme",
          "Iron Boy",
          "Ray Gunn",
          "Tangles",
          "Toy Story 5",
          "Wildwood"
        ]
      },
      {
        "name": "Realização Cinematográfica e de Bilheteria",
        "items": [
          "Backrooms",
          "Godzilla Minus Zero",
          "Michael",
          "Obsession",
          "A Odisseia",
          "Spider-Man: Brand New Day",
          "Toy Story 5",
          "You Can See Everything"
        ]
      },
      {
        "name": "Melhor Filme em Língua Não Inglesa",
        "items": [
          "All of a Sudden",
          "Fatherland",
          "Fjord",
          "La Bola Negra",
          "Minotaur",
          "Possible Love"
        ]
      },
      {
        "name": "Melhor Atriz em Filme – Drama",
        "items": [
          "Emily Blunt — Disclosure Day",
          "Jeon Do-yeon — Possible Love",
          "Virginie Efira — All of a Sudden",
          "Sandra Hüller — Rose",
          "Renate Reinsve — Fjord",
          "Léa Seydoux — Gentle Monster"
        ]
      },
      {
        "name": "Melhor Ator em Filme – Drama",
        "items": [
          "Matt Damon — A Odisseia",
          "Pedro Pascal — Behemoth!",
          "Robert Pattinson — Primetime",
          "Andrew Scott — Elsinore",
          "Sebastian Stan — Fjord",
          "John Turturro — The Only Living Pickpocket in New York"
        ]
      },
      {
        "name": "Melhor Atriz em Filme – Musical ou Comédia",
        "items": [
          "Olivia Colman — Wicker",
          "Hannah Einbinder — Teenage Sex and Death at Camp Miasma",
          "Julianne Moore — The Debut",
          "Inde Navarrette — Obsession",
          "Olivia Wilde — The Invite",
          "Zendaya — The Drama"
        ]
      },
      {
        "name": "Melhor Ator em Filme – Musical ou Comédia",
        "items": [
          "Yura Borisov — Artificial",
          "Tom Cruise — Digger",
          "Ryan Gosling — Project Hail Mary",
          "Anthony Ippolito — I Play Rocky",
          "John Malkovich — Wild Horse Nine",
          "Seth Rogen — The Invite"
        ]
      },
      {
        "name": "Melhor Atriz Coadjuvante em Filme",
        "items": [
          "Penélope Cruz — The Invite",
          "Anne Hathaway — A Odisseia",
          "Sandra Hüller — Fatherland",
          "Samantha Morton — A Odisseia",
          "Kate O’Flynn — Tender Loving Care",
          "Tao Okamoto — All of a Sudden"
        ]
      },
      {
        "name": "Melhor Ator Coadjuvante em Filme",
        "items": [
          "Andrew Garfield — Artificial",
          "Paul Giamatti — The Debut",
          "Guitarricadelafuente — La Bola Negra",
          "John Leguizamo — A Odisseia",
          "Edward Norton — The Invite",
          "Sam Rockwell — Wild Horse Nine"
        ]
      },
      {
        "name": "Melhor Direção – Filme",
        "items": [
          "Javier Calvo, Javier Ambrossi — La Bola Negra",
          "Jesse Eisenberg — The Debut",
          "Alejandro G. Iñárritu — Digger",
          "Martin McDonagh — Wild Horse Nine",
          "Christopher Nolan — A Odisseia",
          "Olivia Wilde — The Invite"
        ]
      },
      {
        "name": "Melhor Roteiro – Filme",
        "items": [
          "Javier Calvo, Javier Ambrossi, Alberto Conejero — La Bola Negra",
          "Lee Chang-dong, Oh Jung-mi — Possible Love",
          "Jesse Eisenberg — The Debut",
          "Ryusuke Hamaguchi — All of a Sudden",
          "Will McCormack, Rashida Jones — The Invite",
          "Martin McDonagh — Wild Horse Nine"
        ]
      },
      {
        "name": "Melhor Trilha Sonora Original – Filme",
        "items": [
          "Damon Albarn — Artificial",
          "The Behemoth! Collective — Behemoth!",
          "Ludwig Göransson — A Odisseia",
          "Daniel Pemberton — Project Hail Mary",
          "Raül Refree — La Bola Negra",
          "Hans Zimmer — Dune: Part Three"
        ]
      },
      {
        "name": "Melhor Canção Original – Filme",
        "items": [
          "\"I Knew It, I Knew You\" — Toy Story 5",
          "\"La Nieve\" — La Bola Negra",
          "\"The Better Part of Bravery\" — Wildwood",
          "\"This City May Have Chewed Me Up (But It Hasn’t Spit Me Out)\" — The Debut",
          "\"When I’m Home\" — A Odisseia",
          "\"Your God Is Sleeping\" — Behemoth!"
        ]
      },
      {
        "name": "Melhor Série de TV – Drama",
        "items": [
          "Carrie",
          "The Diplomat",
          "Furious",
          "A Knight of the Seven Kingdoms",
          "The Pitt",
          "Slow Horses"
        ]
      },
      {
        "name": "Melhor Série de TV – Musical ou Comédia",
        "items": [
          "The Bear",
          "Hacks",
          "Margo’s Got Money Troubles",
          "Only Murders in the Building",
          "Spider-Noir",
          "Widow’s Bay"
        ]
      },
      {
        "name": "Melhor Série Limitada, Antologia ou Filme para TV",
        "items": [
          "Bait",
          "Beef",
          "DTF St. Louis",
          "East of Eden",
          "Half Man",
          "Love Story: John F. Kennedy Jr. & Carolyn Bessette"
        ]
      },
      {
        "name": "Melhor Atriz em Série de TV – Drama",
        "items": [
          "Carrie Coon — The Gilded Age",
          "Chase Infiniti — The Testaments",
          "Michelle Pfeiffer — The Madison",
          "Emmy Rossum — Furious",
          "Keri Russell — The Diplomat",
          "Zendaya — Euphoria"
        ]
      },
      {
        "name": "Melhor Ator em Série de TV – Drama",
        "items": [
          "Sterling K. Brown — Paradise",
          "Colin Farrell — Sugar",
          "Tom Hardy — MobLand",
          "Gary Oldman — Slow Horses",
          "Rufus Sewell — The Diplomat",
          "Noah Wyle — The Pitt"
        ]
      },
      {
        "name": "Melhor Atriz em Série de TV – Musical ou Comédia",
        "items": [
          "Ayo Edebiri — The Bear",
          "Elle Fanning — Margo’s Got Money Troubles",
          "Tina Fey — The Four Seasons",
          "Lisa Kudrow — The Comeback",
          "Jean Smart — Hacks",
          "Hannah Waddingham — Ted Lasso"
        ]
      },
      {
        "name": "Melhor Ator em Série de TV – Musical ou Comédia",
        "items": [
          "Jeremy Allen White — The Bear",
          "Nicolas Cage — Spider-Noir",
          "Steve Carell — Rooster",
          "Ethan Hawke — The Lowdown",
          "Matthew Rhys — Widow’s Bay",
          "Jason Sudeikis — Ted Lasso"
        ]
      },
      {
        "name": "Melhor Atriz em Série Limitada, Antologia ou Filme para TV",
        "items": [
          "Amy Adams — Cape Fear",
          "Julia Garner — The Altruists",
          "Carey Mulligan — Beef",
          "Sarah Pidgeon — Love Story: John F. Kennedy Jr. & Carolyn Bessette",
          "Florence Pugh — East of Eden",
          "Anya Taylor-Joy — Lucky"
        ]
      },
      {
        "name": "Melhor Ator em Série Limitada, Antologia ou Filme para TV",
        "items": [
          "Christopher Abbott — East of Eden",
          "Riz Ahmed — Bait",
          "Javier Bardem — Cape Fear",
          "Jason Bateman — DTF St. Louis",
          "Jamie Bell — Half Man",
          "Oscar Isaac — Beef"
        ]
      },
      {
        "name": "Melhor Atriz Coadjuvante em TV",
        "items": [
          "Linda Cardellini — DTF St. Louis",
          "Hannah Einbinder — Hacks",
          "Allison Janney — The Diplomat",
          "Kate O’Flynn — Widow’s Bay",
          "Michelle Pfeiffer — Margo’s Got Money Troubles",
          "Cailee Spaeny — Beef"
        ]
      },
      {
        "name": "Melhor Ator Coadjuvante em TV",
        "items": [
          "Harrison Ford — Shrinking",
          "David Harbour — DTF St. Louis",
          "Hoon Lee — East of Eden",
          "Jack Lowden — Slow Horses",
          "Charles Melton — Beef",
          "Ben Whishaw — Black Doves"
        ]
      },
      {
        "name": "Melhor Podcast",
        "items": [
          "Conan O’Brien Needs a Friend",
          "Good Hang with Amy Poehler",
          "Las Culturistas with Matt Rogers and Bowen Yang",
          "The Mel Robbins Podcast",
          "SmartLess",
          "This American Life"
        ]
      },
      {
        "name": "Melhor Performance de Stand-Up na TV",
        "items": [
          "Jamie Foxx: Take Care of Yourself",
          "Nikki Glaser: Good Girl",
          "Marcello Hernández: American Boy",
          "Trevor Noah: Joy in the Trenches",
          "Wanda Sykes: Legacy",
          "Ramy Youssef: In Love"
        ]
      }
    ]
  },
  {
    "name": "Critics Choice 2027 · 03/01",
    "categories": [
      {
        "name": "Melhor Filme",
        "items": [
          "Duna: Parte Três",
          "Elsinore",
          "I Play Rocky",
          "The Invite",
          "La Bola Negra",
          "A Odisseia",
          "Possible Love",
          "Project Hail Mary",
          "Wild Horse Nine",
          "You Can See Everything"
        ]
      },
      {
        "name": "Melhor Ator",
        "items": [
          "Matt Damon — A Odisseia",
          "Ryan Gosling — Project Hail Mary",
          "Anthony Ippolito — I Play Rocky",
          "John Malkovich — Wild Horse Nine",
          "Andrew Scott — Elsinore",
          "John Turturro — The Only Living Pickpocket in New York"
        ]
      },
      {
        "name": "Melhor Atriz",
        "items": [
          "Emily Blunt — Disclosure Day",
          "Sandra Hüller — Rose",
          "Jeon Do-yeon — Possible Love",
          "Julianne Moore — The Debut",
          "Inde Navarrette — Obsession",
          "Olivia Wilde — The Invite"
        ]
      },
      {
        "name": "Melhor Ator Coadjuvante",
        "items": [
          "Andrew Garfield — Artificial",
          "Paul Giamatti — The Debut",
          "Guitarricadelafuente — La Bola Negra",
          "John Leguizamo — A Odisseia",
          "Robert Pattinson — A Odisseia",
          "Sam Rockwell — Wild Horse Nine"
        ]
      },
      {
        "name": "Melhor Atriz Coadjuvante",
        "items": [
          "Penélope Cruz — The Invite",
          "Anne Hathaway — A Odisseia",
          "Samantha Morton — A Odisseia",
          "Tao Okamoto — All of a Sudden",
          "Sophie Okonedo — Mouse",
          "Amanda Seyfried — You Can See Everything"
        ]
      },
      {
        "name": "Melhor Ator/Atriz Jovem",
        "items": [
          "Reggie Absolom — Club Kid",
          "Vanessa Ceban — Fjord",
          "Katherine Mallen Kupferer — Mouse",
          "Mason Reeves — Josephine",
          "Alexa Swinton — Behemoth!",
          "Juliano Valdi — Michael"
        ]
      },
      {
        "name": "Melhor Direção",
        "items": [
          "Javier Calvo, Javier Ambrossi — La Bola Negra",
          "Nathan Fielder, Lance Oppenheim — You Can See Everything",
          "Martin McDonagh — Wild Horse Nine",
          "Christopher Nolan — A Odisseia",
          "Denis Villeneuve — Duna: Parte Três",
          "Olivia Wilde — The Invite"
        ]
      },
      {
        "name": "Melhor Roteiro Original",
        "items": [
          "Curry Barker — Obsession",
          "Jesse Eisenberg — The Debut",
          "Jordan Firstman — Club Kid",
          "Peter Gamble — I Play Rocky",
          "Martin McDonagh — Wild Horse Nine",
          "Simon Rich — Artificial"
        ]
      },
      {
        "name": "Melhor Roteiro Adaptado",
        "items": [
          "Javier Calvo, Javier Ambrossi, Alberto Conejero — La Bola Negra",
          "Drew Goddard — Project Hail Mary",
          "Ryusuke Hamaguchi, Léa Le Dimna — All of a Sudden",
          "Will McCormack, Rashida Jones — The Invite",
          "Christopher Nolan — A Odisseia",
          "Denis Villeneuve, Brian K. Vaughan — Duna: Parte Três"
        ]
      },
      {
        "name": "Melhor Elenco e Direção de Elenco",
        "items": [
          "Bernard Telsey, Adam Caldwell — Being Heumann",
          "Carmen Cuba — Club Kid",
          "Rick Montgomery — I Play Rocky",
          "Eva Leira, Yolanda Serrano — La Bola Negra",
          "John Papsidera — A Odisseia",
          "Sarah Halley Finn — Wild Horse Nine"
        ]
      },
      {
        "name": "Melhor Fotografia",
        "items": [
          "Emmanuel Lubezki — Digger",
          "Linus Sandgren — Duna: Parte Três",
          "Gris Jordana — La Bola Negra",
          "Hoyte van Hoytema — A Odisseia",
          "Greig Fraser — Project Hail Mary",
          "Caleb Deschanel — Wildwood"
        ]
      },
      {
        "name": "Melhor Design de Produção",
        "items": [
          "Danny Vermette, Trevor Johnston — Backrooms",
          "Dennis Gassner, Richard L. Johnson, Anna Pinnock — Digger",
          "Patrice Vermette, Shane Vieau — Duna: Parte Três",
          "Ruth De Jong, Larry Dias — A Odisseia",
          "Charles Wood, John Bush — Project Hail Mary",
          "Nelson Lowry, Nick Mariana, Nikki Woolsey — Wildwood"
        ]
      },
      {
        "name": "Melhor Montagem",
        "items": [
          "Joe Walker — Duna: Parte Três",
          "Alberto Gutiérrez — La Bola Negra",
          "Curry Barker — Obsession",
          "Jennifer Lame — A Odisseia",
          "Joel Negron — Project Hail Mary",
          "Adam Locke-Norton — You Can See Everything"
        ]
      },
      {
        "name": "Melhor Figurino",
        "items": [
          "Jacqueline West — Duna: Parte Três",
          "Shirley Kurata — I Love Boosters",
          "Ana López Cobos — La Bola Negra",
          "Ellen Mirojnick — A Odisseia",
          "András Dániel Tóth, Attila Godena-Juhász — Wicker",
          "Jacqueline Durran — Wuthering Heights"
        ]
      },
      {
        "name": "Melhor Maquiagem e Penteados",
        "items": [
          "Flora Moody, John Nolan — 28 Years Later: The Bone Temple",
          "Kazu Hiro, Alessandro Bertolazzi — Digger",
          "Heike Merker, Love Larson, Eva von Bahr — Duna: Parte Três",
          "Bill Corso, Carla Joi Farmer, Christien Tinsley — Michael",
          "Luisa Abel, Gloria Casny, Conor O’Sullivan, Rox Hodenfield — A Odisseia",
          "Joe Dunckley, Sarah Rubano — Wicker"
        ]
      },
      {
        "name": "Melhores Efeitos Visuais",
        "items": [
          "Visual Effects Team — Coyote vs. Acme",
          "Paul Lambert, Mag Sarnowska, Eric Barba, Gerd Nefzer — Duna: Parte Três",
          "Takayuki Ueki, Eisin Okubo, Takashi Yamazaki, Tatsuji Nojima — Godzilla Minus Zero",
          "Andrew Jackson, Andrew Lockley, Giacomo Mineo, Scott R. Fisher — A Odisseia",
          "Paul Lambert, Mag Sarnowska, Neal Scanlan, Chris Corbould — Project Hail Mary",
          "Steve Emerson, Guy Williams, Benoit Dubuc, Oliver Jones — Wildwood"
        ]
      },
      {
        "name": "Melhor Design de Dublês",
        "items": [
          "Lee Morrison, Roger Yuan — Duna: Parte Três",
          "Kensuke Sonomura — The Furious",
          "Dave Macomber — The Further Mis-Adventures of Cliff Booth",
          "Stunt Design Team — Godzilla Minus Zero",
          "George Cottle, Colin Follenweider, Marlow Warrington-Mattei — A Odisseia",
          "Christopher Clark Cowan, Marlow Warrington-Mattei, Leonard Woodcock, Peng Zhang — Spider-Man: Brand New Day"
        ]
      },
      {
        "name": "Melhor Filme de Animação",
        "items": [
          "Coyote vs. Acme",
          "Hoppers",
          "Ray Gunn",
          "Tangles",
          "Toy Story 5",
          "Wildwood"
        ]
      },
      {
        "name": "Melhor Comédia (Filme)",
        "items": [
          "Club Kid",
          "Coyote vs. Acme",
          "The Debut",
          "The Invite",
          "The Sheep Detectives",
          "Wild Horse Nine"
        ]
      },
      {
        "name": "Melhor Filme em Língua Estrangeira",
        "items": [
          "All of a Sudden",
          "Fatherland",
          "Fjord",
          "La Bola Negra",
          "Minotaur",
          "Possible Love"
        ]
      },
      {
        "name": "Melhor Canção",
        "items": [
          "\"Your God Is Sleeping\" — Behemoth!",
          "\"This City May Have Chewed Me Up (But It Hasn’t Spit Me Out)\" — The Debut",
          "\"La Nieve\" — La Bola Negra",
          "\"When I’m Home\" — A Odisseia",
          "\"How to Write a Song Without You\" — Power Ballad",
          "\"I Knew It, I Knew You\" — Toy Story 5"
        ]
      },
      {
        "name": "Melhor Trilha Sonora",
        "items": [
          "Michael Abels, Emily Bear, Lukas Frank, Michael Giacchino, James Newton Howard, Henry Jackman, Nami Melumad, Brandon Roberts, Alan Silvestri — Behemoth!",
          "Naoki Sato — Godzilla Minus Zero",
          "Raül Refree — La Bola Negra",
          "Ludwig Göransson — A Odisseia",
          "Daniel Pemberton — Project Hail Mary",
          "Ari Balouzian — You Can See Everything"
        ]
      },
      {
        "name": "Melhor Som",
        "items": [
          "David Acord, Margit Pfeiffer, Chris Scarabosio, Steven A. Morrow, John Finklea, Dennis Sands — Behemoth!",
          "Gareth John, Richard King, Ron Bartlett, Doug Hemphill, Clint Bennett — Duna: Parte Três",
          "Natsuko Inoue, Hisafumi Takeuchi — Godzilla Minus Zero",
          "Willie Burton, Craig Henighan, Gary A. Rizzo, Kevin O’Connell — A Odisseia",
          "Erik Aadahl, Ethan Van der Ryn, Michael Semanick, Juan Peralta, Stuart Wilson — Project Hail Mary",
          "Johnnie Burn — Tuner"
        ]
      },
      {
        "name": "Melhor Série de Drama",
        "items": [
          "Cupertino",
          "Dark Winds",
          "The Diplomat",
          "Furious",
          "The Gilded Age",
          "Lanterns",
          "Paradise",
          "The Pitt"
        ]
      },
      {
        "name": "Melhor Ator em Série de Drama",
        "items": [
          "Jaalen Best — The Greatest",
          "Sterling K. Brown — Paradise",
          "Mike Colter — Cupertino",
          "Stephen Graham — Nocturne",
          "Rufus Sewell — The Diplomat",
          "Noah Wyle — The Pitt"
        ]
      },
      {
        "name": "Melhor Atriz em Série de Drama",
        "items": [
          "Zazie Beetz — Nocturne",
          "Carrie Coon — The Gilded Age",
          "Chase Infiniti — The Testaments",
          "Michelle Pfeiffer — The Madison",
          "Emmy Rossum — Furious",
          "Keri Russell — The Diplomat"
        ]
      },
      {
        "name": "Melhor Ator Coadjuvante em Série de Drama",
        "items": [
          "Dexter Sol Ansell — A Knight of the Seven Kingdoms",
          "Patrick Ball — The Pitt",
          "Ato Essandoh — The Diplomat",
          "Kiowa Gordon — Dark Winds",
          "Gerran Howell — The Pitt",
          "Bradley Whitford — The Diplomat"
        ]
      },
      {
        "name": "Melhor Atriz Coadjuvante em Série de Drama",
        "items": [
          "Christine Baranski — The Gilded Age",
          "Allison Janney — The Diplomat",
          "Sepideh Moafi — The Pitt",
          "Lola Petticrew — Furious",
          "Ella Stiller — Cupertino",
          "Shailene Woodley — Paradise"
        ]
      },
      {
        "name": "Melhor Série de Comédia",
        "items": [
          "Adults",
          "The Comeback",
          "The Fall and Rise of Reggie Dinkins",
          "Ghosts",
          "Hacks",
          "Margo’s Got Money Troubles",
          "Shrinking",
          "Widow’s Bay"
        ]
      },
      {
        "name": "Melhor Ator em Série de Comédia",
        "items": [
          "Zach Braff — Scrubs",
          "David Alan Grier — St. Denis Medical",
          "Tracy Morgan — The Fall and Rise of Reggie Dinkins",
          "Matthew Rhys — Widow’s Bay",
          "Jason Segel — Shrinking",
          "Jason Sudeikis — Ted Lasso"
        ]
      },
      {
        "name": "Melhor Atriz em Série de Comédia",
        "items": [
          "Quinta Brunson — Abbott Elementary",
          "Elle Fanning — Margo’s Got Money Troubles",
          "Kate Hudson — Running Point",
          "Lisa Kudrow — The Comeback",
          "Carrie Preston — Elsbeth",
          "Jean Smart — Hacks"
        ]
      },
      {
        "name": "Melhor Ator Coadjuvante em Série de Comédia",
        "items": [
          "Harrison Ford — Shrinking",
          "Marcello Hernández — Saturday Night Live",
          "Nick Offerman — Margo’s Got Money Troubles",
          "Daniel Radcliffe — The Fall and Rise of Reggie Dinkins",
          "Timothy Simons — Nobody Wants This",
          "Drew Tarver — Running Point"
        ]
      },
      {
        "name": "Melhor Atriz Coadjuvante em Série de Comédia",
        "items": [
          "Erika Alexander — The Fall and Rise of Reggie Dinkins",
          "Hannah Einbinder — Hacks",
          "Kerri Kenney-Silver — The Four Seasons",
          "Justine Lupe — Nobody Wants This",
          "Kate O’Flynn — Widow’s Bay",
          "Michelle Pfeiffer — Margo’s Got Money Troubles"
        ]
      },
      {
        "name": "Melhor Série Limitada",
        "items": [
          "Bait",
          "Blade Runner 2099",
          "DTF St. Louis",
          "East of Eden",
          "Half Man",
          "Love Story: John F. Kennedy Jr. & Carolyn Bessette",
          "The Murder of JonBenét Ramsey",
          "The Other Bennet Sister"
        ]
      },
      {
        "name": "Melhor Filme para TV",
        "items": [
          "Don’t Say Good Luck",
          "Heartstopper Forever",
          "Mayday",
          "Miss You, Love You",
          "Remarkably Bright Creatures",
          "Voicemails for Isabelle"
        ]
      },
      {
        "name": "Melhor Ator em Série Limitada ou Filme para TV",
        "items": [
          "Christopher Abbott — East of Eden",
          "Riz Ahmed — Bait",
          "Jason Bateman — DTF St. Louis",
          "Richard Gadd — Half Man",
          "Paul Anthony Kelly — Love Story: John F. Kennedy Jr. & Carolyn Bessette",
          "Will Sharpe — Amadeus"
        ]
      },
      {
        "name": "Melhor Atriz em Série Limitada ou Filme para TV",
        "items": [
          "Meghann Fahy — The Good Daughter",
          "Sally Field — Remarkably Bright Creatures",
          "Julia Garner — The Altruists",
          "Camila Morrone — Something Very Bad Is Going to Happen",
          "Sarah Pidgeon — Love Story: John F. Kennedy Jr. & Carolyn Bessette",
          "Florence Pugh — East of Eden"
        ]
      },
      {
        "name": "Melhor Ator Coadjuvante em Série Limitada ou Filme para TV",
        "items": [
          "Mike Faist — East of Eden",
          "Brendan Gleeson — The Good Daughter",
          "David Harbour — DTF St. Louis",
          "Hoon Lee — East of Eden",
          "Charles Melton — Beef",
          "Giovanni Ribisi — American Hostage"
        ]
      },
      {
        "name": "Melhor Atriz Coadjuvante em Série Limitada ou Filme para TV",
        "items": [
          "Rose Byrne — The Good Daughter",
          "Linda Cardellini — DTF St. Louis",
          "Grace Gummer — Love Story: John F. Kennedy Jr. & Carolyn Bessette",
          "Martha Plimpton — East of Eden",
          "Cailee Spaeny — Beef",
          "Constance Zimmer — Love Story: John F. Kennedy Jr. & Carolyn Bessette"
        ]
      },
      {
        "name": "Melhor Série em Língua Estrangeira",
        "items": [
          "The House of the Spirits",
          "Lupin",
          "My Sad Dead",
          "One Hundred Years of Solitude",
          "Teach You a Lesson",
          "Zorro"
        ]
      },
      {
        "name": "Melhor Série de Animação",
        "items": [
          "Batman: Caped Crusader",
          "Invincible",
          "My Adventures with Superman",
          "The Simpsons",
          "South Park",
          "X-Men ’97"
        ]
      },
      {
        "name": "Melhor Série de Variedades",
        "items": [
          "Conan O’Brien Must Go",
          "Hot Ones",
          "Jimmy Kimmel Live!",
          "Last Week Tonight with John Oliver",
          "Late Night with Seth Meyers",
          "Saturday Night Live"
        ]
      },
      {
        "name": "Melhor Especial de Comédia",
        "items": [
          "Janelle James: How Romantic",
          "Lisa Ann Walter: It Was an Accident",
          "Marcello Hernández: American Boy",
          "Nikki Glaser: Good Girl",
          "Trevor Noah: Joy in the Trenches",
          "Wanda Sykes: Legacy"
        ]
      }
    ]
  },
  {
    "name": "Oscar 2026 · edição anterior (indicações 2027 em 21/01)",
    "categories": [
      {
        "name": "Melhor Filme",
        "items": [
          "Bugonia",
          "F1",
          "Frankenstein",
          "Hamnet",
          "Marty Supreme",
          "Uma Batalha Após a Outra 🏆",
          "O Agente Secreto",
          "Valor Sentimental",
          "Pecadores",
          "Sonhos de Trem"
        ]
      },
      {
        "name": "Melhor Direção",
        "items": [
          "Chloé Zhao — Hamnet",
          "Josh Safdie — Marty Supreme",
          "Paul Thomas Anderson — Uma Batalha Após a Outra 🏆",
          "Joachim Trier — Valor Sentimental",
          "Ryan Coogler — Pecadores"
        ]
      },
      {
        "name": "Melhor Ator",
        "items": [
          "Timothée Chalamet — Marty Supreme",
          "Leonardo DiCaprio — Uma Batalha Após a Outra",
          "Ethan Hawke — Blue Moon",
          "Michael B. Jordan — Pecadores 🏆",
          "Wagner Moura — O Agente Secreto"
        ]
      },
      {
        "name": "Melhor Atriz",
        "items": [
          "Jessie Buckley — Hamnet 🏆",
          "Rose Byrne — If I Had Legs I'd Kick You",
          "Kate Hudson — Song Sung Blue",
          "Renate Reinsve — Valor Sentimental",
          "Emma Stone — Bugonia"
        ]
      },
      {
        "name": "Melhor Ator Coadjuvante",
        "items": [
          "Benicio Del Toro — Uma Batalha Após a Outra",
          "Jacob Elordi — Frankenstein",
          "Delroy Lindo — Pecadores",
          "Sean Penn — Uma Batalha Após a Outra 🏆",
          "Stellan Skarsgård — Valor Sentimental"
        ]
      },
      {
        "name": "Melhor Atriz Coadjuvante",
        "items": [
          "Elle Fanning — Valor Sentimental",
          "Inga Ibsdotter Lilleaas — Valor Sentimental",
          "Amy Madigan — Weapons 🏆",
          "Wunmi Mosaku — Pecadores",
          "Teyana Taylor — Uma Batalha Após a Outra"
        ]
      },
      {
        "name": "Melhor Roteiro Original",
        "items": [
          "Robert Kaplow — Blue Moon",
          "Jafar Panahi, Nader Saïvar, Shadmehr Rastin e Mehdi Mahmoudian — It Was Just an Accident",
          "Ronald Bronstein & Josh Safdie — Marty Supreme",
          "Eskil Vogt & Joachim Trier — Valor Sentimental",
          "Ryan Coogler — Pecadores 🏆"
        ]
      },
      {
        "name": "Melhor Roteiro Adaptado",
        "items": [
          "Will Tracy — Bugonia",
          "Guillermo del Toro — Frankenstein",
          "Chloé Zhao & Maggie O'Farrell — Hamnet",
          "Paul Thomas Anderson — Uma Batalha Após a Outra 🏆",
          "Clint Bentley & Greg Kwedar — Sonhos de Trem"
        ]
      },
      {
        "name": "Melhor Filme de Animação",
        "items": [
          "Arco",
          "Elio",
          "KPop Demon Hunters 🏆",
          "Little Amélie or the Character of Rain",
          "Zootopia 2"
        ]
      },
      {
        "name": "Melhor Filme Internacional",
        "items": [
          "O Agente Secreto",
          "It Was Just an Accident",
          "Valor Sentimental 🏆",
          "Sirāt",
          "The Voice of Hind Rajab"
        ]
      },
      {
        "name": "Melhor Documentário",
        "items": [
          "The Alabama Solution",
          "Come See Me in the Good Light",
          "Cutting Through Rocks",
          "Mr. Nobody Against Putin 🏆",
          "The Perfect Neighbor"
        ]
      },
      {
        "name": "Melhor Documentário em Curta-Metragem",
        "items": [
          "All the Empty Rooms 🏆",
          "Armed Only with a Camera: The Life and Death of Brent Renaud",
          "Children No More: \"Were and Are Gone\"",
          "The Devil Is Busy",
          "Perfectly a Strangeness"
        ]
      },
      {
        "name": "Melhor Curta-Metragem em Live-Action",
        "items": [
          "Butcher's Stain",
          "A Friend of Dorothy",
          "Jane Austen's Period Drama",
          "The Singers 🏆",
          "Two People Exchanging Saliva 🏆"
        ]
      },
      {
        "name": "Melhor Curta de Animação",
        "items": [
          "Butterfly",
          "Forevergreen",
          "The Girl Who Cried Pearls 🏆",
          "Retirement Plan",
          "The Three Sisters"
        ]
      },
      {
        "name": "Melhor Trilha Sonora Original",
        "items": [
          "Bugonia",
          "Frankenstein",
          "Hamnet",
          "Uma Batalha Após a Outra",
          "Pecadores 🏆"
        ]
      },
      {
        "name": "Melhor Canção Original",
        "items": [
          "\"Dear Me\" — Diane Warren: Relentless",
          "\"Golden\" — KPop Demon Hunters 🏆",
          "\"I Lied to You\" — Pecadores",
          "\"Sweet Dreams of Joy\" — Viva Verdi!",
          "\"Train Dreams\" — Sonhos de Trem"
        ]
      },
      {
        "name": "Melhor Som",
        "items": [
          "F1 🏆",
          "Frankenstein",
          "Uma Batalha Após a Outra",
          "Pecadores",
          "Sirāt"
        ]
      },
      {
        "name": "Melhor Direção de Elenco",
        "items": [
          "Hamnet",
          "Marty Supreme",
          "Uma Batalha Após a Outra 🏆",
          "O Agente Secreto",
          "Pecadores"
        ]
      },
      {
        "name": "Melhor Design de Produção",
        "items": [
          "Frankenstein 🏆",
          "Hamnet",
          "Marty Supreme",
          "Uma Batalha Após a Outra",
          "Pecadores"
        ]
      },
      {
        "name": "Melhor Fotografia",
        "items": [
          "Frankenstein",
          "Marty Supreme",
          "Uma Batalha Após a Outra",
          "Pecadores 🏆",
          "Sonhos de Trem"
        ]
      },
      {
        "name": "Melhor Figurino",
        "items": [
          "Avatar: Fire and Ash",
          "Frankenstein 🏆",
          "Hamnet",
          "Marty Supreme",
          "Pecadores"
        ]
      },
      {
        "name": "Melhor Montagem",
        "items": [
          "F1",
          "Marty Supreme",
          "Uma Batalha Após a Outra 🏆",
          "Valor Sentimental",
          "Pecadores"
        ]
      },
      {
        "name": "Melhor Maquiagem e Penteados",
        "items": [
          "Frankenstein 🏆",
          "Kokuho",
          "Pecadores",
          "The Smashing Machine",
          "The Ugly Stepsister"
        ]
      },
      {
        "name": "Melhores Efeitos Visuais",
        "items": [
          "Avatar: Fire and Ash 🏆",
          "F1",
          "Jurassic World Rebirth",
          "The Lost Bus",
          "Pecadores"
        ]
      }
    ]
  },
  {
    "categories": [
      {
        "items": [
          "Guerra dos Mundos 🏆",
          "The Electric State",
          "Hurry Up Tomorrow",
          "Branca de Neve",
          "Star Trek: Section 31"
        ],
        "name": "Pior Filme"
      },
      {
        "items": [
          "Rich Lee — Guerra dos Mundos 🏆",
          "Olatunde Osunsanmi — Star Trek: Section 31",
          "The Russo Brothers — The Electric State",
          "Trey Edward Shults — Hurry Up Tomorrow",
          "Marc Webb — Branca de Neve"
        ],
        "name": "Pior Direção"
      },
      {
        "items": [
          "Ice Cube — Guerra dos Mundos 🏆",
          "Dave Bautista — In the Lost Lands",
          "Scott Eastwood — Alarum",
          "Jared Leto — Tron: Ares",
          "Abel \"The Weeknd\" Tesfaye — Hurry Up Tomorrow"
        ],
        "name": "Pior Ator"
      },
      {
        "items": [
          "Rebel Wilson — Bride Hard 🏆",
          "Ariana DeBose — Love Hurts",
          "Milla Jovovich — In the Lost Lands",
          "Natalie Portman — Fountain of Youth",
          "Michelle Yeoh — Star Trek: Section 31"
        ],
        "name": "Pior Atriz"
      },
      {
        "items": [
          "All Seven Artificial Dwarfs — Branca de Neve 🏆",
          "Nicolas Cage — Gunslingers",
          "Stephen Dorff — Bride Hard",
          "Greg Kinnear — Off the Grid",
          "Sylvester Stallone — Alarum"
        ],
        "name": "Pior Ator Coadjuvante"
      },
      {
        "items": [
          "Scarlet Rose Stallone — Gunslingers 🏆",
          "Anna Chlumsky — Bride Hard",
          "Ema Horvath — The Strangers: Chapter 2",
          "Kacey Rohl — Star Trek: Section 31",
          "Ísis Valverde — Alarum"
        ],
        "name": "Pior Atriz Coadjuvante"
      },
      {
        "items": [
          "All Seven Artificial Dwarfs — Branca de Neve 🏆",
          "James Corden & Rihanna — Smurfs",
          "Ice Cube & His Zoom Camera — Guerra dos Mundos",
          "Robert De Niro & Robert De Niro (as Frank & Vito) — The Alto Knights",
          "The Weeknd & His Colossal Ego — Hurry Up Tomorrow"
        ],
        "name": "Pior Combinação em Cena"
      },
      {
        "items": [
          "Guerra dos Mundos 🏆",
          "Five Nights at Freddy's 2",
          "I Know What You Did Last Summer",
          "Smurfs",
          "Branca de Neve"
        ],
        "name": "Pior Prelúdio, Remake, Rip-off ou Sequência"
      },
      {
        "items": [
          "Kenny Golde e Marc Hyman — Guerra dos Mundos 🏆",
          "Christopher Markus e Stephen McFeely — The Electric State",
          "Trey Edward Shults, Abel Tesfaye e Reza Fahim — Hurry Up Tomorrow",
          "Erin Cressida Wilson e outros — Branca de Neve",
          "Craig Sweeny, Bo Yeon Kim e Erika Lippoldt — Star Trek: Section 31"
        ],
        "name": "Pior Roteiro"
      },
      {
        "items": [
          "Kate Hudson — Song Sung Blue 🏆"
        ],
        "name": "Prêmio Redenção (Razzie Redeemer Award)"
      }
    ],
    "name": "Framboesa de Ouro 2026 · edição anterior"
  },
{
  "name": "Emmy Awards 2026 · 78ª edição · 14/09",
  "categories": [
    {
      "name": "Melhor Série de Drama",
      "items": [
        "The Diplomat",
        "The Gilded Age",
        "A Knight of the Seven Kingdoms",
        "Paradise",
        "The Pitt 🏆",
        "Pluribus",
        "Slow Horses",
        "Your Friends and Neighbors"
      ]
    },
    {
      "name": "Melhor Série de Comédia",
      "items": [
        "Abbott Elementary",
        "The Bear",
        "Hacks",
        "Margo's Got Money Troubles",
        "Nobody Wants This",
        "Only Murders in the Building",
        "Shrinking",
        "Widow's Bay 🏆"
      ]
    },
    {
      "name": "Melhor Minissérie ou Antologia",
      "items": [
        "All Her Fault",
        "The Beast in Me",
        "Beef",
        "DTF St. Louis 🏆",
        "Love Story: John F. Kennedy Jr. and Carolyn Bessette"
      ]
    },
    {
      "name": "Melhor Atriz em Série de Drama",
      "items": [
        "Carrie Coon — The Gilded Age",
        "Chase Infiniti — The Testaments",
        "Keri Russell — The Diplomat",
        "Rhea Seehorn — Pluribus 🏆",
        "Zendaya — Euphoria"
      ]
    },
    {
      "name": "Melhor Ator em Série de Drama",
      "items": [
        "Sterling K. Brown — Paradise",
        "Gary Oldman — Slow Horses",
        "Mark Ruffalo — Task",
        "Rufus Sewell — The Diplomat",
        "Noah Wyle — The Pitt 🏆"
      ]
    },
    {
      "name": "Melhor Atriz em Série de Comédia",
      "items": [
        "Quinta Brunson — Abbott Elementary",
        "Ayo Edebiri — The Bear",
        "Elle Fanning — Margo's Got Money Troubles",
        "Lisa Kudrow — The Comeback",
        "Jean Smart — Hacks 🏆"
      ]
    },
    {
      "name": "Melhor Ator em Série de Comédia",
      "items": [
        "Yahya Abdul-Mateen II — Wonder Man",
        "Steve Carell — Rooster",
        "Matthew Rhys — Widow's Bay 🏆",
        "Jason Segel — Shrinking",
        "Martin Short — Only Murders in the Building"
      ]
    },
    {
      "name": "Melhor Atriz em Minissérie ou Filme para TV",
      "items": [
        "Claire Danes — The Beast in Me",
        "Sally Field — Remarkably Bright Creatures 🏆",
        "Carey Mulligan — Beef",
        "Sarah Pidgeon — Love Story: John F. Kennedy Jr. and Carolyn Bessette",
        "Sarah Snook — All Her Fault"
      ]
    },
    {
      "name": "Melhor Ator em Minissérie ou Filme para TV",
      "items": [
        "Riz Ahmed — Bait",
        "Jason Bateman — Black Rabbit",
        "Charlie Hunnam — Monster: The Ed Gein Story",
        "Oscar Isaac — Beef",
        "Matthew Rhys — The Beast in Me 🏆"
      ]
    },
    {
      "name": "Melhor Atriz Coadjuvante em Série de Drama",
      "items": [
        "Taylor Dearden — The Pitt",
        "Fiona Dourif — The Pitt",
        "Allison Janney — The Diplomat 🏆",
        "Katherine LaNasa — The Pitt",
        "Julianne Nicholson — Paradise",
        "Karolina Wydra — Pluribus"
      ]
    },
    {
      "name": "Melhor Ator Coadjuvante em Série de Drama",
      "items": [
        "Patrick Ball — The Pitt",
        "Billy Crudup — The Morning Show",
        "Shawn Hatosy — The Pitt",
        "Gerran Howell — The Pitt",
        "Tom Pelphrey — Task 🏆",
        "Carlos-Manuel Vesga — Pluribus"
      ]
    },
    {
      "name": "Melhor Atriz Coadjuvante em Série de Comédia",
      "items": [
        "Hannah Einbinder — Hacks",
        "Dale Dickey — Widow's Bay",
        "Kate O'Flynn — Widow's Bay 🏆",
        "Janelle James — Abbott Elementary",
        "Megan Stalter — Hacks",
        "Jessica Williams — Shrinking"
      ]
    },
    {
      "name": "Melhor Ator Coadjuvante em Série de Comédia",
      "items": [
        "Paul W. Downs — Hacks",
        "Colman Domingo — Four Seasons",
        "Harrison Ford — Shrinking",
        "Nick Offerman — Margo's Got Money Troubles",
        "Stephen Root — Widow's Bay 🏆",
        "Michael Urie — Shrinking",
        "Tyler James Williams — Abbott Elementary"
      ]
    },
    {
      "name": "Melhor Atriz Coadjuvante em Minissérie ou Filme para TV",
      "items": [
        "Linda Cardellini — DTF St. Louis 🏆",
        "Dakota Fanning — All Her Fault",
        "Joy Sunday — DTF St. Louis",
        "Laurie Metcalf — Monster: The Ed Gein Story",
        "Constance Zimmer — Love Story: John F. Kennedy Jr. and Carolyn Bessette"
      ]
    },
    {
      "name": "Melhor Ator Coadjuvante em Minissérie ou Filme para TV",
      "items": [
        "Jason Bateman — DTF St. Louis",
        "Richard Gadd — Half Man",
        "David Harbour — DTF St. Louis 🏆",
        "Nick Offerman — Death by Lightning",
        "Richard Jenkins — DTF St. Louis"
      ]
    },
    {
      "name": "Melhor Reality de Competição",
      "items": [
        "Dancing With the Stars",
        "RuPaul's Drag Race",
        "Survivor",
        "Top Chef",
        "The Traitors 🏆"
      ]
    },
    {
      "name": "Melhor Série de Variedades",
      "items": [
        "The Daily Show",
        "Jimmy Kimmel Live!",
        "Last Week Tonight With John Oliver",
        "The Late Show With Stephen Colbert 🏆",
        "Saturday Night Live"
      ]
    }
  ]
}
];
// Arte própria de cada premiação (card quadrado): sem hotlink de pôster
// oficial que pode quebrar — cor, símbolo e edição no tema da casa.
const AWARD_ART = [
  { match: "Globo de Ouro", emoji: "🌐", color: "#7a5a12", label: "GLOBO DE OURO" },
  { match: "Critics Choice", emoji: "🎙️", color: "#14532d", label: "CRITICS CHOICE" },
  { match: "Emmy", emoji: "📺", color: "#6e1450", label: "EMMY AWARDS" },
  { match: "Oscar", emoji: "🏆", color: "#8a6a1a", label: "OSCAR" },
  { match: "Framboesa", emoji: "🍓", color: "#7a1220", label: "FRAMBOESA DE OURO" },
];

// Logos sociais desenhados no app (glifos limpos, sem imagem de terceiros):
// Instagram = quadrado arredondado + círculo + ponto; X = letra 𝕏.
function SocialButtons({ instagram, x, colors }) {
  const clean = (h) => {
    let v = String(h || "").trim();
    v = v.replace(/^https?:\/\/(www\.)?(instagram\.com|x\.com|twitter\.com)\//i, "");
    v = v.split(/[/?#\s]/)[0].replace(/^@+/, "");
    return /^[A-Za-z0-9._]+$/.test(v) ? v : "";
  };
  const btn = { width: 46, height: 46, borderRadius: 23, alignItems: "center",
    justifyContent: "center", backgroundColor: colors.card,
    borderColor: colors.border, borderWidth: 1 };
  return (
    <View style={{ flexDirection: "row", justifyContent: "center", gap: 12, marginVertical: 6 }}>
      {clean(instagram) ? (
        <Tap style={btn} accessibilityLabel={"Abrir Instagram de @" + clean(instagram)}
          onPress={() => Linking.openURL("https://instagram.com/" + clean(instagram))}>
          <View style={{ width: 24, height: 24, borderRadius: 7, borderWidth: 2.2,
            borderColor: colors.bone, alignItems: "center", justifyContent: "center" }}>
            <View style={{ width: 11, height: 11, borderRadius: 6, borderWidth: 2.2,
              borderColor: colors.bone }} />
            <View style={{ position: "absolute", top: 2.5, right: 2.5, width: 3.5,
              height: 3.5, borderRadius: 2, backgroundColor: colors.bone }} />
          </View>
        </Tap>) : null}
      {clean(x) ? (
        <Tap style={btn} accessibilityLabel={"Abrir X de @" + clean(x)}
          onPress={() => Linking.openURL("https://x.com/" + clean(x))}>
          <Text style={{ color: colors.bone, fontSize: 22, fontWeight: "900",
            lineHeight: 26 }}>𝕏</Text>
        </Tap>) : null}
    </View>);
}

// Toque com resposta visual imediata em todo o app: o botão responde
// no mesmo instante (opacity), sem esperar o trabalho pesado terminar.
function Tap({ style, children, ...rest }) {
  return (
    <Pressable {...rest}
      style={({ pressed }) => [typeof style === "function" ? style({ pressed }) : style,
        pressed && { opacity: 0.55 }]}>
      {children}
    </Pressable>);
}

export default function App() {
  const [tab, setTab] = useState("Buscar");
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const C = THEMES[prefs.theme] || THEMES.ambar;
  CURRENT_THEME = C;
  const s = useMemo(() => makeStyles(C), [prefs.theme]);
  const [settingsPage, setSettingsPage] = useState(null);
  const [sectionPage, setSectionPage] = useState(null);
  const [trailers, setTrailers] = useState([]);
  const [newsItems, setNewsItems] = useState([]);
  function savePrefs(patch) {
    setPrefs((prev) => {
      const next = { ...prev, ...patch };
      AsyncStorage.setItem("binge_prefs", JSON.stringify(next)).catch(() => {});
      return next;
    });
  }
  function displayTitle(x) {
    if (!x) return "";
    if (prefs.originalTitles) {
      return x.original_title || x.original_name || x.title || x.name || "";
    }
    return x.title || x.name || x.original_title || x.original_name || "";
  }
  const [onboardStep, setOnboardStep] = useState(null);
  const [key, setKey] = useState("proxy");
  const [keyInput, setKeyInput] = useState("");
  const [query, setQuery] = useState("");
  const [items, setItems] = useState([]);
  const [loading, setLoading] = useState(false);
  const [detail, setDetail] = useState(null);
  const [saved, setSaved] = useState([]);
  const [sbUrl, setSbUrl] = useState("https://dogowonjwimyvlhriqts.supabase.co");
  const [sbKey, setSbKey] = useState("sb_publishable_DXsnLdSp3AmyLLsaaFfLMg_-lugTYsQ"); // chave pública, pode ir no app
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
  const [openCat, setOpenCat] = useState(null);
  const [awardMedia, setAwardMedia] = useState({});
  const [people, setPeople] = useState([]);
  const [visitProfile, setVisitProfile] = useState(null);
  const [publicLists, setPublicLists] = useState(null);
  const [openList, setOpenList] = useState(null);
  const [following, setFollowing] = useState([]);
  const [followCounts, setFollowCounts] = useState({ seguindo: 0, seguidores: 0 });
  const [genreFilter, setGenreFilter] = useState(null);
  const [community, setCommunity] = useState([]);
  const [epComments, setEpComments] = useState([]);
  const [epComment, setEpComment] = useState("");
  const [epSpoilerOn, setEpSpoilerOn] = useState(false);
  const [revealedEp, setRevealedEp] = useState({});
  const [spoilerOn, setSpoilerOn] = useState(false);
  const [revealed, setRevealed] = useState({});
  const [episodeDetail, setEpisodeDetail] = useState(null);
  const [releasedInfo, setReleasedInfo] = useState({});
  const [shareCard, setShareCard] = useState(null);
  const [feed, setFeed] = useState([]);
  const [feedMsg, setFeedMsg] = useState("");
  const [shareFormat, setShareFormat] = useState(0);
  const [episodes, setEpisodes] = useState([]);
  const [openSeason, setOpenSeason] = useState(1);
  const [profile, setProfile] = useState({ name: "", avatar: "🎬", bg: null, instagram: "", x: "", bio: "", photo: "" });
  const [authReady, setAuthReady] = useState(false);
  const [guestOk, setGuestOk] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [authMode, setAuthMode] = useState("entrar");
  const [termsOk, setTermsOk] = useState(false);
  const [collectionDetail, setCollectionDetail] = useState(null);
  const [nextEpisodes, setNextEpisodes] = useState({});
  const [curatedPreviews, setCuratedPreviews] = useState({});
  const [searchPage, setSearchPage] = useState(1);
  const [searchHasMore, setSearchHasMore] = useState(false);
  const [blocked, setBlocked] = useState([]);
  const [reported, setReported] = useState([]);
  const searchTimer = useRef(null);
  const myStateRef = useRef({});
  const savedRef = useRef([]);
  const profileRef = useRef(null);
  const [expandRow, setExpandRow] = useState(null);
  const [seriesPageOpen, setSeriesPageOpen] = useState(false);
  const [seriesTab, setSeriesTab] = useState("assistindo");
  const [marking, setMarking] = useState(null);
  const sweepAnim = useRef(new Animated.Value(0)).current;
  const popAnim = useRef(new Animated.Value(0)).current;
  const [librarySection, setLibrarySection] = useState(null);
  const [achievementsOpen, setAchievementsOpen] = useState(false);
  const [achFilter, setAchFilter] = useState("todas");
  const [titleMeta, setTitleMeta] = useState({});
  const [serverComments, setServerComments] = useState(0);
  const [userResults, setUserResults] = useState(null);
  const [userMsg, setUserMsg] = useState("");
  const [userLevels, setUserLevels] = useState({});
  const [visitExpand, setVisitExpand] = useState(null);
  const [seasonLoading, setSeasonLoading] = useState(null);
  const searchInputRef = useRef(null);
  const tabAnim = useRef(new Animated.Value(1)).current;
  const detailAnim = useRef(new Animated.Value(1)).current;
  const prevTabRef = useRef(tab);
  const tabDirRef = useRef(1);
  const swipeX = useRef(new Animated.Value(0)).current;
  const navStackRef = useRef([]);
  const seasonCacheRef = useRef({});
  const curatedCacheRef = useRef({});
  const nextEpRef = useRef({});
  const titleMetaRef = useRef({});
  const metaLoadingRef = useRef(false);
  const calendarAtRef = useRef(0);
  const releasedInfoRef = useRef({});
  const calendarLoadingRef = useRef(false);
  const searchSeqRef = useRef(0);
  const detailSeqRef = useRef(0);
  const authBusyRef = useRef(false);
  const sessionGenRef = useRef(0);
  const profilePushTimer = useRef(null);
  const achBaselineRef = useRef(false);
  const sealRef = useRef(null);
  const [authBusy, setAuthBusy] = useState(false);
  const [achBanner, setAchBanner] = useState(null);
  const [sealAch, setSealAch] = useState(null);
  const [achDates, setAchDates] = useState({});
  // Voltar arrastando da borda esquerda para a direita (swipe-back).
  // Só captura gesto horizontal que começa na borda (x < 28), para não
  // brigar com a rolagem vertical nem com os carrosséis horizontais.
  function swipeBack(onBack, follow) {
    return PanResponder.create({
      onMoveShouldSetPanResponder: (e, g) =>
        e.nativeEvent.pageX - g.dx < 28 && g.dx > 22 &&
        Math.abs(g.dx) > Math.abs(g.dy) * 1.6,
      onPanResponderMove: (e, g) => { if (follow) swipeX.setValue(Math.max(0, g.dx)); },
      onPanResponderRelease: (e, g) => {
        if (g.dx > 72 || g.vx > 0.55) { swipeX.setValue(0); onBack(); }
        else Animated.spring(swipeX, { toValue: 0, useNativeDriver: true }).start();
      },
      onPanResponderTerminate: () =>
        Animated.spring(swipeX, { toValue: 0, useNativeDriver: true }).start(),
    });
  }
  // Transição suave entre abas: fade + deslize na direção da troca.
  useEffect(() => {
    const prev = prevTabRef.current;
    if (prev !== tab) {
      tabDirRef.current = TABS.indexOf(tab) >= TABS.indexOf(prev) ? 1 : -1;
      prevTabRef.current = tab;
    }
    tabAnim.setValue(prefs.animations ? 0 : 1);
    Animated.timing(tabAnim, { toValue: 1, duration: prefs.animations ? 280 : 0,
      easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [tab]);
  useEffect(() => {
    swipeX.setValue(0);
    if (!detail) return;
    detailAnim.setValue(prefs.animations ? 0 : 1);
    Animated.timing(detailAnim, { toValue: 1, duration: prefs.animations ? 300 : 0,
      easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
  }, [detail?.id, detail?.media_type, detail?.person]);
  function goTab(t) { setTab(t); }
  // Pilha de navegação dos overlays: abrir um título/pessoa/lista por
  // cima de outra página guarda a página atual; voltar (botão ou
  // swipe-back) restaura exatamente ela — Ver todos → título → voltar
  // cai no Ver todos, título → pessoa → voltar cai no título, etc.
  function captureFrame() {
    return { detail, sectionPage, episodeDetail, visitProfile, openList,
      collectionDetail, episodes, openSeason, community };
  }
  function clearOverlays() {
    setDetail(null); setSectionPage(null); setEpisodeDetail(null);
    setVisitProfile(null); setOpenList(null); setCollectionDetail(null);
  }
  function pushFrame() {
    const frame = captureFrame();
    const has = frame.detail || frame.sectionPage || frame.episodeDetail ||
      frame.visitProfile || frame.openList || frame.collectionDetail;
    if (has) navStackRef.current.push(frame);
    return has;
  }
  function goBack() {
    const frame = navStackRef.current.pop();
    if (!frame) { clearOverlays(); return; }
    setDetail(frame.detail || null);
    setSectionPage(frame.sectionPage || null);
    setEpisodeDetail(frame.episodeDetail || null);
    setVisitProfile(frame.visitProfile || null);
    setOpenList(frame.openList || null);
    setCollectionDetail(frame.collectionDetail || null);
    if (frame.episodes) setEpisodes(frame.episodes);
    if (frame.openSeason) setOpenSeason(frame.openSeason);
    if (frame.community) setCommunity(frame.community);
  }
  function openEpisode(series, ep) {
    pushFrame(); clearOverlays();
    setEpisodeDetail({ series, ep });
  }
  function updateNextEpisode(id, value) {
    const next = { ...nextEpRef.current };
    if (value) next[id] = value; else delete next[id];
    nextEpRef.current = next;
    setNextEpisodes(next);
    AsyncStorage.setItem("binge_next_episodes", JSON.stringify(next)).catch(() => {});
  }
  useEffect(() => { myStateRef.current = myState; }, [myState]);
  useEffect(() => { savedRef.current = saved; }, [saved]);
  useEffect(() => { profileRef.current = profile; }, [profile]);
  // Biblioteca do perfil = Quero ver (saved) + tudo que já foi assistido,
  // curtido, favoritado ou avaliado (myState com metadados). Antes o Perfil
  // lia só de "saved", então marcar Assistido/Curtido num filme que não
  // estava em Quero ver não fazia o filme aparecer no perfil.
  function isFavorite(st) {
    if (!st) return false;
    return st.favorite === true || (st.favorite === undefined && !!st.liked);
  }
  function libraryTitles() {
    const map = new Map();
    for (const x of savedRef.current) {
      if (typeof x === "string") continue;
      map.set(x.media_type + "-" + x.id, x);
    }
    for (const [k, v] of Object.entries(myStateRef.current)) {
      const m = k.match(/^(movie|tv)-(\d+)$/);
      if (!m || !(v.watched || v.liked || v.favorite || v.rating || v.tracked)) continue;
      if (!map.has(k)) {
        map.set(k, v.meta || { id: Number(m[2]), media_type: m[1],
          title: "Carregando…", poster_path: null, vote_average: 0 });
      }
    }
    return [...map.values()];
  }
  // Episódios assistidos VÁLIDOS. A contagem antiga somava toda chave
  // "ep-" do estado — inclusive episódios-fantasma gravados quando marcar
  // temporada usava a lista de episódios de outra série (loadSeasonEpisodes
  // filtrava só pelo nº da temporada): episódio além do tamanho da
  // temporada ou de temporada inexistente inflava episódios/XP/nível.
  // Aqui: temporada > 0, sem duplicar, dentro do tamanho real da
  // temporada (quando conhecido) e no máximo os já lançados por série.
  function seasonCountsFor(id) {
    const seasons = releasedInfoRef.current[id]?.seasons ||
      titleMetaRef.current["tv-" + id]?.seasons || null;
    if (!seasons || !seasons.length) return null;
    const map = {};
    seasons.forEach((sn) => { if (sn.count > 0) map[sn.n] = sn.count; });
    return Object.keys(map).length ? map : null;
  }
  function validEpisodeEntries(state) {
    const st = state || myStateRef.current;
    const seen = new Set();
    const bySeries = {};
    for (const [k, v] of Object.entries(st)) {
      const m = k.match(/^ep-(\d+)-(\d+)-(\d+)$/);
      if (!m || !v.watched) continue;
      const id = Number(m[1]), season = Number(m[2]), ep = Number(m[3]);
      if (season === 0 || ep === 0) continue;
      const norm = id + "-" + season + "-" + ep;
      if (seen.has(norm)) continue;
      seen.add(norm);
      const counts = seasonCountsFor(id);
      if (counts && (!counts[season] || ep > counts[season])) continue;
      const last = releasedInfoRef.current[id]?.last;
      if (last && last.season_number > 0 &&
          (season > last.season_number ||
           (season === last.season_number && ep > last.episode_number))) continue;
      (bySeries[id] = bySeries[id] || []).push([k, v, season, ep]);
    }
    const out = [];
    for (const [id, list] of Object.entries(bySeries)) {
      list.sort((a, b) => a[2] - b[2] || a[3] - b[3]);
      const released = releasedInfoRef.current[id]?.releasedCount;
      const capped = released > 0 ? list.slice(0, released) : list;
      capped.forEach(([k, v]) => out.push([k, v]));
    }
    return out;
  }
  // Limpeza única dos episódios-fantasma: quando os metadados da série
  // chegam, remove do estado (e sincroniza) as chaves impossíveis.
  // Progresso real não é tocado.
  function prunePhantomEpisodes(infoMap) {
    // infoMap explícito: a versão anterior lia releasedInfo da closure
    // (vazio no setTimeout após setReleasedInfo) e nunca limpava nada —
    // foi por isso que os 12.832 episódios continuaram no aparelho.
    if (infoMap) releasedInfoRef.current = { ...releasedInfoRef.current, ...infoMap };
    const st = myStateRef.current;
    const bad = Object.keys(st).filter((k) => {
      const m = k.match(/^ep-(\d+)-(\d+)-(\d+)$/);
      if (!m || Number(m[2]) === 0) return false;
      const id = Number(m[1]), sn = Number(m[2]), ep = Number(m[3]);
      const counts = seasonCountsFor(id);
      if (counts && (!counts[sn] || ep > counts[sn])) return true;
      const last = releasedInfoRef.current[id]?.last;
      if (last && last.season_number > 0 &&
          (sn > last.season_number ||
           (sn === last.season_number && ep > last.episode_number))) return true;
      return false;
    });
    if (!bad.length) return;
    const next = { ...st };
    bad.forEach((k) => delete next[k]);
    myStateRef.current = next;
    setMyState(next);
    AsyncStorage.setItem("binge_my_state", JSON.stringify(next)).catch(() => {});
    pushState(next);
  }
  // Índice de episódios válidos calculado UMA vez por mudança de estado.
  // Antes, cada card/série recalculava a varredura inteira (300 títulos ×
  // milhares de chaves por renderização) — era o toque lento.
  const epIndex = useMemo(() => {
    const entries = validEpisodeEntries(myState);
    const countBySeries = {};
    const started = new Set();
    for (const [k] of entries) {
      const id = k.split("-")[1];
      countBySeries[id] = (countBySeries[id] || 0) + 1;
      started.add(id);
    }
    return { entries, countBySeries, started };
  }, [myState, releasedInfo, titleMeta]);
  function watchedEpisodeCount(id) {
    return epIndex.countBySeries[String(id)] || 0;
  }
  // Quero ver lógico: começou a ver (filme assistido, série assistida ou
  // qualquer episódio marcado), sai do Quero ver automaticamente. O
  // registro continua guardado: desmarcar tudo faz voltar ao Quero ver.
  function hasStarted(x) {
    if (!x || typeof x === "string") return false;
    if (myStateRef.current[x.media_type + "-" + x.id]?.watched) return true;
    if (x.media_type !== "tv") return false;
    if (epIndex.started.has(String(x.id))) return true;
    // Sem metadados ainda, qualquer episódio marcado conta como começou.
    return Object.keys(myStateRef.current).some((k) =>
      k.startsWith("ep-" + x.id + "-") && myStateRef.current[k].watched);
  }
  function wantToWatchList() {
    return savedRef.current.filter((x) =>
      typeof x !== "string" && !hasStarted(x));
  }
  // Regra do "Assistindo · Próximo": a série só fica em cima se tiver
  // episódio JÁ LANÇADO ainda não assistido. Assistiu o último lançado,
  // ela sai daí e fica só no "Em breve" com o próximo a lançar.
  function hasPendingReleasedEpisode(x) {
    const info = releasedInfo[x.id];
    if (!info || !info.releasedCount) return false;
    return watchedEpisodeCount(x.id) < info.releasedCount;
  }

  useEffect(() => {
    AsyncStorage.multiGet(["binge_sb_key","binge_session","binge_my_state","binge_lists","binge_profile","binge_guest","binge_blocked","binge_reported","binge_released_info","binge_ach_dates","binge_saved"]).then((pairs) => {
      const k = pairs[0][1], sess = pairs[1][1];
      // chave pública embutida: ignora chave antiga salva no aparelho
      if (sess) { try { const parsed = JSON.parse(sess); setSession(parsed); refreshSession(parsed); } catch (e) {} }
      const ms = pairs[2] && pairs[2][1];
      if (ms) { try { const parsed = JSON.parse(ms);
        myStateRef.current = parsed; setMyState(parsed); } catch (e) {} }
      const ls = pairs[3] && pairs[3][1];
      if (ls) { try { setLists(JSON.parse(ls)); } catch (e) {} }
      const pf = pairs[4] && pairs[4][1];
      if (pf) { try { setProfile(JSON.parse(pf)); } catch (e) {} }
      if (pairs[5] && pairs[5][1]) setGuestOk(true);
      try { if (pairs[6] && pairs[6][1]) setBlocked(JSON.parse(pairs[6][1])); } catch (e) {}
      try { if (pairs[7] && pairs[7][1]) setReported(JSON.parse(pairs[7][1])); } catch (e) {}
      try { if (pairs[8] && pairs[8][1]) { const parsed = JSON.parse(pairs[8][1]);
        releasedInfoRef.current = parsed; setReleasedInfo(parsed); } } catch (e) {}
      try { if (pairs[9] && pairs[9][1]) setAchDates(JSON.parse(pairs[9][1])); } catch (e) {}
      try { if (pairs[10] && pairs[10][1]) { const parsed = JSON.parse(pairs[10][1]);
        savedRef.current = parsed; setSaved(parsed); } } catch (e) {}
      setAuthReady(true);
    }).catch(() => setAuthReady(true));
    AsyncStorage.getItem("binge_prefs").then((v) => {
      if (v) { try { setPrefs({ ...DEFAULT_PREFS, ...JSON.parse(v) }); } catch (e) {} }
    });
    AsyncStorage.getItem("binge_onboarded").then((v) => { if (!v) setOnboardStep(0); });
    AsyncStorage.getItem("binge_following").then((v) => {
      if (v) { try { setFollowing(JSON.parse(v)); } catch (err) {} }
    });
    AsyncStorage.getItem("binge_award_media").then((v) => {
      if (v) { try { setAwardMedia(JSON.parse(v)); } catch (e) {} }
    });
    AsyncStorage.getItem("binge_next_episodes").then((v) => {
      if (v) { try { const parsed = JSON.parse(v);
        nextEpRef.current = parsed; setNextEpisodes(parsed); } catch (e) {} }
    });
    AsyncStorage.getItem("binge_title_meta").then((v) => {
      if (v) { try { const parsed = JSON.parse(v);
        titleMetaRef.current = parsed; setTitleMeta(parsed); } catch (e) {} }
    });
  }, []);
  useEffect(() => { loadTrending(); }, []);
  useEffect(() => { if (authReady) loadCalendar(); }, [authReady]);
  useEffect(() => { loadSections(discoverType); }, [discoverType, prefs.region]);

  async function tmdb(path, lang) {
    // O proxy só aceita o path limpo; query/linguagem vão como parâmetros
    // separados. Embutir "?query=" no path fazia o proxy responder 400 e
    // quebrava busca, pessoas, pôsteres de Prêmios e imagens do detalhe.
    const [cleanPath, queryString] = String(path).split("?");
    const params = new URLSearchParams({ path: cleanPath, language: lang || "pt-PT" });
    if (queryString) {
      for (const [k, v] of new URLSearchParams(queryString)) params.set(k, v);
    }
    const r = await fetch(`${TMDB_PROXY}?${params.toString()}`);
    if (!r.ok) throw new Error("TMDB " + r.status);
    return r.json();
  }
  const savedIds = saved.map((x) => (typeof x === "string" ? x : x.media_type + "-" + x.id));
  async function toggleSaved(item) {
    const id = item.media_type + "-" + item.id;
    const cur = savedRef.current;
    const exists = cur.some((x) => typeof x !== "string" && x.media_type + "-" + x.id === id);
    const next = exists
      ? cur.filter((x) => (typeof x === "string" ? x : x.media_type + "-" + x.id) !== id)
      : [...cur, { id: item.id, media_type: item.media_type,
          title: item.title || item.name, poster_path: item.poster_path,
          vote_average: item.vote_average }];
    setSaved(next);
    await AsyncStorage.setItem("binge_saved", JSON.stringify(next));
    if (session && sbKey) {
      try {
        const st = myStateRef.current[id] || {};
        if (exists && !(st.watched || st.liked || st.favorite || st.rating)) {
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
              media_type: item.media_type,
              status: (myStateRef.current[id] || {}).watched ? "watched" : "want" }),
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
  async function runSearch(q, page) {
    const enc = encodeURIComponent(q.trim());
    const calls = [
      tmdb(`/search/multi?query=${enc}&page=${page}`),
      tmdb(`/search/movie?query=${enc}&page=${page}`),
      tmdb(`/search/tv?query=${enc}&page=${page}`),
      tmdb(`/search/person?query=${enc}&page=${page}`),
      tmdb(`/search/movie?query=${enc}&page=${page}`, "en-US"),
      tmdb(`/search/tv?query=${enc}&page=${page}`, "en-US"),
      tmdb(`/search/person?query=${enc}&page=${page}`, "en-US"),
    ];
    const settled = await Promise.allSettled(calls);
    const val = (i) => settled[i].status === "fulfilled" ? settled[i].value : { results: [] };
    const norm = (t) => String(t || "").normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    const nq = norm(q);
    const score = (x) => {
      const titles = [x.title, x.name, x.original_title, x.original_name].map(norm);
      let sc = Math.min(x.popularity || 0, 200);
      if (titles.some((t) => t === nq)) sc += 1000;
      else if (titles.some((t) => t.startsWith(nq))) sc += 500;
      else if (titles.some((t) => t.includes(nq))) sc += 200;
      if (x.poster_path || x.profile_path) sc += 20;
      return sc;
    };
    const seen = new Map();
    const add = (list, forcedType) => (list || []).forEach((x) => {
      const type = forcedType || x.media_type;
      if (!["movie", "tv", "person"].includes(type)) return;
      const k = type + "-" + x.id;
      if (!seen.has(k)) seen.set(k, { ...x, media_type: type });
    });
    add(val(0).results); add(val(1).results, "movie"); add(val(2).results, "tv");
    add(val(3).results, "person"); add(val(4).results, "movie");
    add(val(5).results, "tv"); add(val(6).results, "person");
    const all = [...seen.values()].sort((a, b) => score(b) - score(a));
    const peopleHits = all.filter((x) => x.media_type === "person" && x.profile_path).slice(0, 6);
    const titleHits = all.filter((x) => x.media_type !== "person");
    const totalPages = Math.max(...settled.map((s2) =>
      s2.status === "fulfilled" ? (s2.value.total_pages || 1) : 1));
    // Títulos primeiro (a série/filme procurado em destaque), pessoas por
    // último — quem pesquisa procura o título antes do elenco.
    return { results: [...titleHits, ...peopleHits], hasMore: page < Math.min(totalPages, 10) };
  }
  async function searchUsers(q) {
    const seq = ++searchSeqRef.current;
    const clean = q.trim().replace(/^@/, "").replace(/[,()%_\\]/g, "");
    if (clean.length < 2) { setUserResults(null); setUserMsg(""); return; }
    setLoading(true);
    try {
      const h = { apikey: sbKey, Authorization: `Bearer ${session?.access_token || sbKey}` };
      const pattern = clean.split(/\s+/).map(encodeURIComponent).join("*");
      const cols = "id,username,display_name,bio,instagram_handle,x_handle,bg_url,avatar_emoji";
      let r = await fetch(
        `${sbUrl}/rest/v1/profiles?select=${cols},avatar_url&or=(username.ilike.*${pattern}*,display_name.ilike.*${pattern}*)&limit=30`,
        { headers: h });
      let data = await r.json();
      if (!Array.isArray(data)) {
        r = await fetch(
          `${sbUrl}/rest/v1/profiles?select=${cols}&or=(username.ilike.*${pattern}*,display_name.ilike.*${pattern}*)&limit=30`,
          { headers: h });
        data = await r.json();
      }
      if (seq !== searchSeqRef.current) return;
      if (!Array.isArray(data)) throw new Error("users");
      const rows = data
        .filter((u) => u.id !== session?.user?.id && !blocked.includes(u.id));
      setUserResults(rows);
      setUserMsg(rows.length ? "" :
        `Nenhum usuário encontrado para "${q.trim()}". Confira o nome ou o @.`);
      const lv = {};
      await Promise.all(rows.slice(0, 12).map(async (u) => {
        try {
          const rr = await fetch(`${sbUrl}/rest/v1/rpc/user_level_stats`,
            { method: "POST", headers: { ...h, "Content-Type": "application/json" },
              body: JSON.stringify({ uid: u.id }) });
          const stats = rr.ok ? await rr.json() : null;
          const row = Array.isArray(stats) ? stats[0] : stats;
          if (row && typeof row.xp === "number") lv[u.id] = levelFromXp(row.xp);
        } catch (e) {}
      }));
      if (Object.keys(lv).length) setUserLevels((prev) => ({ ...prev, ...lv }));
    } catch (e) {
      setUserResults([]);
      setUserMsg("Não consegui buscar usuários agora. Confira a conexão e tente de novo.");
    }
    setLoading(false);
  }
  function search(q, typeOverride) {
    const seq = ++searchSeqRef.current;
    setQuery(q);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if ((typeOverride || discoverType) === "users") {
      if (q.trim().length < 2) { setUserResults(null); setUserMsg(""); return; }
      searchTimer.current = setTimeout(() => searchUsers(q), 350);
      return;
    }
    if (q.trim().length < 2) { setSearchHasMore(false); setGenreFilter(null); loadTrending(); return; }
    searchTimer.current = setTimeout(async () => {
      setLoading(true);
      try {
        const { results, hasMore } = await runSearch(q, 1);
        if (seq !== searchSeqRef.current) return;
        setItems(results); setSearchPage(1); setSearchHasMore(hasMore);
      } catch (e) {
        if (seq === searchSeqRef.current) { setItems([]); setSearchHasMore(false); }
      }
      if (seq === searchSeqRef.current) setLoading(false);
    }, 350);
  }
  async function loadMoreSearch() {
    if (!query.trim() || loading) return;
    setLoading(true);
    try {
      const nextPage = searchPage + 1;
      const { results, hasMore } = await runSearch(query, nextPage);
      setItems((prev) => {
        const keys = new Set(prev.map((x) => x.media_type + "-" + x.id));
        return [...prev, ...results.filter((x) => !keys.has(x.media_type + "-" + x.id))];
      });
      setSearchPage(nextPage); setSearchHasMore(hasMore);
    } catch (e) {}
    setLoading(false);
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
    if (authBusyRef.current) return;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) || password.length < 6) {
      setAuthMsg("Confira o email e a senha (mínimo 6 caracteres)."); return;
    }
    authBusyRef.current = true; setAuthBusy(true);
    try {
      const d = await sbAuth("token?grant_type=password", { email: email.trim(), password });
      const sess = { access_token: d.access_token, refresh_token: d.refresh_token, user: d.user };
      setSession(sess);
      await AsyncStorage.setItem("binge_session", JSON.stringify(sess));
      setShowLogin(false);
      setAuthMsg("Login feito. Sincronizando tudo…");
      await syncAll(sess);
    } catch (e) { setAuthMsg(e.message); }
    finally { authBusyRef.current = false; setAuthBusy(false); }
  }
  async function signUp() {
    if (!termsOk) { setAuthMsg("Para criar conta, aceite os Termos de Uso."); return; }
    if (authBusyRef.current) return;
    if (!/^[^@\s]+@[^@\s]+\.[^@\s]+$/.test(email.trim()) || password.length < 6) {
      setAuthMsg("Confira o email e a senha (mínimo 6 caracteres)."); return;
    }
    authBusyRef.current = true; setAuthBusy(true);
    try {
      const d = await sbAuth("signup", { email: email.trim(), password });
      if (d.access_token) {
        const sess = { access_token: d.access_token, refresh_token: d.refresh_token, user: d.user };
        setSession(sess);
        await AsyncStorage.setItem("binge_session", JSON.stringify(sess));
        setShowLogin(false);
        setAuthMsg("Conta criada. Bem-vindo ao Binge Theory!");
        await syncAll(sess);
      } else {
        setAuthMsg("Conta criada! Confirme pelo link que enviamos para seu email e depois entre aqui.");
        setAuthMode("entrar");
      }
    } catch (e) { setAuthMsg(e.message); }
    finally { authBusyRef.current = false; setAuthBusy(false); }
  }
  async function signInApple() {
    if (!AppleAuth) { setAuthMsg("Entrar com Apple só funciona no app instalável atualizado."); return; }
    try {
      const available = await AppleAuth.isAvailableAsync();
      if (!available) { setAuthMsg("Entrar com Apple não está disponível neste aparelho."); return; }
      const cred = await AppleAuth.signInAsync({
        requestedScopes: [AppleAuth.AppleAuthenticationScope.FULL_NAME,
                          AppleAuth.AppleAuthenticationScope.EMAIL] });
      if (!cred.identityToken) { setAuthMsg("A Apple não devolveu o token. Tente de novo."); return; }
      const d = await sbAuth("token?grant_type=id_token",
        { provider: "apple", id_token: cred.identityToken });
      const sess = { access_token: d.access_token, refresh_token: d.refresh_token, user: d.user };
      setSession(sess);
      await AsyncStorage.setItem("binge_session", JSON.stringify(sess));
      setShowLogin(false);
      setAuthMsg("Sessão iniciada com Apple. Bem-vindo ao Binge Theory!");
      syncAll(sess);
    } catch (e) {
      if (e?.code === "ERR_REQUEST_CANCELED") return;
      setAuthMsg("Não consegui concluir o login com Apple. " + (e?.message || ""));
    }
  }
  function deleteAccount() {
    Alert.alert("Excluir conta",
      "Isso apaga seu perfil, listas, avaliações e comentários do Binge Theory. Não dá para desfazer. Continuar?",
      [{ text: "Cancelar", style: "cancel" },
       { text: "Excluir minha conta", style: "destructive", onPress: async () => {
          if (!session?.access_token || !sbKey) return;
          const h = { apikey: sbKey, Authorization: `Bearer ${session.access_token}` };
          const me = session.user.id;
          let failed = false;
          try {
            for (const t of ["activity","comments","follows","user_titles","user_state","lists","reports","blocks"]) {
              const col = t === "follows" || t === "blocks" ? "follower_id" : t === "reports" ? "reporter_id" : "user_id";
              const realCol = t === "blocks" ? "blocker_id" : col;
              const r = await fetch(`${sbUrl}/rest/v1/${t}?${realCol}=eq.${me}`, { method: "DELETE", headers: h });
              if (!r.ok && r.status !== 404) failed = true;
            }
            const r2 = await fetch(`${sbUrl}/rest/v1/follows?following_id=eq.${me}`, { method: "DELETE", headers: h });
            if (!r2.ok) failed = true;
            const r3 = await fetch(`${sbUrl}/rest/v1/blocks?blocked_id=eq.${me}`, { method: "DELETE", headers: h });
            if (!r3.ok && r3.status !== 404) failed = true;
            const r4 = await fetch(`${sbUrl}/rest/v1/profiles?id=eq.${me}`, { method: "DELETE", headers: h });
            if (!r4.ok) failed = true;
          } catch (err) { failed = true; }
          if (failed) {
            Alert.alert("Não consegui excluir agora",
              "O servidor não confirmou a exclusão (conexão ou sessão). Nada foi apagado neste aparelho — tente de novo logado.");
            return;
          }
          await clearUserData();
          setSettingsPage(null); setShowLogin(true);
          Alert.alert("Conta excluída", "Seus dados foram apagados. Obrigado por ter usado o Binge Theory.");
        } }]);
  }
  async function refreshSession(sess) {
    const gen = sessionGenRef.current;
    if (!sess?.refresh_token) { setSession(sess); return; }
    try {
      const r = await fetch(`${sbUrl}/auth/v1/token?grant_type=refresh_token`, {
        method: "POST",
        headers: { apikey: sbKey, "Content-Type": "application/json" },
        body: JSON.stringify({ refresh_token: sess.refresh_token }),
      });
      const d = await r.json();
      if (gen !== sessionGenRef.current) return;
      if (r.ok && d?.access_token) {
        const next = { access_token: d.access_token, refresh_token: d.refresh_token,
                       user: d.user || sess.user };
        setSession(next);
        await AsyncStorage.setItem("binge_session", JSON.stringify(next));
        syncAll(next);
        return;
      }
      if (r.status === 400 || r.status === 401) {
        // Sessão revogada/expirada: não fingir que está logado.
        setSession(null);
        await AsyncStorage.removeItem("binge_session");
        return;
      }
    } catch (err) {}
    if (gen === sessionGenRef.current) setSession(sess);
  }
  async function signInGoogle() {
    const redirect = "bingetheory://auth/callback";
    const url = `${sbUrl}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirect)}`;
    if (!WebBrowser) { Linking.openURL(url); return; }
    try {
      const res = await WebBrowser.openAuthSessionAsync(url, redirect);
      if (res.type !== "success" || !res.url) return;
      const hash = res.url.split("#")[1] || "";
      const params = new URLSearchParams(hash);
      const access = params.get("access_token");
      const refresh = params.get("refresh_token");
      if (!access) { setAuthMsg("Login com Google não voltou com sessão. Tente de novo."); return; }
      const r = await fetch(`${sbUrl}/auth/v1/user`, {
        headers: { apikey: sbKey, Authorization: `Bearer ${access}` } });
      const user = await r.json();
      if (!r.ok || !user?.id) { setAuthMsg("Login com Google não confirmou a conta. Tente de novo."); return; }
      const sess = { access_token: access, refresh_token: refresh, user };
      setSession(sess);
      await AsyncStorage.setItem("binge_session", JSON.stringify(sess));
      setShowLogin(false);
      setAuthMsg("Sessão iniciada com Google. Bem-vindo ao Binge Theory!");
      syncAll(sess);
    } catch (err) { setAuthMsg("Não consegui concluir o login com Google."); }
  }
  async function clearUserData() {
    sessionGenRef.current += 1;
    setSession(null); setGuestOk(false); setSaved([]); setMyState({});
    setLists([]); setFollowing([]); setBlocked([]); setReported([]);
    setProfile({ name: "", avatar: "🎬", bg: null, instagram: "", x: "", bio: "", photo: "" });
    setFeed([]); setCalendar([]); setNextEpisodes({});
    myStateRef.current = {}; savedRef.current = []; nextEpRef.current = {};
    navStackRef.current = []; clearOverlays();
    await AsyncStorage.multiRemove(["binge_session","binge_saved","binge_my_state",
      "binge_lists","binge_profile","binge_following","binge_guest",
      "binge_blocked","binge_reported","binge_next_episodes",
      "binge_ach_unlocked","binge_ach_dates"]).catch(() => {});
    achBaselineRef.current = false; setAchDates({});
  }
  async function signOut() {
    // Sair limpa os dados do aparelho: o próximo usuário não herda nem
    // "adota" a biblioteca/perfil de quem saiu.
    await clearUserData();
    setShowLogin(true);
    setAuthMsg("Sessão encerrada. Seus dados continuam salvos na sua conta.");
  }
  async function exploreGuest() {
    setGuestOk(true);
    setShowLogin(false);
    await AsyncStorage.setItem("binge_guest", "1");
  }
  // Moderação (diretriz 1.2): denunciar e bloquear. Se as tabelas ainda não
  // existirem no Supabase, o bloqueio/ocultação vale neste aparelho e nada quebra.
  async function loadModeration(sess) {
    const s2 = sess || session;
    if (!s2?.access_token) return;
    try {
      const r = await fetch(`${sbUrl}/rest/v1/blocks?select=blocked_id`,
        { headers: { apikey: sbKey, Authorization: `Bearer ${s2.access_token}` } });
      const rows = await r.json();
      if (Array.isArray(rows)) {
        const ids = rows.map((x) => x.blocked_id);
        setBlocked((prev) => {
          const merged = [...new Set([...prev, ...ids])];
          AsyncStorage.setItem("binge_blocked", JSON.stringify(merged)).catch(() => {});
          return merged;
        });
      }
    } catch (e) {}
  }
  function reportContent(kind, target) {
    if (!session?.access_token) {
      Alert.alert("Entre na sua conta", "Para denunciar conteúdo, entre na sua conta primeiro.");
      return;
    }
    Alert.alert("Denunciar",
      "Denunciar este conteúdo por ser ofensivo ou abusivo? Ele some para você agora e nossa equipe analisa em até 24 horas.",
      [{ text: "Cancelar", style: "cancel" },
       { text: "Denunciar", style: "destructive", onPress: async () => {
          const key = kind + ":" + (target.id || target.userId || "");
          const next = [...new Set([...reported, key])];
          setReported(next);
          AsyncStorage.setItem("binge_reported", JSON.stringify(next));
          let serverOk = false;
          try {
            const rr = await fetch(`${sbUrl}/rest/v1/reports`, { method: "POST",
              headers: { apikey: sbKey, Authorization: `Bearer ${session.access_token}`,
                "Content-Type": "application/json", Prefer: "return=minimal" },
              body: JSON.stringify({ reporter_id: session.user.id, kind,
                target_id: String(target.id || ""), target_user_id: target.userId || null,
                reason: "conteudo_ofensivo" }) });
            serverOk = rr.ok;
          } catch (e) {}
          Alert.alert(serverOk ? "Denúncia enviada" : "Conteúdo ocultado",
            serverOk
              ? "Obrigado. O conteúdo foi ocultado para você e será analisado em até 24 horas."
              : "O conteúdo foi ocultado neste aparelho, mas o servidor não confirmou a denúncia. Tente de novo mais tarde.");
        } }]);
  }
  function blockUser(userId, name) {
    if (!userId) return;
    if (!session?.access_token) {
      Alert.alert("Entre na sua conta", "Para bloquear um usuário, entre na sua conta primeiro.");
      return;
    }
    Alert.alert("Bloquear usuário",
      `Bloquear ${name || "este usuário"}? Você não verá mais comentários, listas e atividade dele.`,
      [{ text: "Cancelar", style: "cancel" },
       { text: "Bloquear", style: "destructive", onPress: async () => {
          const next = [...new Set([...blocked, userId])];
          setBlocked(next);
          AsyncStorage.setItem("binge_blocked", JSON.stringify(next));
          if (visitProfile || openList) {
            clearOverlays(); navStackRef.current = [];
          }
          let serverOk = false;
          try {
            const rr = await fetch(`${sbUrl}/rest/v1/blocks`, { method: "POST",
              headers: { apikey: sbKey, Authorization: `Bearer ${session.access_token}`,
                "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates" },
              body: JSON.stringify({ blocker_id: session.user.id, blocked_id: userId }) });
            serverOk = rr.ok;
            // Bloquear também deixa de seguir.
            await fetch(`${sbUrl}/rest/v1/follows?follower_id=eq.${session.user.id}&following_id=eq.${userId}`,
              { method: "DELETE", headers: { apikey: sbKey,
                Authorization: `Bearer ${session.access_token}` } }).catch(() => {});
            setFollowing((prev) => prev.filter((x) => x !== userId));
          } catch (e) {}
          Alert.alert("Usuário bloqueado",
            serverOk ? "O conteúdo dele não aparece mais para você."
              : "Ele está bloqueado neste aparelho; o servidor não confirmou ainda.");
        } }]);
  }
  function unblockAll() {
    Alert.alert("Desbloquear todos?",
      "Todos os usuários bloqueados voltam a aparecer para você.",
      [{ text: "Cancelar", style: "cancel" },
       { text: "Desbloquear todos", style: "destructive",
         onPress: () => doUnblockAll() }]);
  }
  async function doUnblockAll() {
    setBlocked([]);
    await AsyncStorage.removeItem("binge_blocked");
    if (session?.access_token) {
      try {
        await fetch(`${sbUrl}/rest/v1/blocks?blocker_id=eq.${session.user.id}`,
          { method: "DELETE",
            headers: { apikey: sbKey, Authorization: `Bearer ${session.access_token}` } });
      } catch (e) {}
    }
  }
  async function syncSaved(sess) {
    const s2 = sess || session;
    if (!s2 || !sbKey) return;
    try {
      const r = await fetch(`${sbUrl}/rest/v1/user_titles?select=tmdb_id,media_type,status,rating`, {
        headers: { apikey: sbKey, Authorization: `Bearer ${s2.access_token}` },
      });
      const rows = await r.json();
      if (!Array.isArray(rows)) throw new Error("resposta inesperada");
      // Mescla nuvem + aparelho: nada some. "want" vai para Quero ver;
      // "watched" entra no estado pessoal (e assim no Perfil/biblioteca).
      const wantMap = new Map();
      for (const x of savedRef.current) {
        if (typeof x !== "string") wantMap.set(x.media_type + "-" + x.id, x);
      }
      const stateNext = { ...myStateRef.current };
      let stateChanged = false;
      for (const x of rows) {
        const k = x.media_type + "-" + x.tmdb_id;
        let title = wantMap.get(k)?.title || stateNext[k]?.meta?.title || "Título " + x.tmdb_id;
        let poster = wantMap.get(k)?.poster_path || stateNext[k]?.meta?.poster_path || null;
        let vote = wantMap.get(k)?.vote_average || 0;
        if (!poster || title.startsWith("Título ")) {
          try {
            const d = await tmdb(`/${x.media_type}/${x.tmdb_id}`);
            title = d.title || d.name || title; poster = d.poster_path; vote = d.vote_average || 0;
          } catch (e) {}
        }
        const meta = { id: x.tmdb_id, media_type: x.media_type, title,
          poster_path: poster, vote_average: vote };
        if (x.status === "watched") {
          stateNext[k] = { ...(stateNext[k] || {}), watched: true, meta,
            ...(x.rating ? { rating: x.rating } : {}) };
          stateChanged = true;
        } else if (!wantMap.has(k)) {
          wantMap.set(k, meta);
        }
      }
      // Sobe o que só existe neste aparelho.
      for (const x of wantMap.values()) {
        if (!rows.some((row) => row.tmdb_id === x.id && row.media_type === x.media_type)) {
          await fetch(`${sbUrl}/rest/v1/user_titles`, {
            method: "POST",
            headers: { apikey: sbKey, Authorization: `Bearer ${s2.access_token}`,
              "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
            body: JSON.stringify({ user_id: s2.user.id, tmdb_id: x.id,
              media_type: x.media_type, status: "want" }),
          }).catch(() => {});
        }
      }
      const merged = [...wantMap.values()];
      setSaved(merged);
      await AsyncStorage.setItem("binge_saved", JSON.stringify(merged));
      if (stateChanged) {
        setMyState(stateNext);
        await AsyncStorage.setItem("binge_my_state", JSON.stringify(stateNext));
      }
      setAuthMsg(`Sincronizado: ${merged.filter((x) => !hasStarted(x)).length} em Quero ver e sua biblioteca atualizada.`);
    } catch (e) { setAuthMsg("Login feito, mas a sincronização falhou: " + e.message); }
  }

  // Sincronização total: estado pessoal, listas e perfil na conta.
  function sbHeaders(sess) {
    return { apikey: sbKey, Authorization: `Bearer ${(sess || session).access_token}`,
      "Content-Type": "application/json" };
  }
  async function pushState(state) {
    if (!session || !sbKey) return;
    try {
      await fetch(`${sbUrl}/rest/v1/user_state`, { method: "POST",
        headers: { ...sbHeaders(), Prefer: "resolution=merge-duplicates" },
        body: JSON.stringify({ user_id: session.user.id, state,
          updated_at: new Date().toISOString() }) });
    } catch (err) {}
  }
  async function pullState(sess) {
    try {
      const r = await fetch(`${sbUrl}/rest/v1/user_state?select=state`,
        { headers: sbHeaders(sess) });
      const rows = await r.json();
      const cloud = Array.isArray(rows) && rows[0] ? rows[0].state : null;
      if (cloud && Object.keys(cloud).length) {
        const merged = { ...cloud, ...myStateRef.current };
        for (const k of Object.keys(cloud)) {
          merged[k] = { ...(cloud[k] || {}), ...(myStateRef.current[k] || {}) };
        }
        myStateRef.current = merged; setMyState(merged);
        await AsyncStorage.setItem("binge_my_state", JSON.stringify(merged));
        return merged;
      }
      if (Object.keys(myStateRef.current).length) {
        await fetch(`${sbUrl}/rest/v1/user_state`, { method: "POST",
          headers: { ...sbHeaders(sess), Prefer: "resolution=merge-duplicates" },
          body: JSON.stringify({ user_id: sess.user.id, state: myStateRef.current,
            updated_at: new Date().toISOString() }) });
      }
    } catch (err) {}
    return null;
  }
  async function pushLists(next) {
    if (!session || !sbKey) return;
    try {
      const r = await fetch(`${sbUrl}/rest/v1/lists?select=id,name`,
        { headers: sbHeaders() });
      const cloud = await r.json();
      const byName = {};
      if (Array.isArray(cloud)) cloud.forEach((l) => { byName[l.name] = l.id; });
      for (const l of next) {
        let listId = byName[l.name];
        if (!listId) {
          const cr = await fetch(`${sbUrl}/rest/v1/lists`, { method: "POST",
            headers: { ...sbHeaders(), Prefer: "return=representation" },
            body: JSON.stringify({ user_id: session.user.id, name: l.name, is_public: true }) });
          const created = await cr.json();
          listId = Array.isArray(created) && created[0] ? created[0].id : null;
        }
        if (!listId) continue;
        for (const it of (l.items || [])) {
          await fetch(`${sbUrl}/rest/v1/list_items`, { method: "POST",
            headers: { ...sbHeaders(), Prefer: "resolution=ignore-duplicates" },
            body: JSON.stringify({ list_id: listId, tmdb_id: it.id,
              media_type: it.media_type }) });
        }
      }
    } catch (err) {}
  }
  async function deleteListServer(name) {
    if (!session?.access_token) return;
    try {
      const r = await fetch(`${sbUrl}/rest/v1/lists?select=id&name=eq.${encodeURIComponent(name)}`,
        { headers: sbHeaders() });
      const rows = await r.json();
      for (const row of (Array.isArray(rows) ? rows : [])) {
        await fetch(`${sbUrl}/rest/v1/list_items?list_id=eq.${row.id}`,
          { method: "DELETE", headers: sbHeaders() }).catch(() => {});
        await fetch(`${sbUrl}/rest/v1/lists?id=eq.${row.id}`,
          { method: "DELETE", headers: sbHeaders() }).catch(() => {});
      }
    } catch (e) {}
  }
  async function removeListItemServer(listName, item) {
    if (!session?.access_token) return;
    try {
      const r = await fetch(`${sbUrl}/rest/v1/lists?select=id&name=eq.${encodeURIComponent(listName)}`,
        { headers: sbHeaders() });
      const rows = await r.json();
      for (const row of (Array.isArray(rows) ? rows : [])) {
        await fetch(`${sbUrl}/rest/v1/list_items?list_id=eq.${row.id}&tmdb_id=eq.${item.id}&media_type=eq.${item.media_type}`,
          { method: "DELETE", headers: sbHeaders() }).catch(() => {});
      }
    } catch (e) {}
  }
  async function pullLists(sess) {
    try {
      const r = await fetch(
        `${sbUrl}/rest/v1/lists?select=id,name,list_items(tmdb_id,media_type)`,
        { headers: sbHeaders(sess) });
      const rows = await r.json();
      if (!Array.isArray(rows) || !rows.length) {
        { const localLists = JSON.parse(await AsyncStorage.getItem("binge_lists") || "[]"); if (localLists.length) pushLists(localLists); }
        return;
      }
      const cloud = [];
      for (const l of rows) {
        const items = [];
        for (const it of (l.list_items || [])) {
          let title = "Título " + it.tmdb_id, poster = null;
          try {
            const d = await tmdb(`/${it.media_type}/${it.tmdb_id}`);
            title = d.title || d.name || title; poster = d.poster_path;
          } catch (err) {}
          items.push({ id: it.tmdb_id, media_type: it.media_type, title,
            poster_path: poster });
        }
        cloud.push({ name: l.name, items });
      }
      const names = new Set(cloud.map((l) => l.name));
      const localLists = JSON.parse(await AsyncStorage.getItem("binge_lists") || "[]");
      const merged = [...cloud, ...localLists.filter((l) => !names.has(l.name))];
      setLists(merged);
      await AsyncStorage.setItem("binge_lists", JSON.stringify(merged));
      const localOnly = merged.filter((l) => !names.has(l.name));
      if (localOnly.length) pushLists(localOnly);
    } catch (err) {}
  }
  async function pushProfile(p) {
    if (!session || !sbKey) return;
    try {
      await fetch(`${sbUrl}/rest/v1/profiles?id=eq.${session.user.id}`,
        { method: "PATCH", headers: sbHeaders(),
          body: JSON.stringify({ display_name: p.name || null,
            bio: p.bio || null, instagram_handle: p.instagram || null,
            x_handle: p.x || null, bg_url: p.bg || null,
            avatar_emoji: p.avatar || null,
            ...(p.photo && /^https?:/.test(p.photo) ? { avatar_url: p.photo } : {}),
            ...(p.photo === "" ? { avatar_url: null } : {}) }) });
    } catch (err) {}
  }
  async function pullProfile(sess) {
    try {
      const r = await fetch(
        `${sbUrl}/rest/v1/profiles?select=display_name,bio,instagram_handle,x_handle,bg_url,avatar_emoji&id=eq.${sess.user.id}`,
        { headers: sbHeaders(sess) });
      const rows = await r.json();
      const row = Array.isArray(rows) ? rows[0] : null;
      let cloudPhoto = "";
      try {
        const rp = await fetch(
          `${sbUrl}/rest/v1/profiles?select=avatar_url&id=eq.${sess.user.id}`,
          { headers: sbHeaders(sess) });
        const prow = await rp.json();
        if (Array.isArray(prow) && prow[0]?.avatar_url) cloudPhoto = prow[0].avatar_url;
      } catch (e) {}
      if (row && (row.display_name || row.bio || row.bg_url || cloudPhoto)) {
        const next = { ...profile,
          name: row.display_name || profile.name,
          bio: row.bio || profile.bio || "",
          instagram: row.instagram_handle || profile.instagram || "",
          x: row.x_handle || profile.x || "",
          bg: row.bg_url || profile.bg || null,
          avatar: row.avatar_emoji || profile.avatar,
          photo: cloudPhoto || profile.photo || "" };
        setProfile(next);
        await AsyncStorage.setItem("binge_profile", JSON.stringify(next));
      } else if (profileRef.current?.name || profileRef.current?.bio ||
                 profileRef.current?.instagram) {
        const p0 = profileRef.current;
        await fetch(`${sbUrl}/rest/v1/profiles?id=eq.${sess.user.id}`,
          { method: "PATCH", headers: sbHeaders(sess),
            body: JSON.stringify({ display_name: p0.name || null,
              bio: p0.bio || null,
              instagram_handle: p0.instagram || null,
              x_handle: p0.x || null, bg_url: p0.bg || null,
              avatar_emoji: p0.avatar || null }) });
      }
    } catch (err) {}
  }
  async function syncAll(sess) {
    loadModeration(sess);
    await syncSaved(sess);
    await pullState(sess);
    await pullLists(sess);
    await pullProfile(sess);
  }
  async function updateMy(item, patch) {
    const id = item.media_type + "-" + item.id;
    const base = myStateRef.current;
    const runtime = item.runtime || item.episode_run_time?.[0] || base[id]?.runtime;
    const meta = { id: item.id, media_type: item.media_type,
      title: item.title || item.name || base[id]?.meta?.title,
      poster_path: item.poster_path || base[id]?.meta?.poster_path || null,
      vote_average: item.vote_average || base[id]?.meta?.vote_average || 0 };
    const next = { ...base, [id]: { ...(base[id] || {}), ...patch, meta,
      ...(runtime ? { runtime } : {}) } };
    myStateRef.current = next;
    setMyState(next);
    await AsyncStorage.setItem("binge_my_state", JSON.stringify(next));
    pushState(next);
    if (session && sbKey &&
        (patch.watched !== undefined || patch.rating !== undefined ||
         patch.liked !== undefined || patch.favorite !== undefined)) {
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
    if (patch.rating) postActivity("rated", item, { rating: patch.rating });
    else if (patch.watched) postActivity("watched", item);
    else if (patch.favorite) postActivity("liked", item);
    else if (patch.liked) postActivity("liked", item);
  }
  async function loadSections(type) {
    if (type === "users") return;
    try {
      const today = todayLocal();
      const soon = new Date(Date.now()+60*864e5).toISOString().slice(0,10);
      const dateField = type === "movie" ? "primary_release_date" : "first_air_date";
      const dateOf = (x) => x.release_date || x.first_air_date || "";
      // Prévia: mais recentes E populares primeiro. Ver todos: lista
      // completa dos mais recentes aos mais antigos.
      const previewScore = (x) => {
        const d = dateOf(x);
        const ageDays = d ? (Date.now() - new Date(d + "T00:00:00").getTime()) / 864e5 : 9999;
        const recency = ageDays < 0 ? 70 : Math.max(0, 80 * (1 - ageDays / 730));
        return (x.popularity || 0) + recency;
      };
      const byRecent = (a, b) => dateOf(b).localeCompare(dateOf(a)) ||
        (b.popularity || 0) - (a.popularity || 0);
      const fetchPages = async (path, pages) => {
        const sep = path.includes("?") ? "&" : "?";
        const results = await Promise.all(
          Array.from({ length: pages }, (_, i) =>
            tmdb(`${path}${sep}page=${i + 1}`).catch(() => ({ results: [] }))));
        const seen = new Map();
        results.forEach((d) => (d.results || []).forEach((x) => {
          if (!seen.has(x.id)) seen.set(x.id, { ...x, media_type: type });
        }));
        return [...seen.values()];
      };
      const defs = [
        { title: "Em alta", pages: 1, path: `/trending/${type}/week` },
        { title: "Últimos lançamentos", pages: 2,
          path: `/discover/${type}?sort_by=popularity.desc&${dateField}.lte=${today}&vote_count.gte=20` },
        { title: "Estreia nas próximas semanas", pages: 2, soonest: true,
          path: `/discover/${type}?sort_by=popularity.desc&${dateField}.gte=${today}&${dateField}.lte=${soon}` },
        ...PROVIDERS.map((pr) => ({ title: `Top ${pr.name}`, pages: 3,
          path: `/discover/${type}?sort_by=popularity.desc&watch_region=${prefs.region}&with_watch_providers=${pr.id}` })),
      ];
      const out = [];
      for (const def of defs) {
        try {
          const all = await fetchPages(def.path, def.pages);
          const allSorted = def.soonest
            ? [...all].sort((a, b) => dateOf(a).localeCompare(dateOf(b)))
            : def.title === "Últimos lançamentos"
              ? [...all].sort(byRecent)
              : [...all].sort((a, b) => (b.popularity || 0) - (a.popularity || 0));
          const preview = [...all].sort((a, b) => previewScore(b) - previewScore(a)).slice(0, 12);
          if (preview.length) out.push({ title: def.title, items: preview, allItems: allSorted });
        } catch (e) {}
      }
      setSections(out);
      loadTrailersAndNews(type, out);
    } catch(e) {}
  }
  // Capas das caixas de listas prontas do Buscar (1 chamada por lista,
  // só na primeira vez que o Buscar abre).
  async function loadCuratedPreviews() {
    if (Object.keys(curatedCacheRef.current).length) return;
    curatedCacheRef.current = { loading: true };
    const out = {};
    await Promise.all(CURATED_LISTS.map(async (list) => {
      try {
        const d = await tmdb(list.paths[0]);
        const first = (d.results || []).find((x) => x.backdrop_path || x.poster_path);
        if (first) out[list.id] = first.backdrop_path || first.poster_path;
      } catch (e) {}
    }));
    curatedCacheRef.current = out;
    setCuratedPreviews(out);
  }
  // Abre uma lista pronta: discover do TMDB (2 páginas por caminho),
  // só lançados com pôster, ordenados por popularidade + nota.
  async function openCuratedList(list) {
    const cached = curatedCacheRef.current["items-" + list.id];
    setSectionPage({ title: list.title, subtitle: list.subtitle,
      allItems: cached || [], loading: !cached });
    if (cached) return;
    try {
      const today = todayLocal();
      const seen = new Map();
      for (const path of list.paths) {
        const type = path.includes("/tv?") ? "tv" : "movie";
        const pages = await Promise.all([1, 2].map((pg) =>
          tmdb(`${path}&page=${pg}`).catch(() => ({ results: [] }))));
        pages.forEach((d) => (d.results || []).forEach((x) => {
          const date = x.release_date || x.first_air_date || "";
          if (!x.poster_path || (date && date > today)) return;
          const k = type + "-" + x.id;
          if (!seen.has(k)) seen.set(k, { ...x, media_type: type });
        }));
      }
      const items = [...seen.values()].sort((a, b) =>
        (Math.min(120, b.popularity || 0) + (b.vote_average || 0) * 6) -
        (Math.min(120, a.popularity || 0) + (a.vote_average || 0) * 6)).slice(0, 60);
      curatedCacheRef.current["items-" + list.id] = items;
      setSectionPage((prev) => prev && prev.title === list.title
        ? { ...prev, allItems: items, loading: false } : prev);
    } catch (e) {
      setSectionPage((prev) => prev && prev.title === list.title
        ? { ...prev, loading: false } : prev);
    }
  }
  // Trailers populares (TMDB/YouTube) + "Últimas notícias" montadas com
  // estreias e anúncios reais do catálogo TMDB — sem inventar notícia.
  async function loadTrailersAndNews(type, secs) {
    try {
      const emAlta = (secs.find((x) => x.title === "Em alta") || {}).allItems || [];
      const estreias = (secs.find((x) => x.title.startsWith("Estreia")) || {}).allItems || [];
      const news = [];
      const seenNews = new Set();
      for (const x of estreias.slice(0, 8)) {
        if (seenNews.has(x.id)) continue; seenNews.add(x.id);
        news.push({ item: x, kind: "Estreia anunciada",
          date: x.release_date || x.first_air_date || "" });
      }
      for (const x of emAlta.slice(0, 8)) {
        if (seenNews.has(x.id) || news.length >= 10) continue; seenNews.add(x.id);
        news.push({ item: x, kind: "Em alta agora",
          date: x.release_date || x.first_air_date || "" });
      }
      setNewsItems(news);
      // Trailers de filmes atuais ou que vão sair: estreias próximas e
      // lançamentos recentes em alta primeiro; trailer oficial, com
      // preferência por áudio original legendado.
      const todayMs = Date.now();
      const dateOf2 = (x) => x.release_date || x.first_air_date || "";
      const poolMap = new Map();
      [...estreias, ...emAlta].forEach((x) => {
        if (x.backdrop_path && !poolMap.has(x.id)) poolMap.set(x.id, x);
      });
      const candidates = [...poolMap.values()]
        .map((x) => {
          const d = dateOf2(x);
          const ageDays = d ? (todayMs - new Date(d + "T00:00:00").getTime()) / 864e5 : 9999;
          const recency = ageDays < 0 ? 90 : Math.max(0, 90 * (1 - ageDays / 365));
          return { x, ageDays, score: (x.popularity || 0) + recency };
        })
        .filter((c) => c.ageDays > -180 && c.ageDays < 540)
        .sort((a, b) => b.score - a.score)
        .slice(0, 12)
        .map((c) => c.x);
      const pickTrailer = (list) => {
        const yt = (list || []).filter((t) => t.site === "YouTube" &&
          (t.type === "Trailer" || t.type === "Teaser"));
        const score = (t) =>
          (t.type === "Trailer" ? 40 : 10) +
          (t.official ? 30 : 0) +
          (/legendad|subtit|legenda/i.test(t.name || "") ? 25 : 0) +
          (/official|oficial/i.test(t.name || "") ? 10 : 0);
        return yt.sort((a, b) => score(b) - score(a))[0] || null;
      };
      const found = await Promise.all(candidates.map(async (x) => {
        try {
          let v = await tmdb(`/${type}/${x.id}/videos`);
          let trailer = pickTrailer(v.results);
          if (!trailer) {
            v = await tmdb(`/${type}/${x.id}/videos`, "en-US");
            trailer = pickTrailer(v.results);
          }
          return trailer ? { item: x, key: trailer.key,
            label: /legendad|subtit/i.test(trailer.name || "")
              ? "Trailer oficial legendado" : "Trailer oficial" } : null;
        } catch (e) { return null; }
      }));
      setTrailers(found.filter(Boolean).slice(0, 8));
    } catch (e) {}
  }
  // Qual é o próximo episódio lançado ainda não assistido da série
  // (T/E + nome), para o card do Assistindo mostrar sem abrir a série.
  // Cache em memória + aparelho, invalidado pelo nº de assistidos.
  async function resolveNextEpisode(seriesId, detailData, releasedCount) {
    const done = Object.keys(myStateRef.current).filter((k) => {
      const m = k.match(/^ep-(\d+)-(\d+)-\d+$/);
      return m && Number(m[1]) === Number(seriesId) && Number(m[2]) > 0 &&
        myStateRef.current[k].watched;
    }).length;
    const cached = nextEpRef.current[seriesId];
    if (cached && cached.done === done && cached.name) return cached;
    if (releasedCount && done >= releasedCount) {
      if (cached) updateNextEpisode(seriesId, null);
      return null;
    }
    try {
      const d = detailData || await tmdb(`/tv/${seriesId}`);
      const today = todayLocal();
      for (const season of (d.seasons || []).filter((x) => x.season_number > 0)) {
        const cacheKey = seriesId + "-" + season.season_number;
        let eps = seasonCacheRef.current[cacheKey];
        if (!eps) {
          const sd = await tmdb(`/tv/${seriesId}/season/${season.season_number}`);
          eps = sd.episodes || [];
          seasonCacheRef.current[cacheKey] = eps;
        }
        for (const ep of eps) {
          if (ep.air_date && ep.air_date > today) continue;
          const eid = `ep-${seriesId}-${ep.season_number}-${ep.episode_number}`;
          if (!myStateRef.current[eid]?.watched) {
            const value = { season: ep.season_number, episode: ep.episode_number,
              name: ep.name || "", done };
            updateNextEpisode(seriesId, value);
            return value;
          }
        }
      }
    } catch (e) {}
    return cached || null;
  }
  async function loadCalendar(force) {
    // Metadados das séries (status, temporadas, lançados): persistidos no
    // aparelho e atualizados em lotes. Prioridade para séries COM
    // episódios marcados (são elas que inflam contagem/classificação).
    // Antes: buscava 292 séries + temporadas de cada uma em sequência,
    // sem persistir — nunca terminava e a contagem ficava sem validação.
    if (calendarLoadingRef.current) return;
    if (!force && Date.now() - calendarAtRef.current < 5 * 60 * 1000 &&
        Object.keys(releasedInfoRef.current).length) return;
    const tvsAll = libraryTitles().filter(x=>x.media_type==="tv");
    if (!tvsAll.length) return;
    calendarLoadingRef.current = true;
    calendarAtRef.current = Date.now();
    try {
      const withEps = new Set();
      for (const k of Object.keys(myStateRef.current)) {
        const m = k.match(/^ep-(\d+)-/);
        if (m) withEps.add(m[1]);
      }
      const tvs = [...tvsAll].sort((a, b) =>
        (withEps.has(String(b.id)) ? 1 : 0) - (withEps.has(String(a.id)) ? 1 : 0));
      const out = [];
      for (let i = 0; i < tvs.length; i += 16) {
        const infoBatch = {};
        await Promise.all(tvs.slice(i, i + 16).map(async (x) => {
          try { const d = await tmdb(`/tv/${x.id}`);
            const last = d.last_episode_to_air;
            const next = d.next_episode_to_air;
            const fullSeasonsBefore = (seasonNumber) => (d.seasons || [])
              .filter((sn) => sn.season_number > 0 && sn.season_number < seasonNumber)
              .reduce((acc, sn) => acc + (sn.episode_count || 0), 0);
            let releasedCount = 0;
            if (last && last.season_number > 0) {
              releasedCount = fullSeasonsBefore(last.season_number) + (last.episode_number || 0);
            } else if (next && next.season_number > 0) {
              releasedCount = fullSeasonsBefore(next.season_number) + Math.max(0, (next.episode_number || 1) - 1);
            } else if (d.status === "Ended" || d.status === "Canceled") {
              releasedCount = d.number_of_episodes || 0;
            }
            infoBatch[x.id] = { released: releasedCount > 0, releasedCount,
              total: d.number_of_episodes || 0, last, next, status: d.status || "",
              seasons: (d.seasons || []).filter((sn) => sn.season_number > 0)
                .map((sn) => ({ n: sn.season_number, count: sn.episode_count || 0,
                  air: sn.air_date || "" })) };
            if (next) {
              const seasonInfo = (d.seasons || []).find((sn) => sn.season_number === next.season_number);
              const isFinale = next.episode_type === "finale" ||
                (seasonInfo && seasonInfo.episode_count > 0 && next.episode_number >= seasonInfo.episode_count);
              out.push({ id: x.id, media_type: "tv", title: d.name, poster_path: d.poster_path,
                season_number: next.season_number, episode_number: next.episode_number,
                air_date: next.air_date, ep: next, ep_name: next.name || "", finale: !!isFinale });
            }
          } catch(e) {}
        }));
        if (Object.keys(infoBatch).length) {
          releasedInfoRef.current = { ...releasedInfoRef.current, ...infoBatch };
          setReleasedInfo(releasedInfoRef.current);
          AsyncStorage.setItem("binge_released_info",
            JSON.stringify(releasedInfoRef.current)).catch(() => {});
          prunePhantomEpisodes(infoBatch);
        }
      }
      // Próximo episódio só para quem está no Assistindo (começou e tem
      // lançado pendente) — não para a biblioteca inteira.
      const candidates = tvsAll.filter((x) => {
        const info = releasedInfoRef.current[x.id];
        return info && info.releasedCount > 0 &&
          epIndex.started.has(String(x.id)) &&
          watchedEpisodeCount(x.id) < info.releasedCount;
      }).slice(0, 40);
      for (let i = 0; i < candidates.length; i += 8) {
        await Promise.all(candidates.slice(i, i + 8).map((x) =>
          resolveNextEpisode(x.id, null,
            releasedInfoRef.current[x.id].releasedCount).catch(() => {})));
      }
      const today = todayLocal();
      const movies = libraryTitles().filter(x=>x.media_type==="movie" &&
        !(myStateRef.current["movie-"+x.id] || {}).watched);
      for (let i = 0; i < movies.length; i += 16) {
        await Promise.all(movies.slice(i, i + 16).map(async (x) => {
          try { const d = await tmdb(`/movie/${x.id}`);
            if (d.release_date && d.release_date >= today) {
              out.push({ id: x.id, media_type: "movie", title: d.title || x.title,
                poster_path: d.poster_path || x.poster_path, air_date: d.release_date,
                ep_name: "Estreia do filme", finale: false });
            }
          } catch(e) {}
        }));
      }
      setCalendar(out.sort((a,b)=>String(a.air_date).localeCompare(String(b.air_date))));
    } finally { calendarLoadingRef.current = false; }
  }
  async function resolveAwardItem(title) {
    const clean = title.replace(/🏆/g,"").trim();
    if (awardMedia[clean]) return awardMedia[clean];
    const norm = (t) => String(t || "").normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
    const pickBest = (list, wanted) => {
      const nw = norm(wanted);
      const scored = (list || []).map((x) => {
        const titles = [x.title, x.name, x.original_title, x.original_name].map(norm);
        let sc = Math.min(x.popularity || 0, 100);
        if (titles.some((t) => t === nw)) sc += 1000;
        else if (titles.some((t) => t.startsWith(nw))) sc += 400;
        else if (titles.some((t) => t.includes(nw))) sc += 150;
        if (x.poster_path || x.profile_path) sc += 30;
        return { x, sc };
      }).sort((a, b) => b.sc - a.sc);
      const best = scored[0];
      // Sem correspondência decente, melhor "sem página" que pôster errado.
      return best && best.sc >= 400 ? best.x : null;
    };
    const saveHit = (hit) => {
      setAwardMedia((m) => {
        const next = { ...m, [clean]: hit };
        AsyncStorage.setItem("binge_award_media", JSON.stringify(next)).catch(() => {});
        return next;
      });
      return hit;
    };
    try {
      if (clean.includes(" — ")) {
        const [person, work] = clean.split(" — ").map((t) => t.trim());
        const [rp, rm] = await Promise.all([
          tmdb(`/search/person?query=${encodeURIComponent(person)}`).catch(() => ({ results: [] })),
          tmdb(`/search/movie?query=${encodeURIComponent(work)}`).catch(() => ({ results: [] })),
        ]);
        const hitP = pickBest(rp.results, person);
        const hitM = pickBest(rm.results, work);
        // Foto da pessoa; tocar abre a filmografia dela.
        const hit = hitP
          ? { ...hitP, media_type: "person", img: hitP.profile_path || hitM?.poster_path }
          : hitM ? { ...hitM, media_type: "movie", img: hitM.poster_path } : null;
        if (hit) return saveHit(hit);
      } else {
        const enc = encodeURIComponent(clean);
        const [mv, tv, mvEn, tvEn] = await Promise.all([
          tmdb(`/search/movie?query=${enc}`).catch(() => ({ results: [] })),
          tmdb(`/search/tv?query=${enc}`).catch(() => ({ results: [] })),
          tmdb(`/search/movie?query=${enc}`, "en-US").catch(() => ({ results: [] })),
          tmdb(`/search/tv?query=${enc}`, "en-US").catch(() => ({ results: [] })),
        ]);
        const candidates = [
          ...(mv.results || []).map((x) => ({ ...x, media_type: "movie" })),
          ...(tv.results || []).map((x) => ({ ...x, media_type: "tv" })),
          ...(mvEn.results || []).map((x) => ({ ...x, media_type: "movie" })),
          ...(tvEn.results || []).map((x) => ({ ...x, media_type: "tv" })),
        ];
        const seen = new Map();
        candidates.forEach((x) => { const k = x.media_type + "-" + x.id; if (!seen.has(k)) seen.set(k, x); });
        const hit = pickBest([...seen.values()], clean);
        if (hit) return saveHit({ ...hit, img: hit.poster_path });
      }
    } catch (e) {}
    return null;
  }
  // Marca o próximo episódio lançado ainda não assistido. Efeito curto
  // (~450ms, só transform/opacity no driver nativo), estado aplicado na
  // hora e sync em segundo plano — nada de tela travada esperando.
  async function markNextEpisode(series) {
    if (marking) return;
    const doneBefore = watchedEpisodeCount(series.id);
    const total = releasedInfo[series.id]?.releasedCount || doneBefore + 1;
    setMarking({ id: series.id, done: doneBefore + 1, total });
    sweepAnim.setValue(0); popAnim.setValue(0);
    if (prefs.animations) {
      Animated.timing(sweepAnim, { toValue: 1, duration: 450,
        easing: Easing.out(Easing.cubic), useNativeDriver: true }).start();
      Animated.spring(popAnim, { toValue: 1, friction: 6, tension: 140,
        useNativeDriver: true }).start();
    }
    const finishFx = () => setTimeout(() => setMarking(null),
      prefs.animations ? 460 : 0);
    setTimeout(() => setMarking((m) => (m && m.id === series.id ? null : m)), 3000);
    const applyMark = (ep, runtime) => {
      const eid = `ep-${series.id}-${ep.season_number}-${ep.episode_number}`;
      const base = myStateRef.current;
      if (base[eid]?.watched) { finishFx(); return false; }
      const next = { ...base,
        [eid]: { ...(base[eid] || {}), watched: true, runtime: runtime || 45 } };
      myStateRef.current = next;
      setMyState(next);
      AsyncStorage.setItem("binge_my_state", JSON.stringify(next)).catch(() => {});
      pushState(next);
      postActivity("watched", { ...series, media_type: "tv" },
        { season: ep.season_number, episode: ep.episode_number,
          ep_name: ep.name || nextEpRef.current[series.id]?.name || "" });
      // Próximo episódio na hora (T/E no card), sem recarregar tudo:
      // mesmo temporada se houver, senão o primeiro da próxima.
      const doneNow = doneBefore + 1;
      if (doneNow >= total) {
        updateNextEpisode(series.id, null);
      } else {
        const counts = seasonCountsFor(series.id) || {};
        const nextEp = counts[ep.season_number] &&
            ep.episode_number < counts[ep.season_number]
          ? { season: ep.season_number, episode: ep.episode_number + 1 }
          : { season: ep.season_number + 1, episode: 1 };
        updateNextEpisode(series.id,
          { ...nextEp, name: "", done: doneNow });
        // Nome do episódio em segundo plano, só desta série.
        resolveNextEpisode(series.id, null, total).catch(() => {});
      }
      finishFx();
      return true;
    };
    try {
      // Caminho rápido: o card já sabe qual é o próximo episódio.
      const known = nextEpRef.current[series.id];
      if (known && known.done === doneBefore &&
          !myStateRef.current[`ep-${series.id}-${known.season}-${known.episode}`]?.watched) {
        applyMark({ season_number: known.season, episode_number: known.episode },
          myStateRef.current[`ep-${series.id}-${known.season}-${known.episode}`]?.runtime || 45);
        return;
      }
      const d = await tmdb(`/tv/${series.id}`);
      const today = todayLocal();
      for (const season of (d.seasons || []).filter((x) => x.season_number > 0)) {
        const cacheKey = series.id + "-" + season.season_number;
        let eps = seasonCacheRef.current[cacheKey];
        if (!eps) {
          const sd = await tmdb(`/tv/${series.id}/season/${season.season_number}`);
          eps = sd.episodes || [];
          seasonCacheRef.current[cacheKey] = eps;
        }
        for (const ep of eps) {
          if (ep.air_date && ep.air_date > today) continue;
          const eid = `ep-${series.id}-${ep.season_number}-${ep.episode_number}`;
          if (!myStateRef.current[eid]?.watched) {
            applyMark(ep, ep.runtime || d.episode_run_time?.[0] || 45);
            return;
          }
        }
      }
      setMarking(null);
      Alert.alert("Tudo assistido 🎬",
        `Você já assistiu todos os episódios lançados de ${series.title || d.name}.`);
    } catch (e) {
      setMarking(null);
      Alert.alert("Não consegui marcar", "Confira sua conexão e tente de novo.");
    }
  }
  // Página da coleção: o proxy não libera /collection, então buscamos os
  // filmes pelo nome e confirmamos pelo belongs_to_collection de cada um.
  async function openCollection(col) {
    pushFrame(); clearOverlays();
    setCollectionDetail({ ...col, loading: true, parts: [] });
    try {
      const base = String(col.name || "").replace(/\s*[-–]\s*(Coleção|Collection).*$/i, "").trim();
      const enc = encodeURIComponent(base);
      const [pt, en] = await Promise.all([
        tmdb(`/search/movie?query=${enc}`).catch(() => ({ results: [] })),
        tmdb(`/search/movie?query=${enc}`, "en-US").catch(() => ({ results: [] })),
      ]);
      const seen = new Map();
      [...(pt.results || []), ...(en.results || [])].forEach((x) => {
        if (!seen.has(x.id)) seen.set(x.id, x);
      });
      const parts = [];
      for (const cand of [...seen.values()].slice(0, 14)) {
        try {
          const d = await tmdb(`/movie/${cand.id}`);
          if (d.belongs_to_collection?.id === col.id) {
            parts.push({ ...d, media_type: "movie" });
          }
        } catch (e) {}
      }
      parts.sort((a, b) => String(a.release_date || "").localeCompare(String(b.release_date || "")));
      setCollectionDetail({ ...col, loading: false, parts });
    } catch (e) {
      setCollectionDetail({ ...col, loading: false, parts: [] });
    }
  }
  // Compartilha a imagem de verdade (arquivo), para o Instagram oferecer
  // story/feed; sem o módulo nativo, cai para a folha padrão com o link.
  async function shareImageFile(imgPath, message) {
    const url = `https://image.tmdb.org/t/p/w780${imgPath}`;
    try {
      if (Sharing && FileSystem?.downloadAsync && await Sharing.isAvailableAsync()) {
        const target = (FileSystem.cacheDirectory || "") + "binge-theory-cartao.jpg";
        const dl = await FileSystem.downloadAsync(url, target);
        await Sharing.shareAsync(dl.uri, { mimeType: "image/jpeg",
          dialogTitle: "Compartilhar no Binge Theory" });
        return;
      }
    } catch (e) {}
    Share.share({ message, url });
  }
  function shareOnX(text) {
    Linking.openURL("https://x.com/intent/post?text=" + encodeURIComponent(text))
      .catch(() => Alert.alert("X", "Não consegui abrir o X neste aparelho."));
  }
  // Foto de perfil da galeria; tenta subir para a conta (bucket avatars) e,
  // se o storage ainda não existir, mantém no aparelho sem quebrar nada.
  async function pickProfilePhoto() {
    try {
      if (!ImagePicker) {
        Alert.alert("Foto de perfil",
          "O seletor de fotos não carregou nesta versão. Atualize o app pelo TestFlight e tente de novo.");
        return;
      }
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        Alert.alert("Permissão negada",
          "Ative o acesso às fotos em Ajustes → Binge Theory → Fotos para escolher sua foto de perfil.");
        return;
      }
      const res = await ImagePicker.launchImageLibraryAsync({
        mediaTypes: ["images"], allowsEditing: true, aspect: [1, 1], quality: 0.7,
      });
      if (res.canceled || !res.assets?.[0]?.uri) return;
      const uri = res.assets[0].uri;
      await saveProfile({ photo: uri });
      let synced = false;
      if (session?.access_token && sbKey) {
        try {
          const blob = await (await fetch(uri)).blob();
          const path = `${session.user.id}.jpg`;
          const up = await fetch(`${sbUrl}/storage/v1/object/avatars/${path}`, {
            method: "POST",
            headers: { apikey: sbKey, Authorization: `Bearer ${session.access_token}`,
              "Content-Type": "image/jpeg", "x-upsert": "true" },
            body: blob,
          });
          if (up.ok) {
            const publicUrl = `${sbUrl}/storage/v1/object/public/avatars/${path}?v=${Date.now()}`;
            await saveProfile({ photo: publicUrl });
            await fetch(`${sbUrl}/rest/v1/profiles?id=eq.${session.user.id}`, {
              method: "PATCH", headers: sbHeaders(),
              body: JSON.stringify({ avatar_url: publicUrl }) }).catch(() => {});
            synced = true;
          }
        } catch (e) {}
      }
      Alert.alert("Foto de perfil atualizada 📷",
        synced ? "Sua foto já aparece no perfil e está salva na sua conta."
          : "Sua foto já aparece no perfil neste aparelho. Para sincronizar na conta, o passo do SQL da foto precisa estar rodado no Supabase.");
    } catch (e) {
      Alert.alert("Não consegui trocar a foto",
        "Algo falhou ao abrir a galeria. Tente de novo; se repetir, me mande print desta mensagem: " +
        (e?.message || "erro desconhecido"));
    }
  }
  async function loadFollowCounts() {
    if (!sbKey || !session?.user?.id) {
      setFollowCounts({ seguindo: following.length, seguidores: 0 });
      return;
    }
    try {
      const h = { apikey: sbKey, Authorization: `Bearer ${session.access_token}`,
        Prefer: "count=exact", Range: "0-0" };
      const [r1, r2] = await Promise.all([
        fetch(`${sbUrl}/rest/v1/follows?select=following_id&follower_id=eq.${session.user.id}`, { headers: h }),
        fetch(`${sbUrl}/rest/v1/follows?select=follower_id&following_id=eq.${session.user.id}`, { headers: h }),
      ]);
      const total = (r) => {
        const cr = r.headers.get("content-range") || "";
        const n = parseInt(cr.split("/")[1], 10);
        return Number.isFinite(n) ? n : 0;
      };
      setFollowCounts({ seguindo: total(r1), seguidores: total(r2) });
    } catch (err) {}
  }
  useEffect(() => { loadFollowCounts(); }, [session?.user?.id, following.length]);
  // Quem eu sigo vem do banco (follows), não só do aparelho: mescla os
  // dois lados e sobe o que só existia localmente.
  useEffect(() => {
    if (!session?.user?.id || !sbKey) return;
    (async () => {
      try {
        const r = await fetch(
          `${sbUrl}/rest/v1/follows?select=following_id&follower_id=eq.${session.user.id}`,
          { headers: { apikey: sbKey, Authorization: `Bearer ${session.access_token}` } });
        const rows = await r.json();
        if (!Array.isArray(rows)) return;
        // Servidor é a fonte da verdade: deixar de seguir em outro
        // aparelho não é desfeito por lista local antiga.
        const remote = rows.map((x) => x.following_id);
        setFollowing(remote);
        await AsyncStorage.setItem("binge_following", JSON.stringify(remote));
        loadFollowCounts();
      } catch (e) {}
    })();
  }, [session?.user?.id]);
  useEffect(() => { if (session?.user?.id) loadModeration(); }, [session?.user?.id]);
  const metaTried = useRef(new Set());
  useEffect(() => {
    if (tab !== "Perfil" && tab !== "Hoje") return;
    const missing = Object.entries(myStateRef.current).filter(([k, v]) =>
      /^(movie|tv)-\d+$/.test(k) && !v.meta?.poster_path &&
      (v.watched || v.liked || v.favorite || v.rating) && !metaTried.current.has(k));
    if (!missing.length) return;
    missing.forEach(([k]) => metaTried.current.add(k));
    (async () => {
      const next = { ...myStateRef.current };
      let changed = false;
      for (const [k, v] of missing) {
        const [type, id] = k.split("-");
        try {
          const d = await tmdb(`/${type}/${id}`);
          next[k] = { ...v, meta: { id: Number(id), media_type: type,
            title: d.title || d.name, poster_path: d.poster_path,
            vote_average: d.vote_average || 0 } };
          changed = true;
        } catch (e) {}
      }
      if (changed) {
        myStateRef.current = next;
        setMyState(next);
        AsyncStorage.setItem("binge_my_state", JSON.stringify(next)).catch(() => {});
        pushState(next);
      }
    })();
  }, [tab]);
  useEffect(() => {
    if (tab === "Social") { loadFeed(); loadPeople(); loadPublicLists(); }
    if (tab === "Hoje") loadCalendar();
    if (tab === "Perfil") { loadCalendar(); loadTitleMeta(); }
    if (tab === "Buscar") loadCuratedPreviews();
  }, [tab]);
  useEffect(() => {
    setEpComments([]); setRevealedEp({});
    if (!episodeDetail || !sbKey) return;
    const { series, ep } = episodeDetail;
    fetch(`${sbUrl}/rest/v1/comments?tmdb_id=eq.${series.id}&media_type=eq.tv&season=eq.${ep.season_number}&episode=eq.${ep.episode_number}&select=id,user_id,body,spoiler,created_at&order=created_at.desc&limit=50`,
      { headers: { apikey: sbKey, Authorization: `Bearer ${session?.access_token || sbKey}` } })
      .then((r) => r.json()).then((d) => { if (Array.isArray(d)) setEpComments(d); }).catch(() => {});
  }, [episodeDetail]);
  useEffect(() => {
    if (!ScreenCapture) return;
    const sub = ScreenCapture.addScreenshotListener(() => {
      if (detail && !detail.person) setShareCard(detail);
    });
    return () => sub && sub.remove && sub.remove();
  }, [detail]);
  async function ativarNotificacoes() {
    if (!Notifications) {
      Alert.alert("Notificações", "Push de verdade só no app instalável. No Expo Go os avisos ficam dentro do Perfil.");
      return false;
    }
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== "granted") {
      Alert.alert("Notificações", "Permissão negada. Ative nas definições do iPhone para receber avisos de episódios.");
      return false;
    }
    await Notifications.cancelAllScheduledNotificationsAsync();
    let n = 0;
    for (const c of calendar) {
      const when = new Date(c.air_date + "T09:00:00");
      if (when > new Date()) {
        await Notifications.scheduleNotificationAsync({
          content: { title: "Novo episódio hoje 🎬",
            body: `${c.title} T${c.season_number}E${c.episode_number} já saiu.` },
          trigger: { type: "date", date: when },
        });
        n++;
      }
    }
    Alert.alert("Notificações ativadas", n
      ? `${n} aviso(s) agendado(s) para os próximos episódios das suas séries.`
      : "Permissão dada. Assim que houver episódio novo das suas séries, o aviso é agendado aqui.");
    return true;
  }

  // Reagenda avisos quando o calendário muda (série nova, data nova).
  useEffect(() => {
    if (!prefs.notifications || !Notifications || !calendar.length) return;
    (async () => {
      try {
        const perm = await Notifications.getPermissionsAsync();
        if (perm.status !== "granted") return;
        await Notifications.cancelAllScheduledNotificationsAsync();
        for (const c of calendar.slice(0, 40)) {
          if (!c.air_date) continue;
          const when = new Date(c.air_date + "T09:00:00");
          if (when > new Date()) {
            await Notifications.scheduleNotificationAsync({
              content: { title: c.media_type === "movie"
                  ? "Estreia hoje 🎬" : "Novo episódio hoje 🎬",
                body: c.media_type === "movie"
                  ? `${c.title} estreia hoje nos cinemas.`
                  : `${c.title} T${c.season_number}E${c.episode_number} já saiu.` },
              trigger: { type: "date", date: when } });
          }
        }
      } catch (e) {}
    })();
  }, [prefs.notifications, calendar]);
  // Metadados (gêneros, ano, países, status, temporadas) dos títulos
  // assistidos, com cache no aparelho: alimentam as Conquistas sem
  // refazer pedidos a cada abertura.
  async function loadTitleMeta() {
    if (metaLoadingRef.current) return;
    metaLoadingRef.current = true;
    try {
      if (session?.access_token) {
        try {
          const r = await fetch(
            `${sbUrl}/rest/v1/comments?select=id&user_id=eq.${session.user.id}`,
            { headers: { apikey: sbKey,
                Authorization: `Bearer ${session.access_token}`,
                Prefer: "count=exact", Range: "0-0" } });
          const n = parseInt((r.headers.get("content-range") || "").split("/")[1], 10);
          if (Number.isFinite(n)) setServerComments(n);
        } catch (e) {}
      }
      const wanted = new Map();
      for (const [k, v] of Object.entries(myStateRef.current)) {
        const m = k.match(/^(movie|tv)-(\d+)$/);
        if (m && v.watched) wanted.set(k, { type: m[1], id: Number(m[2]) });
        const e = k.match(/^ep-(\d+)-\d+-\d+$/);
        if (e && v.watched) wanted.set("tv-" + e[1], { type: "tv", id: Number(e[1]) });
      }
      const missing = [...wanted.entries()]
        .filter(([k]) => !titleMetaRef.current[k])
        .map(([k, v]) => ({ key: k, ...v }));
      for (let i = 0; i < missing.length; i += 8) {
        const batch = missing.slice(i, i + 8);
        const found = {};
        await Promise.all(batch.map(async (t) => {
          try {
            const d = await tmdb(`/${t.type}/${t.id}`);
            found[t.key] = {
              genres: (d.genres || []).map((g) => g.name),
              year: Number(String(d.release_date || d.first_air_date || "").slice(0, 4)) || 0,
              countries: [...new Set([...(d.origin_country || []),
                ...(d.production_countries || []).map((c) => c.iso_3166_1)])],
              status: d.status || "", totalEps: d.number_of_episodes || 0,
              runtime: d.runtime || d.episode_run_time?.[0] || 0,
              seasons: (d.seasons || []).filter((sn) => sn.season_number > 0)
                .map((sn) => ({ n: sn.season_number, count: sn.episode_count || 0,
                  air: sn.air_date || "" })) };
          } catch (e) {}
        }));
        if (Object.keys(found).length) {
          titleMetaRef.current = { ...titleMetaRef.current, ...found };
          setTitleMeta(titleMetaRef.current);
          AsyncStorage.setItem("binge_title_meta",
            JSON.stringify(titleMetaRef.current)).catch(() => {});
        }
      }
    } finally { metaLoadingRef.current = false; }
  }
  // Números reais que alimentam as Conquistas.
  function achievementStats() {
    const entries = Object.entries(myState);
    const epWatched = validEpisodeEntries(myState);
    const movieWatched = entries.filter(([k, v]) => k.startsWith("movie-") && v.watched);
    const epSeries = new Set(epWatched.map(([k]) => k.split("-")[1]));
    const seriesWhole = entries.filter(([k, v]) => k.startsWith("tv-") && v.watched &&
      !epSeries.has(k.slice(3)));
    const xp = epWatched.length * 10 + movieWatched.length * 25 +
      seriesWhole.length * 100;
    const wholeMinutes = seriesWhole.reduce((n, [k]) => {
      const meta = titleMeta[k];
      return n + (meta?.totalEps ? meta.totalEps * (meta.runtime || 45) : 0);
    }, 0);
    const minutes = movieWatched.reduce((n, [, v]) => n + (v.runtime || 110), 0) +
      epWatched.reduce((n, [, v]) => n + (v.runtime || 45), 0) + wholeMinutes;
    const watchedKeys = new Set([
      ...movieWatched.map(([k]) => k),
      ...[...epSeries].map((id) => "tv-" + id),
      ...seriesWhole.map(([k]) => k)]);
    const genres = new Set(), decades = new Set(), countries = new Set();
    let animation = 0, oldFilms = 0;
    watchedKeys.forEach((k) => {
      const meta = titleMeta[k];
      if (!meta) return;
      (meta.genres || []).forEach((g) => genres.add(g));
      if (meta.year) decades.add(Math.floor(meta.year / 10) * 10);
      (meta.countries || []).forEach((c) => countries.add(c));
      if ((meta.genres || []).some((g) => /anima/i.test(g))) animation += 1;
      if (k.startsWith("movie-") && meta.year && meta.year < 1970) oldFilms += 1;
    });
    const epBySeason = {};
    epWatched.forEach(([k]) => {
      const m = k.match(/^ep-(\d+)-(\d+)-\d+$/);
      if (!m || Number(m[2]) === 0) return;
      const key = m[1] + "-" + m[2];
      epBySeason[key] = (epBySeason[key] || 0) + 1;
    });
    const today = todayLocal();
    let seasons = 0, seriesDone = 0;
    watchedKeys.forEach((k) => {
      if (!k.startsWith("tv-")) return;
      const id = k.slice(3);
      const meta = titleMeta[k];
      const info = releasedInfo[id];
      const seasonList = meta?.seasons || info?.seasons || [];
      seasonList.forEach((sn) => {
        if (sn.count > 0 && (!sn.air || sn.air <= today) &&
            ((epBySeason[id + "-" + sn.n] || 0) >= sn.count ||
             myState[k]?.watched)) seasons += 1;
      });
      const status = meta?.status || info?.status || "";
      const totalEps = meta?.totalEps || info?.total || 0;
      const doneEps = epWatched.filter(([ek]) =>
        ek.startsWith("ep-" + id + "-")).length;
      if ((status === "Ended" || status === "Canceled") &&
          ((totalEps > 0 && doneEps >= totalEps) ||
           myState[k]?.watched)) seriesDone += 1;
    });
    const ratings = entries.filter(([, v]) => v.rating);
    return {
      episodes: epWatched.length, movies: movieWatched.length,
      hours: Math.floor(minutes / 60), seasons, seriesDone,
      ratings: ratings.length,
      comments: Math.max(serverComments,
        entries.reduce((n, [, v]) => n + ((v.comments || []).length), 0)),
      lists: lists.length, followers: followCounts.seguidores,
      following: followCounts.seguindo, genres: genres.size,
      decades: decades.size, countries: countries.size,
      level: levelFromXp(xp).level,
      favorites: entries.filter(([, v]) => isFavorite(v)).length,
      liked: entries.filter(([, v]) => v.liked).length,
      want: wantToWatchList().length,
      listItems: lists.reduce((n, l) => n + (l.items || []).length, 0),
      combo: genres.size + decades.size + countries.size,
      librarySize: libraryTitles().length,
      fiveStars: ratings.filter(([, v]) => v.rating >= 5).length,
      oneStars: ratings.filter(([, v]) => v.rating <= 0.5).length,
      oldFilms, animation,
      profileComplete: profile.photo && profile.bio && profile.instagram ? 1 : 0,
    };
  }
  async function loadPeople() {
    if (!sbKey) return;
    try {
      const h = { apikey: sbKey, Authorization: `Bearer ${session?.access_token || sbKey}` };
      let r = await fetch(`${sbUrl}/rest/v1/profiles?select=id,username,display_name,bio,instagram_handle,x_handle,bg_url,avatar_emoji,avatar_url&order=created_at.desc&limit=50`,
        { headers: h });
      let data = await r.json();
      if (!Array.isArray(data)) {
        r = await fetch(`${sbUrl}/rest/v1/profiles?select=id,username,display_name,bio,instagram_handle,x_handle,bg_url,avatar_emoji&limit=50`,
          { headers: h });
        data = await r.json();
      }
      if (Array.isArray(data)) setPeople(data.filter((u) => u.id !== session?.user?.id));
    } catch(e) {}
  }
  async function openUserProfile(u) {
    pushFrame(); clearOverlays();
    setVisitExpand(null);
    setVisitProfile({ ...u, loading: true, titles: [], seguindo: 0, seguidores: 0,
      lists: [], levelInfo: null, comments: 0, library: null });
    if (!sbKey) return;
    try {
      const h = { apikey: sbKey, Authorization: `Bearer ${session?.access_token || sbKey}` };
      const countH = { ...h, Prefer: "count=exact", Range: "0-0" };
      const [rT, r1, r2, rLists, rLevel, rComments, rLibrary] = await Promise.all([
        fetch(`${sbUrl}/rest/v1/activity?select=*&user_id=eq.${u.id}&order=created_at.desc&limit=60`, { headers: h }),
        fetch(`${sbUrl}/rest/v1/follows?select=following_id&follower_id=eq.${u.id}`, { headers: countH }),
        fetch(`${sbUrl}/rest/v1/follows?select=follower_id&following_id=eq.${u.id}`, { headers: countH }),
        fetch(`${sbUrl}/rest/v1/lists?select=id,name,user_id,created_at,list_items(tmdb_id,media_type)&user_id=eq.${u.id}&is_public=eq.true&order=created_at.desc`,
          { headers: h }).catch(() => null),
        fetch(`${sbUrl}/rest/v1/rpc/user_level_stats`, { method: "POST",
          headers: { ...h, "Content-Type": "application/json" },
          body: JSON.stringify({ uid: u.id }) }).catch(() => null),
        fetch(`${sbUrl}/rest/v1/comments?select=id&user_id=eq.${u.id}`,
          { headers: countH }).catch(() => null),
        fetch(`${sbUrl}/rest/v1/rpc/user_library_public`, { method: "POST",
          headers: { ...h, "Content-Type": "application/json" },
          body: JSON.stringify({ uid: u.id }) }).catch(() => null),
      ]);
      const acts = await rT.json();
      const total = (r) => {
        const n = parseInt((r.headers.get("content-range") || "").split("/")[1], 10);
        return Number.isFinite(n) ? n : 0;
      };
      let lists = [];
      try { const rows = rLists ? await rLists.json() : null;
        if (Array.isArray(rows)) lists = rows; } catch (e) {}
      // Capa de cada lista = pôster do primeiro título dela.
      await Promise.all(lists.slice(0, 10).map(async (l) => {
        const first = (l.list_items || [])[0];
        if (!first) return;
        try {
          const d = await tmdb(`/${first.media_type}/${first.tmdb_id}`);
          l.cover_poster = d.poster_path || null;
        } catch (e) {}
      }));
      let library = null;
      try {
        const rows = rLibrary && rLibrary.ok ? await rLibrary.json() : null;
        if (Array.isArray(rows) && rows.length) library = rows;
      } catch (e) {}
      // Nível: função user_level_stats no Supabase devolve só os totais
      // (episódios/filmes/séries) e o XP na mesma curva 1–100. Sem ela,
      // estima pela atividade pública e diz que é estimativa.
      let levelInfo = null;
      try {
        const stats = rLevel && rLevel.ok ? await rLevel.json() : null;
        const row = Array.isArray(stats) ? stats[0] : stats;
        if (row && typeof row.xp === "number") {
          levelInfo = { ...levelFromXp(row.xp), xp: row.xp,
            episodes: row.episodes || 0, movies: row.movies || 0,
            series: row.series || 0, exact: true };
        }
      } catch (e) {}
      if (!levelInfo) {
        try {
          const rAll = await fetch(
            `${sbUrl}/rest/v1/activity?select=kind,tmdb_id,media_type&user_id=eq.${u.id}&limit=1000`,
            { headers: h });
          const all = await rAll.json();
          const movies = new Set(), series = new Set();
          (Array.isArray(all) ? all : []).forEach((a) => {
            if (!a.tmdb_id) return;
            if (a.media_type === "movie") movies.add(a.tmdb_id);
            if (a.media_type === "tv") series.add(a.tmdb_id);
          });
          const xp = movies.size * 25 + series.size * 100;
          levelInfo = { ...levelFromXp(xp), xp, episodes: 0,
            movies: movies.size, series: series.size, exact: false };
        } catch (e) {}
      }
      setVisitProfile((prev) => prev && prev.id === u.id
        ? { ...u, loading: false, titles: Array.isArray(acts) ? acts : [],
            seguindo: total(r1), seguidores: total(r2), lists, levelInfo,
            comments: rComments ? total(rComments) : 0, library }
        : prev);
    } catch (err) {
      setVisitProfile((prev) => prev && prev.id === u.id
        ? { ...prev, loading: false } : prev);
    }
  }
  async function loadPublicLists() {
    setPublicLists([]);
    if (!sbKey) return;
    try {
      const h = { apikey: sbKey, Authorization: `Bearer ${session?.access_token || sbKey}` };
      const r = await fetch(
        `${sbUrl}/rest/v1/lists?select=id,name,user_id,created_at,list_items(tmdb_id,media_type)&is_public=eq.true&order=created_at.desc&limit=30`,
        { headers: h });
      const rows = await r.json();
      if (!Array.isArray(rows)) return;
      const ids = [...new Set(rows.map((x) => x.user_id))];
      let owners = {};
      if (ids.length) {
        const rp = await fetch(
          `${sbUrl}/rest/v1/profiles?select=id,username,display_name&id=in.(${ids.map((i) => `"${i}"`).join(",")})`,
          { headers: h });
        const ps = await rp.json();
        if (Array.isArray(ps)) ps.forEach((p) => { owners[p.id] = p; });
      }
      setPublicLists(rows.map((x) => ({ ...x, owner: owners[x.user_id] })));
    } catch (err) {}
  }
  async function openPublicList(l) {
    pushFrame(); clearOverlays();
    setOpenList({ ...l, items: [], loading: true });
    const items = [];
    for (const it of (l.list_items || []).slice(0, 40)) {
      try {
        const d = await tmdb(`/${it.media_type}/${it.tmdb_id}`);
        items.push({ id: it.tmdb_id, media_type: it.media_type,
          title: d.title || d.name, poster_path: d.poster_path,
          vote_average: d.vote_average });
      } catch (err) {}
    }
    setOpenList((prev) => prev && prev.id === l.id
      ? { ...l, items, loading: false } : prev);
  }
  async function toggleFollow(u) {
    if (!session?.access_token) {
      Alert.alert("Entre para seguir",
        "Seguir pessoas precisa de conta, para a rede ficar salva e os contadores baterem.",
        [{ text: "Agora não", style: "cancel" },
         { text: "Entrar", onPress: () => setShowLogin(true) }]);
      return;
    }
    const wasFollowing = following.includes(u.id);
    const next = wasFollowing
      ? following.filter((x) => x !== u.id) : [...following, u.id];
    const applyLocal = (list) => {
      setFollowing(list);
      AsyncStorage.setItem("binge_following", JSON.stringify(list)).catch(() => {});
      setVisitProfile((prev) => prev && prev.id === u.id
        ? { ...prev, seguidores: Math.max(0, (prev.seguidores || 0) +
            (list.includes(u.id) ? 1 : -1)) } : prev);
    };
    applyLocal(next);
    try {
      const r = wasFollowing
        ? await fetch(`${sbUrl}/rest/v1/follows?follower_id=eq.${session.user.id}&following_id=eq.${u.id}`,
            { method: "DELETE",
              headers: { apikey: sbKey, Authorization: `Bearer ${session.access_token}` } })
        : await fetch(`${sbUrl}/rest/v1/follows`, { method: "POST",
            headers: { apikey: sbKey, Authorization: `Bearer ${session.access_token}`,
              "Content-Type": "application/json", Prefer: "resolution=ignore-duplicates" },
            body: JSON.stringify({ follower_id: session.user.id, following_id: u.id }) });
      if (!r.ok) throw new Error("follows " + r.status);
      loadFollowCounts();
    } catch (err) {
      applyLocal(following);
      Alert.alert("Não consegui atualizar",
        "O seguir/deixar de seguir não foi confirmado no servidor. Confira a conexão e tente de novo.");
    }
  }
  async function postActivity(kind, item, extra={}) {
    if (!session?.access_token || !sbKey) return;
    try { await fetch(`${sbUrl}/rest/v1/activity`, { method: "POST",
      headers: { apikey: sbKey, Authorization: `Bearer ${session.access_token}`,
        "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: session.user.id, kind,
        tmdb_id: item.id, media_type: item.media_type,
        payload: { title: item.title || item.name, poster_path: item.poster_path, ...extra } }) });
    } catch(e) {}
  }
  async function loadFeed() {
    const ids = [...following, session?.user?.id].filter(Boolean);
    if (!ids.length) {
      setFeed([]);
      setFeedMsg("Entre na sua conta e siga pessoas para ver a atividade delas aqui.");
      return;
    }
    setFeedMsg("Carregando feed…");
    try {
      const h = { apikey: sbKey, Authorization: `Bearer ${session?.access_token || sbKey}` };
      const q = `&user_id=in.(${ids.map(i=>`"${i}"`).join(",")})`;
      const r = await fetch(`${sbUrl}/rest/v1/activity?select=*&order=created_at.desc&limit=50${q}`,
        { headers: h });
      const data = await r.json();
      if (!r.ok || !Array.isArray(data)) throw new Error("feed");
      // Autor de cada atividade (nome/@/foto) para o feed não ser anônimo.
      const authorIds = [...new Set(data.map((a) => a.user_id).filter(Boolean))];
      let authors = {};
      if (authorIds.length) {
        try {
          const rp = await fetch(
            `${sbUrl}/rest/v1/profiles?select=id,username,display_name,avatar_emoji,avatar_url&id=in.(${authorIds.map(i=>`"${i}"`).join(",")})`,
            { headers: h });
          const ps = await rp.json();
          if (Array.isArray(ps)) ps.forEach((pp) => { authors[pp.id] = pp; });
        } catch (e) {}
      }
      const withAuthors = data.map((a) => ({ ...a, author: authors[a.user_id] || null }));
      setFeed(withAuthors);
      setFeedMsg(withAuthors.length
        ? `Feed atualizado · ${withAuthors.length} atividades`
        : "Feed vazio por enquanto — marque um título como assistido logado.");
    } catch(e) {
      setFeedMsg("Não consegui carregar o feed. Confira a conexão e toque em Atualizar.");
    }
  }
  async function createList() {
    if (!newList.trim()) { Alert.alert("Nome da lista", "Escreva um nome para a lista primeiro."); return; }
    if (lists.some((l) => l.name.toLowerCase() === newList.trim().toLowerCase())) {
      Alert.alert("Lista já existe", "Você já tem uma lista com esse nome."); return;
    }
    const next = [...lists, { name: newList.trim(), items: [] }];
    setLists(next); setNewList("");
    postActivity("list", { id: null, media_type: null, title: newList.trim() },
      { list_name: newList.trim() });
    await AsyncStorage.setItem("binge_lists", JSON.stringify(next));
    pushLists(next);
  }
  async function saveProfile(patch) {
    const next = { ...(profileRef.current || profile), ...patch };
    profileRef.current = next;
    setProfile(next);
    AsyncStorage.setItem("binge_profile", JSON.stringify(next)).catch(() => {});
    // Debounce: digitar nome/bio não dispara um PATCH por tecla.
    if (profilePushTimer.current) clearTimeout(profilePushTimer.current);
    profilePushTimer.current = setTimeout(() => pushProfile(profileRef.current), 900);
  }
  // Episódios de uma temporada (carrega do TMDB se ainda não estiverem aqui).
  async function loadSeasonEpisodes(seriesId, seasonNumber) {
    // A lista "episodes" é da série aberta; sem conferir a série, marcar
    // temporada gravava episódios de outra série sob este id (fantasmas
    // que inflavam a contagem). Cache por série+temporada resolve.
    const cacheKey = seriesId + "-" + seasonNumber;
    const cached = seasonCacheRef.current[cacheKey];
    if (cached && cached.length) return cached;
    const have = detail && Number(detail.id) === Number(seriesId)
      ? episodes.filter((ep) => ep.season_number === seasonNumber) : [];
    if (have.length) return have;
    setSeasonLoading(seasonNumber);
    try {
      const sd = await tmdb(`/tv/${seriesId}/season/${seasonNumber}`);
      const eps = sd.episodes || [];
      seasonCacheRef.current[cacheKey] = eps;
      if (detail && Number(detail.id) === Number(seriesId)) {
        setEpisodes((prev) => {
          const keys = new Set(prev.map((e) => e.season_number + "-" + e.episode_number));
          return [...prev, ...eps.filter((e) => !keys.has(e.season_number + "-" + e.episode_number))];
        });
      }
      return eps;
    } catch (e) { return []; }
    finally { setSeasonLoading(null); }
  }
  // Marcar/desmarcar a temporada inteira de uma vez (só episódios já
  // lançados), com sincronização. Desmarcar pede confirmação.
  async function toggleSeasonWatched(season) {
    if (!detail || detail.media_type !== "tv") return;
    const eps = await loadSeasonEpisodes(detail.id, season.season_number);
    const today = todayLocal();
    const released = eps.filter((ep) => !ep.air_date || ep.air_date <= today);
    if (!released.length) {
      Alert.alert("Nada para marcar",
        `A temporada ${season.season_number} ainda não tem episódios lançados.`);
      return;
    }
    const base = myStateRef.current;
    const complete = released.every((ep) =>
      base[`ep-${detail.id}-${ep.season_number}-${ep.episode_number}`]?.watched);
    const apply = async () => {
      const next = { ...myStateRef.current };
      released.forEach((ep) => {
        const k = `ep-${detail.id}-${ep.season_number}-${ep.episode_number}`;
        next[k] = { ...(next[k] || {}), watched: !complete,
          runtime: ep.runtime || detail.episode_run_time?.[0] || 45 };
      });
      // A série entra na biblioteca/Assistindo mesmo sem Quero ver.
      const sk = "tv-" + detail.id;
      next[sk] = { ...(next[sk] || {}), tracked: true,
        meta: { id: detail.id, media_type: "tv",
          title: detail.name || detail.title, poster_path: detail.poster_path,
          vote_average: detail.vote_average || 0 } };
      myStateRef.current = next;
      setMyState(next);
      updateNextEpisode(detail.id, null);
      await AsyncStorage.setItem("binge_my_state", JSON.stringify(next));
      pushState(next);
    };
    if (complete) {
      Alert.alert(`Desmarcar a temporada ${season.season_number}?`,
        `Os ${released.length} episódio(s) lançados voltam a ficar como não assistidos.`,
        [{ text: "Cancelar", style: "cancel" },
         { text: "Desmarcar", style: "destructive", onPress: apply }]);
    } else apply();
  }
  async function openDetail(item) {
    const seq = ++detailSeqRef.current;
    setLoading(true);
    // Guarda a página atual; só entra na pilha quando o título carrega
    // (se falhar, continua onde estava, ex.: no Ver todos).
    const frame = captureFrame();
    const hasOverlay = frame.detail || frame.sectionPage || frame.episodeDetail ||
      frame.visitProfile || frame.openList || frame.collectionDetail;
    const commit = (newDetail) => {
      if (seq !== detailSeqRef.current) return;
      if (hasOverlay) { navStackRef.current.push(frame); clearOverlays(); }
      setEpisodes([]);
      setRevealed({}); setSpoilerOn(false);
      setDetail(newDetail);
    };
    try {
    if (item.media_type === "person") {
      const [d, cc] = await Promise.all([
        tmdb(`/person/${item.id}`),
        tmdb(`/person/${item.id}/combined_credits`).catch(() => ({ cast: [], crew: [] }))]);
      const credits = [...(cc.cast || []),
        ...(cc.crew || []).filter((c) => ["Director", "Writer", "Creator"].includes(c.job))];
      const seen = new Map();
      credits.forEach((c) => { const k = c.media_type + "-" + c.id; if (!seen.has(k)) seen.set(k, c); });
      const sorted = [...seen.values()].sort((a, b) =>
        String(b.release_date || b.first_air_date || "").localeCompare(
          String(a.release_date || a.first_air_date || "")));
      commit({ person: true, ...d, credits: sorted.slice(0, 30) });
      return;
    }
    const type = item.media_type;
    const otherType = type === "tv" ? "movie" : "tv";
    const [d, credits, providers, videos, similar, recommended, images] = await Promise.all([
      tmdb(`/${type}/${item.id}?append_to_response=keywords,release_dates`),
      tmdb(`/${type}/${item.id}/credits`).catch(() => ({ cast: [], crew: [] })),
      tmdb(`/${type}/${item.id}/watch/providers`).catch(() => ({ results: {} })),
      tmdb(`/${type}/${item.id}/videos`).catch(() => ({ results: [] })),
      tmdb(`/${type}/${item.id}/similar`).catch(() => ({ results: [] })),
      tmdb(`/${type}/${item.id}/recommendations`).catch(() => ({ results: [] })),
      tmdb(`/${type}/${item.id}/images?include_image_language=pt,en,null`).catch(() => ({ backdrops: [], posters: [] })),
    ]);
    // Semelhantes de verdade: além de similar/recommendations, busca por
    // keywords do título (ex.: MCU, super-herói, baseado em quadrinhos),
    // pela companhia (ex.: Marvel Studios) e pontua por franquia/keyword
    // em comum + gênero + popularidade + nota + recência. Ruído (sem
    // pôster, sem votos, infantil/reality quando o título não é, anime
    // quando o título não é animação, não lançado) fica de fora ou perde
    // muitos pontos — Loki puxa Marvel/super-heróis, não Henry Danger.
    const keywords = d.keywords?.keywords || d.keywords?.results || [];
    const franchiseRe = /marvel|dc comics|superhero|super hero|based on comic|multiverse|star wars|wizarding|middle-earth|spy|heist/i;
    const rankedKeywords = [...keywords].sort((a, b) =>
      (franchiseRe.test(b.name) ? 1 : 0) - (franchiseRe.test(a.name) ? 1 : 0));
    const topKeywords = rankedKeywords.slice(0, 3);
    const companies = (d.production_companies || []).slice(0, 2);
    const discoverCalls = [];
    topKeywords.forEach((k) => {
      discoverCalls.push({ tag: "kw", keyword: k,
        promise: tmdb(`/discover/${type}?with_keywords=${k.id}&sort_by=popularity.desc`)
          .catch(() => ({ results: [] })) });
      if (franchiseRe.test(k.name)) {
        discoverCalls.push({ tag: "kw", keyword: k, other: true,
          promise: tmdb(`/discover/${otherType}?with_keywords=${k.id}&sort_by=popularity.desc`)
            .catch(() => ({ results: [] })) });
      }
    });
    companies.forEach((c) => {
      discoverCalls.push({ tag: "company", company: c,
        promise: tmdb(`/discover/${type}?with_companies=${c.id}&sort_by=popularity.desc`)
          .catch(() => ({ results: [] })) });
      discoverCalls.push({ tag: "company", company: c, other: true,
        promise: tmdb(`/discover/${otherType}?with_companies=${c.id}&sort_by=popularity.desc`)
          .catch(() => ({ results: [] })) });
    });
    const discovered = await Promise.all(discoverCalls.map((c) => c.promise));
    const pool = new Map();
    const addCandidate = (x, mediaType, points) => {
      if (!x || !x.poster_path || (x.vote_average || 0) <= 0) return;
      if (mediaType === type && x.id === item.id) return;
      const k = mediaType + "-" + x.id;
      const prev = pool.get(k);
      if (prev) prev.bonus += points;
      else pool.set(k, { ...x, media_type: mediaType, bonus: points });
    };
    (recommended.results || []).forEach((x) => addCandidate(x, type, 34));
    (similar.results || []).forEach((x) => addCandidate(x, type, 18));
    discovered.forEach((res, i) => {
      const call = discoverCalls[i];
      const mediaType = call.other ? otherType : type;
      const points = call.tag === "company" ? 42
        : franchiseRe.test(call.keyword.name) ? 40 : 20;
      (res.results || []).forEach((x) => addCandidate(x, mediaType, points));
    });
    const genreIds = new Set((d.genres || []).map((g) => g.id));
    const sourceIsAnimation = genreIds.has(16);
    const sourceIsKids = genreIds.has(10762) || genreIds.has(10751);
    const todayStr = todayLocal();
    const similarScore = (x) => {
      const shared = (x.genre_ids || []).filter((g) => genreIds.has(g)).length;
      const date = x.release_date || x.first_air_date || "";
      const ageDays = date
        ? (Date.now() - new Date(date + "T00:00:00").getTime()) / 864e5 : 9999;
      const recency = ageDays < 0 ? -60
        : ageDays < 730 ? 12 : ageDays < 1825 ? 8 : ageDays < 3650 ? 4 : 0;
      let score = x.bonus + (x.media_type === type ? 22 : 0) +
        Math.min(30, shared * 10) +
        Math.min(35, Math.log10((x.popularity || 0) + 1) * 14) +
        (x.vote_average || 0) * ((x.vote_count || 0) >= 50 ? 3 : 1) + recency;
      if (x.original_language && x.original_language === d.original_language) score += 8;
      if (!["en","pt","es","fr","de","it","ja","ko"].includes(x.original_language || "")) score -= 14;
      const g = x.genre_ids || [];
      if (!sourceIsAnimation && g.includes(16)) score -= 26;
      if (!sourceIsKids && (g.includes(10762) || g.includes(10751))) score -= 34;
      if (g.includes(10764) || g.includes(10763) || g.includes(10767)) score -= 50;
      if ((x.vote_count || 0) < 20) score -= 16;
      return score;
    };
    const similarRanked = [...pool.values()]
      .filter((x) => {
        const date = x.release_date || x.first_air_date || "";
        return !date || date <= todayStr;
      })
      .sort((a, b) => similarScore(b) - similarScore(a))
      .slice(0, 14)
      .map(({ bonus, ...x }) => x);
    const trailer = (videos.results || []).find((v) => v.site === "YouTube" && v.type === "Trailer")
      || (videos.results || []).find((v) => v.site === "YouTube" && v.type === "Teaser");
    // Onde assistir com logo do streaming; link do TMDB/JustWatch guardado
    // como reserva quando não há busca conhecida do provedor.
    const pt = (providers.results || {})[prefs.region] || {};
    const watchSeen = new Set();
    const watch = [];
    [["flatrate", "assinatura"], ["rent", "alugar"], ["buy", "comprar"]]
      .forEach(([kind, label]) => {
        (pt[kind] || []).forEach((pr) => {
          const k = pr.provider_id + "-" + kind;
          if (watchSeen.has(k)) return;
          watchSeen.add(k);
          watch.push({ id: pr.provider_id, name: pr.provider_name,
            logo: pr.logo_path, kind: label, link: pt.link || null });
        });
      });
    commit({ ...d, media_type: type, cast: (credits.cast || []).slice(0, 12), watch, trailer, similar: similarRanked,
images: [...(images.backdrops||[]), ...(images.posters||[])].slice(0,24),
crew: (credits.crew||[]).filter(c=>["Director","Writer","Producer","Creator"].includes(c.job)).slice(0,12) });
    setShowAllImages(false); setCommunity([]);
    if (sbKey && type !== "person") {
      fetch(`${sbUrl}/rest/v1/comments?tmdb_id=eq.${item.id}&media_type=eq.${type}&select=id,user_id,body,spoiler,created_at&order=created_at.desc&limit=50`,
        { headers: { apikey: sbKey, Authorization: `Bearer ${session?.access_token || sbKey}` } })
        .then(r=>r.json()).then(d=>{ if(Array.isArray(d) && seq === detailSeqRef.current) setCommunity(d); }).catch(()=>{});
    }
    if (type === "tv" && d.seasons?.length) {
      setOpenSeason(1);
      const eps = [];
      for (const season of d.seasons.filter(x=>x.season_number>0).slice(0,3)) {
        try { const sd = await tmdb(`/tv/${item.id}/season/${season.season_number}`);
          (sd.episodes||[]).forEach(ep=>eps.push(ep)); } catch(e) {}
      }
      if (seq === detailSeqRef.current) setEpisodes(eps);
    } else if (seq === detailSeqRef.current) setEpisodes([]);
    } catch (e) {
      if (seq === detailSeqRef.current)
        Alert.alert("Não consegui abrir",
          "O catálogo não respondeu agora. Confira sua conexão e toque de novo.");
    } finally { if (seq === detailSeqRef.current) setLoading(false); }
  }

  // Lista completa de uma seção do Buscar ("Ver todos"). Renderizada
  // na tela principal E na página do título — antes só existia no
  // detalhe, então o botão não abria nada a partir do Buscar.
  function renderSectionPage() {
    if (!sectionPage) return null;
    return (

        <View style={s.episodeOverlay} {...swipeBack(goBack).panHandlers}>
          <ScrollView contentContainerStyle={{padding:20,paddingTop:104,paddingBottom:110,gap:10}}
            showsVerticalScrollIndicator={false}>
            <View style={s.sectionHead}>
              <Tap onPress={goBack} accessibilityLabel="Voltar">
                <Glass style={s.glassRound} pointerEvents="none"><Text style={s.roundText}>‹</Text></Glass>
              </Tap>
              <Text style={[s.h1,{flex:1}]}>{sectionPage.title}</Text>
              <View style={{width:46}} />
            </View>
            <Text style={[s.sub,{textAlign:"center"}]}>
              {sectionPage.subtitle ? sectionPage.subtitle + " · " : ""}
              {sectionPage.loading ? "Carregando títulos…"
                : `${(sectionPage.allItems || []).length} títulos` +
                  (sectionPage.subtitle ? " · por popularidade e nota"
                    : sectionPage.title.startsWith("Estreia")
                      ? " · da estreia mais próxima para a mais distante"
                      : " · dos mais recentes aos mais antigos")}
            </Text>
            {sectionPage.loading
              ? <ActivityIndicator color={C.amber} size="large" /> : null}
            {(sectionPage.allItems || []).map((x) => {
              const d = x.release_date || x.first_air_date || "";
              const mmYyyy = d ? d.slice(5,7) + "/" + d.slice(0,4) : "";
              const genre = GENRE_NAMES[(x.genre_ids || [])[0]] || "";
              const countryCode = (x.origin_country || [])[0] || x.original_language || "";
              const country = COUNTRY_NAMES[countryCode] || countryCode.toUpperCase();
              const watched = !!(myState[x.media_type + "-" + x.id] || {}).watched ||
                (x.media_type === "tv" && watchedEpisodeCount(x.id) > 0);
              return (
                <Tap key={"all"+x.id} style={s.calRow}
                  onPress={() => openDetail(x)}>
                  {x.poster_path
                    ? <Image source={{ uri: `https://image.tmdb.org/t/p/w185${x.poster_path}` }}
                        style={{width:76,height:114,borderRadius:12,backgroundColor:C.petrol,
                          borderColor:C.border,borderWidth:1}} />
                    : <View style={{width:76,height:114,borderRadius:12,backgroundColor:C.petrol,
                        alignItems:"center",justifyContent:"center"}}>
                        <Text style={s.posterText}>{displayTitle(x)}</Text></View>}
                  <View style={{flex:1}}>
                    <Text style={[s.body,{fontWeight:"800",fontSize:16}]} numberOfLines={2}>
                      {displayTitle(x)}</Text>
                    <Text style={s.amber}>★ {(x.vote_average || 0).toFixed(1)}</Text>
                    <Text style={s.sub}>
                      {[x.media_type === "tv" ? "Série" : "Filme", mmYyyy, genre, country]
                        .filter(Boolean).join(" · ")}
                    </Text>
                    {watched ? <Text style={s.amber}>✓ Assistido</Text> : null}
                  </View>
                  <Text style={s.amber}>›</Text>
                </Tap>);
            })}
          </ScrollView>
        </View>
    );
  }

  // Configurações (⚙ no Perfil): só itens reais do Binge Theory.

  // Selo da conquista: medalha Preto & Âmbar desenhada no app, com
  // ícone, nome, número (n/100) e data. Compartilhável como imagem.
  function sealDateText(a) {
    const d = achDates[a.id];
    if (!d) return "Conquista desbloqueada";
    return "Desbloqueada em " + new Date(d + "T00:00:00")
      .toLocaleDateString("pt-BR");
  }
  async function shareSeal(a, target) {
    const text = `🏆 Desbloqueei "${a.name}" no Binge Theory! ${a.desc} #BingeTheory #Cinema`;
    if (target === "x") { shareOnX(text); return; }
    try {
      if (ViewShot?.captureRef && Sharing && await Sharing.isAvailableAsync()) {
        const uri = await ViewShot.captureRef(sealRef,
          { format: "png", quality: 1 });
        await Sharing.shareAsync(uri, { mimeType: "image/png",
          dialogTitle: "Compartilhar selo da conquista" });
        return;
      }
    } catch (e) {}
    Share.share({ message: text });
  }
  function renderSeal() {
    if (!sealAch) return null;
    const a = sealAch;
    return (
      <View style={[s.episodeOverlay, { zIndex: 90, alignItems: "center",
        justifyContent: "center", padding: 24 }]}>
        <ThemeBackground />
        <View ref={sealRef} collapsable={false}
          style={{ width: "100%", maxWidth: 360, alignItems: "center",
            backgroundColor: "#0a0705", borderColor: "#c9974f", borderWidth: 2,
            borderRadius: 28, paddingVertical: 30, paddingHorizontal: 24 }}>
          <Text style={{ color: "#c9974f", fontWeight: "900", letterSpacing: 2,
            fontSize: 12 }}>● BINGE THEORY</Text>
          <View style={{ width: 132, height: 132, borderRadius: 66, marginVertical: 20,
            alignItems: "center", justifyContent: "center",
            backgroundColor: "#241708", borderColor: "#e8c07a", borderWidth: 3 }}>
            <View style={{ width: 108, height: 108, borderRadius: 54,
              alignItems: "center", justifyContent: "center",
              borderColor: "rgba(232,192,122,0.55)", borderWidth: 1.5 }}>
              <Text style={{ fontSize: 56 }}>{a.icon}</Text>
            </View>
          </View>
          <Text style={{ color: "#f5ead2", fontSize: 24, fontWeight: "900",
            textAlign: "center" }}>{a.name}</Text>
          <Text style={{ color: "#cbb28a", fontSize: 14, textAlign: "center",
            marginTop: 8 }}>{a.desc}</Text>
          <Text style={{ color: "#c9974f", fontWeight: "800", marginTop: 16 }}>
            Conquista {a.num} de 100 · {sealDateText(a)}</Text>
          <Text style={{ color: "#8a7a5c", fontSize: 12, marginTop: 6 }}>
            Minha maratona, minhas regras. 🎬</Text>
        </View>
        <View style={{ width: "100%", maxWidth: 360, gap: 10, marginTop: 18 }}>
          <Tap style={s.bigPrimary} onPress={() => shareSeal(a, "image")}>
            <Text style={s.bigPrimaryText}>Compartilhar selo (Instagram / Stories)</Text>
          </Tap>
          <Tap style={s.bigGhost} onPress={() => shareSeal(a, "x")}>
            <Text style={s.bigGhostText}>Postar no X</Text><Text style={s.amber}>𝕏</Text>
          </Tap>
          <Tap style={s.bigGhost} onPress={() => setSealAch(null)}>
            <Text style={s.bigGhostText}>Fechar</Text>
          </Tap>
        </View>
      </View>);
  }
  function renderAchBanner() {
    if (!achBanner) return null;
    const a = achBanner;
    return (
      <View style={{ position: "absolute", top: 54, left: 16, right: 16, zIndex: 99 }}>
        <Glass style={{ borderRadius: 22, padding: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ width: 54, height: 54, borderRadius: 27,
              alignItems: "center", justifyContent: "center",
              backgroundColor: C.actionOn, borderColor: C.amber, borderWidth: 2 }}>
              <Text style={{ fontSize: 26 }}>{a.icon}</Text>
            </View>
            <Tap style={{ flex: 1 }} onPress={() => { setAchBanner(null); setSealAch(a); }}>
              <Text style={{ color: C.amberLight, fontWeight: "900", fontSize: 13 }}>
                🏆 NOVA CONQUISTA · {a.num}/100</Text>
              <Text style={[s.body, { fontWeight: "800", marginVertical: 2 }]}>{a.name}</Text>
              <Text style={[s.sub, { marginBottom: 0 }]}>Toque para ver e compartilhar o selo</Text>
            </Tap>
            <Tap onPress={() => setAchBanner(null)}
              accessibilityLabel="Fechar aviso de conquista">
              <Text style={{ color: C.muted, fontSize: 20, padding: 6 }}>✕</Text>
            </Tap>
          </View>
        </Glass>
      </View>);
  }
  // Detecta conquistas novas: banner na hora + notificação local (se
  // houver permissão). A primeira leitura vira base silenciosa, para
  // não disparar dezenas de avisos de conquistas antigas.
  useEffect(() => {
    if (!authReady) return;
    const timer = setTimeout(async () => {
      try {
        const all = buildAchievements(achievementStats());
        const unlocked = all.map((a, i) => ({ ...a, num: i + 1 }))
          .filter((a) => a.unlocked);
        const raw = await AsyncStorage.getItem("binge_ach_unlocked");
        if (!raw) {
          await AsyncStorage.setItem("binge_ach_unlocked",
            JSON.stringify(unlocked.map((a) => a.id)));
          achBaselineRef.current = true;
          return;
        }
        const known = new Set(JSON.parse(raw));
        const fresh = unlocked.filter((a) => !known.has(a.id));
        if (!fresh.length) { achBaselineRef.current = true; return; }
        const today = todayLocal();
        const dates = { ...achDates };
        fresh.forEach((a) => { if (!dates[a.id]) dates[a.id] = today; });
        setAchDates(dates);
        await AsyncStorage.setItem("binge_ach_dates", JSON.stringify(dates));
        await AsyncStorage.setItem("binge_ach_unlocked",
          JSON.stringify(unlocked.map((a) => a.id)));
        setAchBanner(fresh[0]);
        if (Notifications) {
          try {
            const perm = await Notifications.getPermissionsAsync();
            if (perm.status === "granted") {
              await Notifications.scheduleNotificationAsync({
                content: { title: "🏆 Nova conquista no Binge Theory!",
                  body: `${fresh[0].icon} ${fresh[0].name} — conquista ${fresh[0].num} de 100.` },
                trigger: null });
            }
          } catch (e) {}
        }
      } catch (e) {}
    }, achBaselineRef.current ? 1200 : 4500);
    return () => clearTimeout(timer);
  }, [authReady, myState, lists, followCounts, titleMeta, releasedInfo, serverComments]);
  function renderSeriesPage() {
    if (!seriesPageOpen) return null;
    const series = libraryTitles().filter((x) => x.media_type === "tv");
    const groups = { assistindo: [], atualizadas: [], comecar: [],
      concluidas: [], canceladas: [] };
    series.forEach((x) => {
      const meta = titleMeta["tv-" + x.id];
      const info = releasedInfo[x.id] || (meta
        ? { status: meta.status,
            releasedCount: (meta.status === "Ended" || meta.status === "Canceled")
              ? (meta.totalEps || 0) : 0, seasons: meta.seasons }
        : null);
      groups[classifySeriesState(info, watchedEpisodeCount(x.id),
        !!(myState["tv-" + x.id] || {}).watched)].push(x);
    });
    const labels = [["assistindo","▶ Ainda assistindo"],
      ["atualizadas","⏳ Atualizadas"],["comecar","🌱 Ainda vai começar"],
      ["concluidas","🏁 Concluídas"],["canceladas","🚫 Canceladas"]];
    const data = groups[seriesTab] || [];
    return (
      <View style={s.episodeOverlay}
        {...swipeBack(() => setSeriesPageOpen(false)).panHandlers}>
        <ThemeBackground />
        <ScrollView showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 20, paddingTop: 96, paddingBottom: 130 }}>
          <Tap style={[s.genreChip, { alignSelf: "flex-start" }]}
            onPress={() => setSeriesPageOpen(false)}>
            <Text style={s.actionText}>‹ Voltar</Text></Tap>
          <Text style={[s.h1, { textAlign: "center" }]}>
            Minhas Séries ({series.length})</Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}
            contentContainerStyle={{ gap: 8, paddingVertical: 10 }}>
            {labels.map(([k, label]) => (
              <Tap key={k} style={[s.genreChip, seriesTab === k && s.pillOn]}
                onPress={() => setSeriesTab(k)}>
                <Text style={s.chipText}>{label} ({groups[k].length})</Text>
              </Tap>))}
          </ScrollView>
          {data.length === 0
            ? <Text style={[s.body, { textAlign: "center" }]}>
                Nenhuma série neste estado por enquanto.</Text>
            : <View style={[s.row, { justifyContent: "flex-start" }]}>
                {data.slice(0, 120).map((x) => (
                  <Tap key={"sp"+x.id} style={s.posterCard}
                    onPress={() => { setSeriesPageOpen(false); openDetail(x); }}>
                    {x.poster_path
                      ? <Image source={{uri:`https://image.tmdb.org/t/p/w342${x.poster_path}`}}
                          style={s.posterBig} />
                      : <View style={[s.posterBig,s.posterFallback]}>
                          <Text style={s.posterText}>{x.title}</Text></View>}
                    <View style={s.progressTrack}><View style={[s.progressFill,
                      {width: (myState["tv-"+x.id]?.watched ? 100
                        : releasedInfo[x.id]?.releasedCount
                          ? Math.min(100, Math.round(watchedEpisodeCount(x.id) /
                              releasedInfo[x.id].releasedCount * 100)) : 0) + "%"}]} /></View>
                    <Text style={s.tileTitle} numberOfLines={1}>{x.title}</Text>
                    {releasedInfo[x.id]?.releasedCount
                      ? <Text style={s.sub}>{watchedEpisodeCount(x.id)}/{releasedInfo[x.id].releasedCount} eps</Text>
                      : null}
                  </Tap>))}
              </View>}
          {data.length > 120
            ? <Text style={[s.sub,{textAlign:"center"}]}>
                Mostrando 120 de {data.length} — use o Buscar para o restante.</Text>
            : null}
        </ScrollView>
      </View>);
  }
  function renderAchievements() {
    if (!achievementsOpen) return null;
    const all = buildAchievements(achievementStats());
    const done = all.filter((a) => a.unlocked).length;
    const pct = Math.round(done / all.length * 100);
    const shown = all.filter((a) =>
      achFilter === "todas" ? true :
      achFilter === "desbloqueadas" ? a.unlocked : !a.unlocked);
    const openAch = (a) => {
      if (a.secret && !a.unlocked) {
        Alert.alert("Conquista secreta 🤫",
          "Esta medalha só se revela quando você desbloquear. Continue assistindo — ela está de olho em você.");
        return;
      }
      if (a.unlocked) {
        const allNow = buildAchievements(achievementStats());
        const num = allNow.findIndex((x) => x.id === a.id) + 1;
        setSealAch({ ...a, num });
        return;
      }
      Alert.alert(`${a.icon} ${a.name}`,
        `${a.desc}\n\nComo desbloquear: ${a.how}\nProgresso: ${a.value} / ${a.goal}`);
    };
    return (
      <View style={s.episodeOverlay} {...swipeBack(() => setAchievementsOpen(false)).panHandlers}>
        <ThemeBackground />
        <ScrollView showsVerticalScrollIndicator={false}
          contentContainerStyle={{ padding: 20, paddingTop: 96, paddingBottom: 130 }}>
          <Tap style={[s.genreChip, { alignSelf: "flex-start" }]}
            onPress={() => setAchievementsOpen(false)}>
            <Text style={s.actionText}>‹ Voltar</Text></Tap>
          <Text style={[s.h1, { textAlign: "center" }]}>🏆 Conquistas</Text>
          <View style={s.levelCard}>
            <Text style={[s.body, { fontWeight: "800", fontSize: 16, marginVertical: 0 }]}>
              {done} de {all.length} medalhas · {pct}%</Text>
            <View style={s.progressTrack}><View style={[s.progressFill,
              { width: pct + "%" }]} /></View>
            <Text style={[s.sub, { marginBottom: 0 }]}>
              {done === all.length
                ? "Coleção completa. O museu do Binge Theory é seu. 👑"
                : `Faltam ${all.length - done} medalhas — algumas são secretas e só aparecem quando você menos espera.`}
            </Text>
          </View>
          <View style={[s.row, { justifyContent: "center" }]}>
            {[["todas", "Todas"], ["desbloqueadas", "Desbloqueadas"],
              ["progresso", "Em progresso"]].map(([v, label]) => (
              <Tap key={v} style={[s.genreChip, achFilter === v && s.pillOn]}
                onPress={() => setAchFilter(v)}>
                <Text style={s.chipText}>{label}</Text>
              </Tap>))}
          </View>
          {shown.length === 0
            ? <Text style={[s.body, { textAlign: "center" }]}>
                Nada aqui ainda — assista, avalie e comente para encher a vitrine.</Text>
            : <View style={{ flexDirection: "row", flexWrap: "wrap", gap: 10 }}>
                {shown.map((a) => {
                  const hidden = a.secret && !a.unlocked;
                  return (
                    <Tap key={a.id} onPress={() => openAch(a)}
                      accessibilityLabel={hidden ? "Conquista secreta" : a.name}
                      style={{ width: "31%", minHeight: 158, alignItems: "center",
                        backgroundColor: C.card, borderColor: a.unlocked ? C.amber : C.border,
                        borderWidth: a.unlocked ? 1.5 : 1, borderRadius: 18,
                        paddingVertical: 14, paddingHorizontal: 6 }}>
                      <View style={{ width: 64, height: 64, borderRadius: 32,
                        alignItems: "center", justifyContent: "center",
                        backgroundColor: a.unlocked ? C.actionOn : C.petrol,
                        borderColor: a.unlocked ? C.amber : C.border, borderWidth: 1.5,
                        opacity: a.unlocked ? 1 : 0.45 }}>
                        <Text style={{ fontSize: 30 }}>{hidden ? "?" : a.icon}</Text>
                      </View>
                      <Text style={[s.body, { textAlign: "center", fontWeight: "700",
                        fontSize: 12, marginVertical: 8,
                        opacity: a.unlocked ? 1 : 0.65 }]} numberOfLines={3}>
                        {hidden ? "Conquista secreta" : a.name}</Text>
                      {a.unlocked
                        ? <Text style={[s.amber, { fontSize: 12 }]}>Desbloqueada ✓</Text>
                        : hidden
                          ? <Text style={[s.sub, { fontSize: 12 }]}>🤫 segredo</Text>
                          : (<View style={{ alignSelf: "stretch", paddingHorizontal: 4 }}>
                              <View style={s.progressTrack}><View style={[s.progressFill,
                                { width: Math.round(a.value / a.goal * 100) + "%" }]} /></View>
                              <Text style={[s.sub, { textAlign: "center", fontSize: 12 }]}>
                                {a.value.toLocaleString("pt-PT")} / {a.goal.toLocaleString("pt-PT")}</Text>
                            </View>)}
                    </Tap>);
                })}
              </View>}
        </ScrollView>
      </View>
    );
  }
  function renderSettings() {
    if (!settingsPage) return null;
    const Card = ({ icon, title, desc, page }) => (
      <Tap style={s.libraryRow} onPress={() => setSettingsPage(page)}>
        <View style={s.libraryIcon}><Text style={{fontSize:20}}>{icon}</Text></View>
        <View style={{flex:1}}>
          <Text style={[s.body,{fontWeight:"800",marginVertical:0}]}>{title}</Text>
          <Text style={[s.sub,{marginBottom:0}]}>{desc}</Text>
        </View>
        <Text style={s.amber}>›</Text>
      </Tap>);
    const Toggle = ({ label, desc, value, onChange }) => (
      <View style={[s.libraryRow,{alignItems:"center"}]}>
        <View style={{flex:1}}>
          <Text style={[s.body,{fontWeight:"800",marginVertical:0}]}>{label}</Text>
          <Text style={[s.sub,{marginBottom:0}]}>{desc}</Text>
        </View>
        <Tap onPress={() => onChange(!value)}
          accessibilityLabel={label}
          style={{width:56,height:32,borderRadius:16,padding:3,
            backgroundColor: value ? C.amber : C.petrol,
            borderColor:C.border,borderWidth:1,
            alignItems: value ? "flex-end" : "flex-start"}}>
          <View style={{width:24,height:24,borderRadius:12,
            backgroundColor: value ? C.onAmber : C.bone}} />
        </Tap>
      </View>);
    const Chips = ({ options, value, onPick }) => (
      <View style={s.row}>
        {options.map(([label, v]) => (
          <Tap key={String(v)} onPress={() => onPick(v)}
            style={[s.genreChip, value === v && s.pillOn]}>
            <Text style={s.chipText}>{label}</Text>
          </Tap>))}
      </View>);
    const titles = { menu: "Configurações", perfil: "Perfil e conta",
      aparencia: "Aparência", notificacoes: "Notificações",
      streaming: "Streaming e região", dados: "Dados", ajuda: "Ajuda e regras" };
    return (
      <View style={s.episodeOverlay}
        {...swipeBack(() => setSettingsPage(settingsPage === "menu" ? null : "menu")).panHandlers}>
        <ThemeBackground />
        <ScrollView contentContainerStyle={{padding:20,paddingTop:104,paddingBottom:110,gap:8}}
          showsVerticalScrollIndicator={false}>
          <View style={s.sectionHead}>
            <Tap accessibilityLabel="Voltar"
              onPress={() => setSettingsPage(settingsPage === "menu" ? null : "menu")}>
              <Glass style={s.glassRound} pointerEvents="none"><Text style={s.roundText}>‹</Text></Glass>
            </Tap>
            <Text style={[s.h1,{flex:1}]}>{titles[settingsPage]}</Text>
            <Tap accessibilityLabel="Fechar configurações"
              onPress={() => setSettingsPage(null)}>
              <Glass style={s.glassRound} pointerEvents="none"><Text style={s.roundText}>✕</Text></Glass>
            </Tap>
          </View>

          {settingsPage === "menu" && (<>
            <Card icon="👤" title="Perfil e conta" page="perfil"
              desc="Seu perfil, sessão e sincronização do Binge Theory." />
            <Card icon="🎨" title="Aparência" page="aparencia"
              desc="Tema, avaliações e preferências de exibição." />
            <Card icon="🔔" title="Notificações" page="notificacoes"
              desc="Avisos de episódios novos e estreias." />
            <Card icon="📺" title="Streaming e região" page="streaming"
              desc="Região usada nos Top e no Onde assistir." />
            <Card icon="🗄️" title="Dados" page="dados"
              desc="Exportar sua biblioteca, cache e excluir conta." />
            <Card icon="❓" title="Ajuda e regras" page="ajuda"
              desc="Termos, privacidade e suporte." />
          </>)}

          {settingsPage === "perfil" && (<>
            <Text style={s.body}>
              {session ? `Logado como ${session.user?.email}` :
                "Você está explorando sem conta. Entre para sincronizar lista, avaliações e comentários."}
            </Text>
            <Tap style={s.bigGhost} onPress={() => {
                setSettingsPage(null); setTab("Perfil"); setEditingProfile(true); }}>
              <Text style={s.bigGhostText}>Editar perfil (foto, nome, capa, avatar)</Text>
              <Text style={s.amber}>›</Text>
            </Tap>
            {session ? (<>
              <Tap style={s.bigGhost} onPress={() => syncAll(session)}>
                <Text style={s.bigGhostText}>Sincronizar tudo</Text><Text style={s.amber}>↻</Text>
              </Tap>
              <Tap style={s.bigGhost} onPress={signOut}>
                <Text style={s.bigGhostText}>Sair da conta</Text><Text style={s.amber}>→</Text>
              </Tap>
            </>) : (
              <Tap style={s.bigPrimary} onPress={() => {
                  setSettingsPage(null); setShowLogin(true); }}>
                <Text style={s.bigPrimaryText}>Entrar / Criar conta</Text>
              </Tap>)}
          </>)}

          {settingsPage === "aparencia" && (<>
            <Text style={s.h2}>Tema</Text>
            {Object.entries(THEMES).map(([id, t]) => (
              <View key={id} style={[s.calRow,{alignItems:"center"}]}>
                <View style={{width:92,height:72,borderRadius:t.layout.radius,
                  backgroundColor:t.coal,borderColor:t.border,borderWidth:1,
                  padding:8,gap:5,overflow:"hidden"}}>
                  <View style={{position:"absolute",top:-24,right:-18,width:64,height:64,
                    borderRadius:32,backgroundColor:t.bgGlow}} />
                  <View style={{position:"absolute",bottom:-28,left:-16,width:64,height:64,
                    borderRadius:32,backgroundColor:t.bgGlow2}} />
                  {t.bg === "curtain" ? [0,1,2,3].map((i)=>(
                    <View key={i} style={{position:"absolute",top:0,bottom:0,
                      left:(i*25)+"%",width:"12%",backgroundColor:t.pattern}} />)) : null}
                  {(t.bg === "neon" || t.bg === "studio") ? [1,2,3].map((i)=>(
                    <View key={i} style={{position:"absolute",top:0,bottom:0,
                      left:(i*25)+"%",width:1,backgroundColor:t.pattern}} />)) : null}
                  {t.bg === "grain" ? [12,38,64,84].map((x,i)=>(
                    <View key={i} style={{position:"absolute",left:x+"%",top:(18+i*20)+"%",
                      width:2,height:2,borderRadius:1,backgroundColor:t.pattern}} />)) : null}
                  <View style={{height:8,borderRadius:4,backgroundColor:t.amber,width:"55%"}} />
                  <View style={{height:8,borderRadius:4,backgroundColor:t.bone,width:"85%"}} />
                  <View style={{flexDirection:"row",gap:5,alignItems:"center"}}>
                    <View style={{width:26,height:14,borderRadius:Math.min(7,t.layout.chip),
                      backgroundColor:t.amber}} />
                    <View style={{flex:1,height:14,borderRadius:Math.min(7,t.layout.dock),
                      backgroundColor:t.petrol,borderColor:t.border,borderWidth:1}} />
                  </View>
                </View>
                <View style={{flex:1}}>
                  <Text style={[s.body,{fontWeight:"800",marginVertical:0}]}>{t.name}</Text>
                  <Text style={[s.sub,{marginBottom:0}]}>{t.desc}</Text>
                </View>
                <Tap disabled={prefs.theme === id}
                  onPress={() => savePrefs({ theme: id })}
                  style={[s.genreChip,{marginRight:0}, prefs.theme === id && s.pillOn]}>
                  <Text style={s.chipText}>{prefs.theme === id ? "✓ Em uso" : "Usar"}</Text>
                </Tap>
              </View>))}
            <Text style={s.h2}>Escala de avaliação</Text>
            <Chips options={[["5 estrelas",5],["10 estrelas",10]]}
              value={prefs.ratingScale}
              onPick={(v) => savePrefs({ ratingScale: v })} />
            <Text style={s.h2}>Símbolo de avaliação</Text>
            <Chips options={[["★ Estrelas","star"],["♥ Corações","heart"]]}
              value={prefs.ratingSymbol}
              onPick={(v) => savePrefs({ ratingSymbol: v })} />
            <Text style={s.h2}>Exibição</Text>
            <Toggle label="Animações"
              desc="Transições e o efeito ao marcar episódio assistido."
              value={prefs.animations}
              onChange={(v) => savePrefs({ animations: v })} />
            <Toggle label="Ocultar spoilers"
              desc="Esconde comentários com spoiler e sinopses de episódios não assistidos."
              value={prefs.hideSpoilers}
              onChange={(v) => savePrefs({ hideSpoilers: v })} />
            <Toggle label="Mostrar títulos originais"
              desc="Usa o título original nas listas, busca e página do título."
              value={prefs.originalTitles}
              onChange={(v) => savePrefs({ originalTitles: v })} />
          </>)}

          {settingsPage === "notificacoes" && (<>
            <Toggle label="Avisos de episódios"
              desc="Notificação no dia em que sai episódio novo das suas séries."
              value={prefs.notifications}
              onChange={async (v) => {
                if (v) {
                  const ok = await ativarNotificacoes();
                  savePrefs({ notifications: !!ok });
                } else {
                  if (Notifications) {
                    try { await Notifications.cancelAllScheduledNotificationsAsync(); } catch (e) {}
                  }
                  savePrefs({ notifications: false });
                }
              }} />
            <Text style={s.body}>
              Os avisos usam as datas do Em breve: séries da biblioteca com
              episódio marcado para sair. Ao ativar, pedimos a permissão do
              iPhone e agendamos os próximos.
            </Text>
          </>)}

          {settingsPage === "streaming" && (<>
            <Text style={s.h2}>Região do catálogo</Text>
            <Chips options={[["Portugal","PT"],["Brasil","BR"],["EUA","US"],
                ["Reino Unido","GB"],["Espanha","ES"]]}
              value={prefs.region}
              onPick={(v) => savePrefs({ region: v })} />
            <Text style={s.body}>
              A região muda as seções Top de cada streaming no Buscar e o
              Onde assistir na página do título.
            </Text>
            <Text style={s.h2}>Serviços acompanhados</Text>
            {PROVIDERS.map((pr) => (
              <View key={pr.id} style={s.libraryRow}>
                <View style={s.libraryIcon}><Text style={{fontSize:18}}>▶</Text></View>
                <Text style={[s.body,{flex:1,fontWeight:"700"}]}>Top {pr.name}</Text>
                <Text style={s.sub}>{prefs.region}</Text>
              </View>))}
          </>)}

          {settingsPage === "dados" && (<>
            <Tap style={s.bigGhost} onPress={() => {
                const lib = libraryTitles().map((x) => {
                  const st = myState[x.media_type + "-" + x.id] || {};
                  return { titulo: x.title, tipo: x.media_type === "tv" ? "série" : "filme",
                    assistido: !!st.watched, favorito: isFavorite(st),
                    nota: st.rating || null };
                });
                Share.share({ message: "Minha biblioteca no Binge Theory 🎬\n" +
                  JSON.stringify(lib, null, 2) });
              }}>
              <Text style={s.bigGhostText}>Exportar minha biblioteca</Text>
              <Text style={s.amber}>↗</Text>
            </Tap>
            <Tap style={s.bigGhost} onPress={async () => {
                setAwardMedia({});
                await AsyncStorage.removeItem("binge_award_media").catch(() => {});
                Alert.alert("Cache limpo", "Os pôsteres de Premiações serão buscados de novo ao abrir a aba.");
              }}>
              <Text style={s.bigGhostText}>Limpar cache de pôsteres (Premiações)</Text>
              <Text style={s.amber}>›</Text>
            </Tap>
            {session ? (
              <Tap style={s.bigGhost} onPress={deleteAccount}>
                <Text style={[s.bigGhostText,{color:"#e07a5f"}]}>Excluir minha conta</Text>
                <Text style={s.amber}>›</Text>
              </Tap>) : null}
          </>)}

          {settingsPage === "ajuda" && (<>
            <Tap style={s.bigGhost} onPress={() => Linking.openURL(TERMS_URL)}>
              <Text style={s.bigGhostText}>Termos de Uso</Text><Text style={s.amber}>›</Text>
            </Tap>
            <Tap style={s.bigGhost} onPress={() => Linking.openURL(PRIVACY_URL)}>
              <Text style={s.bigGhostText}>Política de Privacidade</Text><Text style={s.amber}>›</Text>
            </Tap>
            <Tap style={s.bigGhost}
              onPress={() => Linking.openURL("mailto:" + SUPPORT_EMAIL + "?subject=Suporte%20Binge%20Theory")}>
              <Text style={s.bigGhostText}>Falar com o suporte</Text><Text style={s.amber}>›</Text>
            </Tap>
            {blocked.length ? (
              <Tap style={s.bigGhost} onPress={unblockAll}>
                <Text style={s.bigGhostText}>Usuários bloqueados ({blocked.length}) — desbloquear todos</Text>
                <Text style={s.amber}>›</Text>
              </Tap>) : null}
          </>)}
        </ScrollView>
      </View>
    );
  }

  // Folha de compartilhar (formatos Story/Publicação etc.). Renderizada
  // também dentro da página do título — antes ela só existia na tela
  // principal, então só abria depois de fechar o título.
  function renderShareCard() {
    if (!shareCard) return null;
    return (
        <View style={s.episodeOverlay}>
        <ThemeBackground />
          <ScrollView contentContainerStyle={{padding:20,paddingTop:104,gap:14}}>
            <View style={s.sectionHead}>
              <Text style={s.h1}>Compartilhe este título</Text>
              <Tap onPress={()=>setShareCard(null)}><Text style={{color:C.bone,fontSize:24}}>✕</Text></Tap>
            </View>
            {(()=>{ const formats=[["Story (9:16) · Pôster",9/16],["Story (9:16) · Fundo",9/16],
              ["Publicação (4:5) · Pôster",4/5],["Publicação (4:5) · Fundo",4/5],
              ["Quadrado (1:1) · Pôster",1],["Quadrado (1:1) · Fundo",1],
              ["Horizontal (16:9) · Pôster",16/9],["Horizontal (16:9) · Fundo",16/9]];
              const [label,ratio]=formats[shareFormat];
              const fundo=label.includes("Fundo");
              const img=fundo?(shareCard.backdrop_path||shareCard.poster_path):shareCard.poster_path;
              return (<>
                {(()=>{ const mine=myState[(shareCard.media_type||"movie")+"-"+shareCard.id]||{};
                  const myStars=mine.rating?("★".repeat(mine.rating)+"☆".repeat(5-mine.rating)):"";
                  const msg=`🎬 ${shareCard.title||shareCard.name}${mine.rating?` — minha nota: ${myStars} (${mine.rating}/5)`:""} · Binge Theory`;
                  return (<>
                <View style={[s.sharePreview,{aspectRatio:ratio}]}>
                  {img ? <Image source={{uri:`https://image.tmdb.org/t/p/w780${img}`}} style={s.shareImg} /> : null}
                  <View style={s.shareShade}>
                    <Text style={[s.h1,{textAlign:"center"}]}>{shareCard.title||shareCard.name}</Text>
                    <Text style={[s.sub,{textAlign:"center"}]}>{(shareCard.release_date||shareCard.first_air_date||"").slice(0,4)} · TMDB ★ {(shareCard.vote_average||0).toFixed(1)}</Text>
                    {mine.rating ? <Text style={[s.amber,{textAlign:"center",fontSize:20}]}>{myStars} <Text style={{fontSize:14}}>minha nota {mine.rating}/5</Text></Text>
                      : <Text style={[s.sub,{textAlign:"center"}]}>Avalie o título para sua nota entrar no cartão</Text>}
                    <View style={s.sectionHead}>
                      <Text style={s.sub}>@{profile.instagram?profile.instagram.replace("@",""):"bingetheory"}</Text>
                      <Text style={s.amber}>● Binge Theory</Text>
                    </View>
                  </View>
                </View>
                <Text style={[s.body,{textAlign:"center",fontWeight:"800"}]}>Formato: {label}</Text>
                <View style={[s.row,{justifyContent:"center"}]}>
                  {formats.map(([fl],i)=>(
                    <Tap key={fl} style={[s.genreChip,shareFormat===i&&s.pillOn]}
                      onPress={()=>setShareFormat(i)}>
                      <Text style={[s.actionText,{fontSize:12}]}>{fl}</Text>
                    </Tap>))}
                </View>
                <Tap style={s.bigPrimary} onPress={()=>{
                    if(img) shareImageFile(img,msg); else Share.share({message:msg}); }}>
                  <Text style={s.bigPrimaryText}>Enviar imagem — Instagram / Story</Text></Tap>
                <Text style={[s.sub,{textAlign:"center"}]}>Abre a folha do iPhone com a imagem: escolha Instagram e depois Story ou publicação.</Text>
                <View style={[s.row,{flexWrap:"nowrap"}]}>
                  <Tap style={s.smallBtn} onPress={()=>shareOnX(msg)}>
                    <Text style={s.smallBtnText}>Postar no X</Text></Tap>
                  <Tap style={s.smallBtn} onPress={()=>Share.share({message:msg})}>
                    <Text style={s.smallBtnText}>Só o texto</Text></Tap>
                </View>
                  </>); })()}
              </>); })()}
          </ScrollView>
        </View>
    );
  }

  // Página de login: quem abre sem conta vê a entrada primeiro
  // (Apple, Google, email) ou explora sem conta.
  if (onboardStep === null && authReady && !session && (showLogin || !guestOk)) {
    return (
      <SafeAreaView style={s.root}>
        <StatusBar style={C.dark ? "light" : "dark"} />
        <ThemeBackground />
        <ScrollView contentContainerStyle={{flexGrow:1,justifyContent:"center",padding:28,gap:12}}>
          <Text style={{fontSize:64,textAlign:"center"}}>🎬</Text>
          <Text style={[s.h1,{textAlign:"center",fontSize:30}]}>Binge Theory</Text>
          <Text style={[s.body,{textAlign:"center"}]}>
            Sua maratona, suas regras. Entre para sincronizar sua lista,
            avaliações e comentários em qualquer aparelho.
          </Text>
          {Platform.OS === "ios" && AppleAuth?.AppleAuthenticationButton ? (
            <AppleAuth.AppleAuthenticationButton
              buttonType={AppleAuth.AppleAuthenticationButtonType.SIGN_IN}
              buttonStyle={AppleAuth.AppleAuthenticationButtonStyle.WHITE}
              cornerRadius={999}
              style={{height:52,marginTop:12}}
              onPress={signInApple} />
          ) : (
            <Tap style={[s.bigGhost,{justifyContent:"center",marginTop:12}]} onPress={signInApple}>
              <Text style={[s.bigGhostText,{flex:0,textAlign:"center"}]}> Entrar com Apple</Text>
            </Tap>)}
          <Tap style={[s.bigGhost,{justifyContent:"center"}]} onPress={signInGoogle}>
            <Text style={[s.bigGhostText,{flex:0,textAlign:"center"}]}>G  Entrar com Google</Text>
          </Tap>
          <Text style={[s.sub,{textAlign:"center",marginTop:8}]}>ou com email</Text>
          <TextInput style={s.search} placeholder="Seu email" placeholderTextColor={C.muted}
            value={email} onChangeText={setEmail} autoCapitalize="none" keyboardType="email-address" />
          <TextInput style={s.search} placeholder="Sua senha" placeholderTextColor={C.muted}
            value={password} onChangeText={setPassword} secureTextEntry />
          {authMode === "criar" ? (
            <Tap style={[s.row,{alignItems:"center"}]} onPress={() => setTermsOk(!termsOk)}>
              <Text style={{fontSize:22,color:termsOk ? C.amber : C.muted}}>{termsOk ? "☑" : "☐"}</Text>
              <Text style={[s.body,{flex:1}]}>
                Li e aceito os Termos de Uso (tolerância zero para conteúdo ofensivo)
                e a Política de Privacidade.
              </Text>
            </Tap>) : null}
          <Tap style={[s.bigPrimary,{marginTop:6}]}
            onPress={authMode === "criar" ? signUp : signIn}>
            <Text style={s.bigPrimaryText}>{authMode === "criar" ? "Criar conta" : "Entrar"}</Text>
          </Tap>
          <Tap onPress={() => { setAuthMode(authMode === "criar" ? "entrar" : "criar"); setAuthMsg(""); }}>
            <Text style={[s.amber,{textAlign:"center"}]}>
              {authMode === "criar" ? "Já tenho conta — entrar" : "Ainda não tenho conta — criar conta"}
            </Text>
          </Tap>
          {authMsg ? <Text style={[s.sub,{textAlign:"center"}]}>{authMsg}</Text> : null}
          <Tap style={[s.bigGhost,{justifyContent:"center"}]} onPress={exploreGuest}>
            <Text style={[s.bigGhostText,{flex:0,textAlign:"center"}]}>
              {guestOk ? "Voltar" : "Explorar sem conta"}
            </Text>
          </Tap>
          <Text style={[s.sub,{textAlign:"center"}]}>
            Ao entrar, você concorda com os{" "}
            <Text style={s.amber} onPress={() => Linking.openURL(TERMS_URL)}>Termos de Uso</Text>
            {" "}e a{" "}
            <Text style={s.amber} onPress={() => Linking.openURL(PRIVACY_URL)}>Política de Privacidade</Text>.
          </Text>
        </ScrollView>
      </SafeAreaView>
    );
  }

  if (detail) {
    const title = detail.person ? detail.name : displayTitle(detail);
    const img = detail.backdrop_path || detail.profile_path;
    return (
      <SafeAreaView style={s.root}>
        <StatusBar style={C.dark ? "light" : "dark"} />
        <ThemeBackground />
        <Animated.View {...swipeBack(goBack, true).panHandlers}
          style={{ flex: 1, opacity: detailAnim,
          transform: [{ translateX: Animated.add(
            detailAnim.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }),
            swipeX) }] }}>
        <ScrollView contentContainerStyle={[s.pad, { paddingTop: 124 }]}
          decelerationRate="normal" scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}>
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
                ? <Text style={s.pill}>{(detail.release_date || detail.first_air_date).split("-").reverse().join("/")}</Text> : null}
              <Text style={s.pill}>{detail.watch?.length ? `Onde assistir em ${prefs.region}` : `Sem streaming em ${prefs.region}`}</Text>
              {detail.status ? <Text style={s.pill}>{({Released:"Lançado","Returning Series":"Em exibição",Ended:"Encerrada",Canceled:"Cancelada","In Production":"Em produção",Planned:"Planejado","Post Production":"Pós-produção"})[detail.status] || detail.status}</Text> : null}
            </View>
          )}
          <Text style={s.body}>{detail.overview || detail.biography || "Sem sinopse em português."}</Text>
          {!detail.person && (() => {
            const mine = myState[detail.media_type + "-" + detail.id] || {};
            return (<>
<View style={[s.row,{flexWrap:"nowrap"}]}>
                {(() => { const started = hasStarted(detail);
                  const inWant = savedIds.includes(detail.media_type + "-" + detail.id) && !started;
                  return (
                <Tap style={[s.smallBtn, inWant && s.actionOn]}
                  onPress={() => started
                    ? Alert.alert("Já saiu do Quero ver 🎬",
                        "Como você já começou, este título saiu do Quero ver automaticamente. Se desmarcar tudo, ele volta para lá.")
                    : toggleSaved(detail)}>
                  <Text style={s.smallBtnText}>{started ? "▶ Começou" : inWant ? "✓ Quero ver" : "＋ Quero ver"}</Text>
                </Tap>); })()}
                <Tap style={[s.smallBtn, mine.watched && s.actionOn]}
                  onPress={() => updateMy(detail, { watched: !mine.watched })}>
                  <Text style={s.smallBtnText}>{mine.watched ? "✓ Assistido" : "Assistido"}</Text>
                </Tap>
                <Tap style={[s.smallBtn, mine.liked && s.actionOn]}
                  onPress={() => updateMy(detail, { liked: !mine.liked })}>
                  <Text style={s.smallBtnText}>{mine.liked ? "♥ Curtido" : "♡ Curtir"}</Text>
                </Tap>
              </View>
              <Tap style={[s.bigGhost,{justifyContent:"center",marginTop:8},
                  isFavorite(mine) && s.actionOn]}
                onPress={() => updateMy(detail, { favorite: !isFavorite(mine) })}>
                <Text style={[s.bigGhostText,{flex:0,textAlign:"center"}]}>
                  {isFavorite(mine)
                    ? `★ Favorito — fixado em ${detail.media_type === "tv" ? "Séries favoritas" : "Filmes favoritos"} no perfil`
                    : `☆ Favoritar — fixar em ${detail.media_type === "tv" ? "Séries favoritas" : "Filmes favoritos"} no perfil`}
                </Text>
              </Tap>
              <Text style={[s.sub,{textAlign:"center",marginTop:4}]}>
                Curtir é gostar ♥ · Favoritar ★ fixa o título no seu perfil.
              </Text>
            </>); })()}

          {!detail.person && detail.trailer && (
            <Tap style={s.bigPrimary}
              onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${detail.trailer.key}`)}>
              <Text style={s.bigPrimaryText}>▶ Assistir ao trailer</Text>
            </Tap>
          )}
          {detail.watch?.length ? <>
            <Text style={s.h2}>Onde assistir ({({PT:"Portugal",BR:"Brasil",US:"EUA",GB:"Reino Unido",ES:"Espanha"})[prefs.region] || prefs.region})</Text>
            <View style={[s.row,{justifyContent:"flex-start"}]}>
              {detail.watch.map((w) => (
                <Tap key={w.id + w.kind} accessibilityLabel={`Abrir ${title} em ${w.name}`}
                  onPress={() => {
                    const search = PROVIDER_SEARCH[w.id];
                    const url = search ? search + encodeURIComponent(title) : w.link;
                    if (url) Linking.openURL(url);
                    else Alert.alert(w.name, "Sem link direto para este provedor na sua região.");
                  }}
                  style={{width:96,alignItems:"center",gap:6,paddingVertical:10,
                    paddingHorizontal:6,borderRadius:C.layout.radius,
                    backgroundColor:C.card,borderColor:C.border,borderWidth:1}}>
                  {w.logo
                    ? <Image source={{ uri: `https://image.tmdb.org/t/p/w92${w.logo}` }}
                        style={{width:52,height:52,borderRadius:12}} />
                    : <View style={{width:52,height:52,borderRadius:12,backgroundColor:C.petrol,
                        alignItems:"center",justifyContent:"center"}}>
                        <Text style={{fontSize:22}}>▶</Text></View>}
                  <Text style={[s.body,{fontWeight:"800",textAlign:"center",marginVertical:0}]}
                    numberOfLines={2}>{w.name}</Text>
                  <Text style={s.amber}>{w.kind} ↗</Text>
                </Tap>))}
            </View>
            <Text style={[s.sub,{textAlign:"center"}]}>
              Toque num logo para abrir a busca do título no streaming.
            </Text>
          </> : (!detail.person ? (() => {
            const regionName = ({PT:"Portugal",BR:"Brasil",US:"EUA",GB:"Reino Unido",ES:"Espanha"})[prefs.region] || prefs.region;
            const today = todayLocal();
            const fmt = (d) => d.split("-").reverse().join("/");
            const daysTo = (d) => Math.ceil(
              (new Date(d + "T12:00:00") - new Date(today + "T12:00:00")) / 86400000);
            let title2 = null, body2 = null;
            if (detail.media_type === "movie") {
              const rel = (detail.release_dates?.results || [])
                .find((r) => r.iso_3166_1 === prefs.region);
              const dates = (rel?.release_dates || [])
                .map((r) => ({ type: r.type, date: String(r.release_date || "").slice(0, 10) }))
                .filter((r) => r.date).sort((a, b) => a.date.localeCompare(b.date));
              const theatrical = dates.filter((r) => r.type === 2 || r.type === 3);
              const digital = dates.filter((r) => r.type === 4 || r.type === 5 || r.type === 6);
              const release = detail.release_date || theatrical[0]?.date || "";
              if (release && release > today) {
                title2 = "🎬 Estreia nos cinemas";
                body2 = `Estreia em ${fmt(release)}` +
                  (daysTo(release) > 0 ? ` · em ${daysTo(release)} dia(s)` : "") +
                  `. Ainda não está em streaming em ${regionName}.`;
              } else if (theatrical.length &&
                  !digital.some((r) => r.date <= today)) {
                title2 = "🍿 Em cartaz nos cinemas";
                body2 = `Por enquanto só no cinema em ${regionName} — ainda não chegou ao streaming.`;
              } else if (release && daysTo(release) >= -120) {
                title2 = "🍿 Em cartaz nos cinemas";
                body2 = `Lançado em ${fmt(release)} e ainda sem streaming em ${regionName} — deve estar em cartaz nos cinemas.`;
              } else {
                title2 = "Onde assistir";
                body2 = `Sem streaming em ${regionName} por enquanto.`;
              }
            } else {
              const first = detail.first_air_date || "";
              const next = detail.next_episode_to_air;
              if (first && first > today) {
                title2 = "🎬 Ainda vai estrear";
                body2 = `Estreia em ${fmt(first)}` +
                  (daysTo(first) > 0 ? ` · em ${daysTo(first)} dia(s)` : "") + ".";
              } else {
                title2 = "Onde assistir";
                body2 = `Sem streaming em ${regionName} por enquanto.` +
                  (next?.air_date ? ` Próximo episódio: T${next.season_number} E${next.episode_number} em ${fmt(next.air_date)}.` : "");
              }
            }
            return (<>
              <Text style={s.h2}>{title2}</Text>
              <Text style={[s.body, { textAlign: "center" }]}>{body2}</Text>
            </>);
          })() : null)}
          {detail.images?.length ? <>
            <Text style={s.h2}>Imagens ({detail.images.length})</Text>
            <Text style={s.sub}>Toque numa imagem para usar como fundo do perfil. Segure para abrir e salvar no telefone.</Text>
            <View style={s.imageGrid}>
              {(showAllImages ? detail.images : detail.images.slice(0,2)).map((im,i)=>(
                <Tap key={i} style={s.imageCell}
                  onPress={async()=>{ await saveProfile({bg:`https://image.tmdb.org/t/p/w780${im.file_path}`});
                    Alert.alert("Capa atualizada 🎬","Esta imagem agora é a capa do seu perfil."); }}
                  onLongPress={()=>Linking.openURL(`https://image.tmdb.org/t/p/original${im.file_path}`)}>
                  <Image source={{uri:`https://image.tmdb.org/t/p/w342${im.file_path}`}} style={s.imageThumb} />
                </Tap>))}
</View>
            {detail.images.length>2 && (
              <Tap style={s.bigGhost} onPress={()=>setShowAllImages(!showAllImages)}>
                <Text style={s.bigGhostText}>{showAllImages?"Mostrar menos":`Ver todas as ${detail.images.length} imagens`}</Text>
                <Text style={s.amber}>{showAllImages?"↑":"↓"}</Text>
              </Tap>)}
          </> : null}
          {detail.media_type==="tv" && detail.seasons?.length ? <>
            <Text style={s.h2}>{detail.number_of_seasons} temporada(s) · {detail.number_of_episodes} episódios</Text>
            {detail.seasons.filter(x=>x.season_number>0).map(season=>{
              const seasonEps = episodes.filter(ep=>ep.season_number===season.season_number);
              const todayStr = todayLocal();
              const releasedEps = seasonEps.filter(ep=>ep.air_date && ep.air_date<=todayStr);
              const watchedInSeason = Object.keys(myState).filter(k=>{
                const m = k.match(new RegExp("^ep-" + detail.id + "-" + season.season_number + "-\\d+$"));
                return m && myState[k].watched;
              }).length;
              const seasonComplete = releasedEps.length
                ? releasedEps.every(ep=>myState[`ep-${detail.id}-${ep.season_number}-${ep.episode_number}`]?.watched)
                : (season.episode_count>0 && watchedInSeason>=season.episode_count);
              const isOpen = openSeason===season.season_number;
              const seasonPartial = !seasonComplete && watchedInSeason > 0;
              return (
              <View key={season.id}>
                <View style={s.libraryRow}>
                  <Tap style={{flex:1,flexDirection:"row",alignItems:"center",gap:14}}
                    onPress={async()=>{
                      setOpenSeason(isOpen?null:season.season_number);
                      if(!isOpen) loadSeasonEpisodes(detail.id, season.season_number);
                    }}>
                    {season.poster_path
                      ? <Image source={{uri:`https://image.tmdb.org/t/p/w185${season.poster_path}`}} style={s.seasonPoster} />
                      : <View style={[s.seasonPoster,s.posterFallback]}>
                          <Text style={s.posterText}>T{season.season_number}</Text></View>}
                    <View style={{flex:1}}>
                      <Text style={[s.body,{fontWeight:"800"}]}>Temporada {season.season_number}</Text>
                      <Text style={s.sub}>{season.episode_count} episódios
                        {season.air_date ? " · " + season.air_date.split("-").reverse().join("/") : ""}
                        {watchedInSeason ? ` · ${watchedInSeason} assistido(s)` : ""}</Text>
                      {season.episode_count ? (
                        <View style={s.progressTrack}><View style={[s.progressFill,
                          {width: Math.min(100, Math.round(watchedInSeason/season.episode_count*100))+"%"}]} /></View>
                      ) : null}
                    </View>
                    <Text style={s.amber}>{isOpen?"↑":"↓"}</Text>
                  </Tap>
                  <Tap onPress={()=>toggleSeasonWatched(season)}
                    accessibilityLabel={seasonComplete
                      ? `Temporada ${season.season_number} assistida — toque para desfazer`
                      : `Marcar temporada ${season.season_number} como assistida`}
                    style={[s.seasonCheck,
                      seasonComplete && {backgroundColor:C.amber,borderColor:C.amber},
                      seasonPartial && {backgroundColor:C.actionOn,borderColor:C.amber}]}>
                    <Text style={{fontSize:20,fontWeight:"900",
                      color: seasonComplete ? C.onAmber
                        : seasonPartial ? C.amberLight : C.muted}}>✓</Text>
                  </Tap>
                </View>
                {isOpen && (seasonLoading===season.season_number && seasonEps.length===0
                  ? <Text style={[s.body,{textAlign:"center"}]}>Carregando episódios…</Text>
                  : seasonEps.length===0
                    ? <Text style={[s.body,{textAlign:"center"}]}>Episódios ainda não anunciados para esta temporada.</Text>
                    : <>
              {seasonEps.map(ep=>{
                const eid = `ep-${detail.id}-${ep.season_number}-${ep.episode_number}`;
                const done = !!(myState[eid] && myState[eid].watched);
                return (
                  <View key={eid} style={s.episodeRow}>
                    <Tap onPress={()=>openEpisode({id:detail.id,media_type:"tv",title:detail.name||detail.title,poster_path:detail.poster_path},ep)}>
                      {ep.still_path
                        ? <Image source={{uri:`https://image.tmdb.org/t/p/w185${ep.still_path}`}} style={s.episodeThumb} />
                        : <View style={[s.episodeThumb,s.posterFallback]} />}
                    </Tap>
                    <Tap style={{flex:1}} onPress={()=>openEpisode({id:detail.id,media_type:"tv",title:detail.name||detail.title,poster_path:detail.poster_path},ep)}>
                      <Text style={[s.body,{fontWeight:"700"}]}>T{ep.season_number}E{ep.episode_number} · {ep.name}</Text>
                      <Text style={s.sub}>{ep.air_date||""}{ep.runtime?` · ${ep.runtime}min`:""} · toque para abrir</Text>
                    </Tap>
  <View style={s.row}>
                      {["😍","😢","😱","🤯"].map(f=>(
                        <Tap key={f} onPress={async()=>{
                          const base=myStateRef.current;
                          const next={...base,[eid]:{...(base[eid]||{}),feeling:f}};
                          myStateRef.current=next;
                          setMyState(next); await AsyncStorage.setItem("binge_my_state",JSON.stringify(next)); pushState(next);
                        }}><Text style={{fontSize:18,opacity:myState[eid]?.feeling===f?1:0.35}}>{f}</Text></Tap>))}
                    </View>
                    <Tap style={[s.checkBtn, done && s.checkOn]}
  onPress={async()=>{
                        if (!done && ep.air_date && ep.air_date > todayLocal()) {
                          Alert.alert("Ainda não lançou",
                            `Este episódio estreia em ${ep.air_date.split("-").reverse().join("/")}. Quando sair, você marca aqui.`);
                          return;
                        }
                        const previous = episodes.filter(x=>x.season_number===ep.season_number && x.episode_number<ep.episode_number
                          && (!x.air_date || x.air_date <= todayLocal())
                          && !(myStateRef.current[`ep-${detail.id}-${x.season_number}-${x.episode_number}`]?.watched));
                        const apply = async(markPrevious)=>{
                          const base = myStateRef.current;
                          const next={...base,[eid]:{...(base[eid]||{}),watched:!done,
                            runtime:ep.runtime||detail.episode_run_time?.[0]||45}};
                          const sk = "tv-" + detail.id;
                          next[sk] = { ...(next[sk] || {}), tracked: true,
                            meta: { id: detail.id, media_type: "tv",
                              title: detail.name || detail.title,
                              poster_path: detail.poster_path,
                              vote_average: detail.vote_average || 0 } };
                          if(markPrevious) previous.forEach(x=>{
                            const k=`ep-${detail.id}-${x.season_number}-${x.episode_number}`;
                            next[k]={...(next[k]||{}),watched:true,
                              runtime:x.runtime||detail.episode_run_time?.[0]||45};});
                          myStateRef.current = next;
                          setMyState(next);
                          updateNextEpisode(detail.id, null);
                          await AsyncStorage.setItem("binge_my_state",JSON.stringify(next));
                          pushState(next);
                        };
                        if(!done && previous.length){
                          Alert.alert("Marcar episódios anteriores como assistido?",
                            `Você está marcando o T${ep.season_number}E${ep.episode_number}. Quer marcar também os ${previous.length} episódio(s) anteriores desta temporada?`,
                            [{text:"Só este",onPress:()=>apply(false)},
                             {text:"Marcar anteriores",onPress:()=>apply(true)}]);
                        } else apply(false);
                      }}>
                      <Text style={{color:done?C.onAmber:C.amber,fontWeight:"800"}}>✓</Text>
                    </Tap>
                  </View>);
              })}
                      </>)}
              </View>);})}
            {detail.next_episode_to_air ? <Text style={s.amber}>Próximo: T{detail.next_episode_to_air.season_number}E{detail.next_episode_to_air.episode_number} · {detail.next_episode_to_air.air_date.split("-").reverse().join("/")}</Text> : null}
          </> : null}
          {detail.belongs_to_collection ? <>
            <Text style={s.h2}>Coleção</Text>
            <Tap style={s.watchCard} onPress={()=>openCollection(detail.belongs_to_collection)}>
              {detail.belongs_to_collection.poster_path
                ? <Image source={{uri:`https://image.tmdb.org/t/p/w342${detail.belongs_to_collection.poster_path}`}} style={s.watchPoster} />
                : <View style={[s.watchPoster,s.posterFallback]} />}
              <View style={{flex:1}}>
                <Text style={[s.body,{fontWeight:"800",fontSize:15}]}>{detail.belongs_to_collection.name}</Text>
                <Text style={s.sub}>Toque para ver todos os filmes da coleção</Text>
              </View>
              <Text style={[s.amber,{fontSize:20}]}>›</Text>
            </Tap>
          </> : null}
          {detail.crew?.length ? <>
            <Text style={s.h2}>Equipe</Text>
            {detail.crew.map((c,i)=><Text key={i} style={s.body}>{c.name} — {c.job}</Text>)}
          </> : null}
          {detail.cast?.length ? <>
            <Text style={s.h2}>Elenco principal</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {detail.cast.map((c) => (
                <Tap key={c.id} style={s.castCard}
                  onPress={() => openDetail({ id: c.id, media_type: "person" })}>
                  {c.profile_path
                    ? <Image source={{ uri: `https://image.tmdb.org/t/p/w185${c.profile_path}` }} style={s.castPhoto} />
                    : <View style={[s.castPhoto, s.posterFallback]}><Text style={s.posterText}>{c.name[0]}</Text></View>}
                  <Text style={s.tileTitle} numberOfLines={2}>{c.name}</Text>
                  <Text style={s.amber} numberOfLines={1}>{c.character}</Text>
                </Tap>
              ))}
            </ScrollView>
          </> : null}
          {detail.similar?.length ? <>
            <Text style={s.h2}>Semelhantes</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {detail.similar.map((x) => (
                <Tap key={x.id} style={s.castCard} onPress={() => openDetail(x)}>
                  {x.poster_path
                    ? <Image source={{ uri: `https://image.tmdb.org/t/p/w185${x.poster_path}` }} style={s.castPhoto} />
                    : <View style={[s.castPhoto, s.posterFallback]}><Text style={s.posterText}>{x.title||x.name}</Text></View>}
                  <Text style={s.tileTitle} numberOfLines={2}>{x.title || x.name}</Text>
                  <Text style={s.amber}>★ {(x.vote_average||0).toFixed(1)} · {x.media_type === "tv" ? "Série" : "Filme"}{(x.release_date || x.first_air_date) ? " · " + (x.release_date || x.first_air_date).slice(0,4) : ""}</Text>
                </Tap>))}
            </ScrollView>
          </> : null}
          {detail.credits?.length ? <>
            <Text style={s.h2}>Filmografia</Text>
            {detail.credits.map((c) => (
              <Tap key={c.media_type + c.id} style={s.bigGhost} onPress={() => openDetail(c)}>
                <Text style={s.bigGhostText}>{c.title || c.name}</Text>
                <Text style={s.amber}>★ {(c.vote_average || 0).toFixed(1)}</Text>
              </Tap>
            ))}
          </> : null}
          {!detail.person && (() => {
            const mine = myState[detail.media_type + "-" + detail.id] || {};
            return (<>
              <Tap style={s.bigGhost} onPress={() => Linking.openURL(
                "https://www.rottentomatoes.com/search?search=" +
                encodeURIComponent((detail.original_title || detail.original_name ||
                  detail.title || detail.name || "") + " " +
                  String(detail.release_date || detail.first_air_date || "").slice(0, 4)))}>
                <Text style={s.bigGhostText}>🍅 Pontuação da crítica no Rotten Tomatoes</Text>
                <Text style={s.amber}>↗</Text>
              </Tap>
              <Text style={s.h2}>Sua classificação</Text>
              <View style={[s.row,{alignItems:"center"}]}>
                {Array.from({ length: prefs.ratingScale }, (_, i) => i + 1).map((n) => {
                  const filled = prefs.ratingScale === 10
                    ? (mine.rating || 0) * 2 >= n : (mine.rating || 0) >= n;
                  const value = prefs.ratingScale === 10 ? n / 2 : n;
                  const isCurrent = prefs.ratingScale === 10
                    ? n === (mine.rating || 0) * 2 : n === mine.rating;
                  return (
                  <Tap key={n}
                    style={[s.starBtn, prefs.ratingScale === 10 &&
                      { width: 30, height: 40, borderRadius: 15, marginRight: 2 }]}
                    onPress={() => updateMy(detail,
                      { rating: isCurrent ? 0 : value, watched: true })}>
                    <Text style={[s.star, filled && s.starOn,
                      prefs.ratingScale === 10 && { fontSize: 17 }]}>
                      {prefs.ratingSymbol === "heart" ? (filled ? "♥" : "♡") : "★"}
                    </Text>
                  </Tap>);
                })}
                {mine.rating ? <Text style={s.amber}>
                  {prefs.ratingScale === 10 ? mine.rating * 2 : mine.rating}/{prefs.ratingScale}
                </Text> : null}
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
<Tap style={s.bigGhost} onPress={async () => {
                if (!comment.trim()) return;
                const body = comment.trim();
                if (hasOffensiveWord(body)) {
                  Alert.alert("Comentário bloqueado",
                    "Seu comentário contém palavras ofensivas e não foi publicado. Edite e tente de novo.");
                  return;
                }
                setComment("");
                if (!session) {
                  updateMy(detail, { comments: [...(mine.comments || []), body] });
                  Alert.alert("Comentário salvo neste aparelho",
                    "Entre na sua conta para o comentário aparecer para a comunidade.");
                } else if (sbKey) {
                  try {
                    const r = await fetch(`${sbUrl}/rest/v1/comments`, { method: "POST",
                      headers: { apikey: sbKey, Authorization: `Bearer ${session.access_token}`,
                        "Content-Type": "application/json", Prefer: "return=representation" },
                      body: JSON.stringify({ user_id: session.user.id, tmdb_id: detail.id,
                        media_type: detail.media_type, body, spoiler: spoilerOn }) });
                    if (!r.ok) throw new Error("comments " + r.status);
                    const rows = await r.json().catch(() => null);
                    const row = Array.isArray(rows) && rows[0]
                      ? rows[0]
                      : { body, spoiler: spoilerOn, user_id: session.user.id };
                    setCommunity((prev) => [row, ...prev]);
                  } catch(e) {
                    Alert.alert("Não consegui publicar",
                      "O servidor não confirmou o comentário. Confira a conexão e tente de novo.");
                  }
                }
              }}><Text style={s.bigGhostText}>Publicar comentário</Text><Text style={s.amber}>→</Text></Tap>
              <Tap style={s.actionPill} onPress={()=>setSpoilerOn(!spoilerOn)}>
                <Text style={s.actionText}>{spoilerOn?"⚠️ Com spoiler":"Sem spoiler"}</Text>
              </Tap>
              <Text style={s.h2}>Comunidade ({community.length})</Text>
              {community.length===0
                ? <Text style={s.body}>Ninguém comentou ainda. Seja o primeiro — com conta logada, seu comentário aparece para todos.</Text>
                : community.filter(c=>!blocked.includes(c.user_id) && !reported.includes("comment:"+c.id)).map((c,i)=>(
                  <View key={i} style={s.card}>
                    {c.spoiler && prefs.hideSpoilers && !revealed[i]
                      ? <Tap onPress={()=>setRevealed({...revealed,[i]:true})}>
                          <Text style={s.amber}>⚠️ Spoiler — toque para revelar</Text></Tap>
                      : (/^https?:\/\/\S+\.(gif|png|jpe?g|webp)/i.test(c.body)
                          ? <Image source={{uri:c.body}} style={s.commentImage} />
                          : <Text style={s.body}>{c.body}</Text>)}
                    {c.user_id && c.user_id !== session?.user?.id ? (
                      <View style={[s.row,{marginTop:8}]}>
                        <Tap onPress={()=>reportContent("comment",{id:c.id,userId:c.user_id})}>
                          <Text style={s.sub}>⚑ Denunciar</Text></Tap>
                        <Tap onPress={()=>blockUser(c.user_id)}>
                          <Text style={s.sub}>⊘ Bloquear autor</Text></Tap>
                      </View>) : null}
                    {c.id && c.user_id === session?.user?.id ? (
                      <Tap style={{marginTop:8}} onPress={async()=>{
                        setCommunity(community.filter((x)=>x.id!==c.id));
                        if ((mine.comments || []).includes(c.body)) {
                          updateMy(detail, { comments: (mine.comments || []).filter((b) => b !== c.body) });
                        }
                        await fetch(`${sbUrl}/rest/v1/comments?id=eq.${c.id}`,
                          { method:"DELETE",
                            headers:{ apikey:sbKey, Authorization:`Bearer ${session.access_token}` } })
                          .catch(()=>{});
                      }}><Text style={s.sub}>🗑 Apagar meu comentário</Text></Tap>) : null}
                  </View>))}
              {lists.length ? <>
                <Text style={s.h2}>Adicionar a uma lista</Text>
                <View style={s.row}>
                  {lists.map((l,i)=>{
                    const already=(l.items||[]).some(x=>x.id===detail.id&&x.media_type===detail.media_type);
                    return (
                    <Tap key={i} style={[s.actionPill,already&&s.actionOn]} onPress={async()=>{
                      if(already){ Alert.alert("Já está na lista",`"${detail.title||detail.name}" já está em ${l.name}.`); return; }
                      const next=lists.map((x,j)=>j===i?{...x,items:[...(x.items||[]),
                        {id:detail.id,media_type:detail.media_type,title:detail.title||detail.name,poster_path:detail.poster_path}]}:x);
                      setLists(next); await AsyncStorage.setItem("binge_lists",JSON.stringify(next)); pushLists(next);
                      Alert.alert("Adicionado ✓",`"${detail.title||detail.name}" entrou em ${l.name}.`);
                    }}><Text style={s.actionText}>{already?"✓ ":"＋ "}{l.name}</Text></Tap>);})}
                </View>
              </> : null}
              <Tap style={s.bigGhost} onPress={()=>setShareCard(detail)}>
                <Text style={s.bigGhostText}>↗ Compartilhar este título</Text><Text style={s.amber}>Instagram · X</Text>
              </Tap>
            </>);
          })()}
        </ScrollView>
        </Animated.View>
        <View style={s.detailTopBar}>
          <Tap onPress={goBack} accessibilityLabel="Voltar">
            <Glass style={s.glassRound} pointerEvents="none"><Text style={s.roundText}>←</Text></Glass>
          </Tap>
          <View style={{ flex: 1 }} />
          {!detail.person && (
            <View style={[s.row, { flexWrap: "nowrap" }]}>
              <Tap onPress={() => setShareCard(detail)}
                accessibilityLabel="Compartilhar">
                <Glass style={s.glassRound} pointerEvents="none"><Text style={s.roundText}>↗</Text></Glass>
              </Tap>
              <Tap onPress={() => updateMy(detail,
                  { favorite: !isFavorite(myState[detail.media_type + "-" + detail.id] || {}) })}
                accessibilityLabel="Favoritar">
                <Glass style={s.glassRound} pointerEvents="none">
                  <Text style={[s.roundText, { color: C.amberLight }]}>
                    {isFavorite(myState[detail.media_type + "-" + detail.id] || {}) ? "★" : "☆"}
                  </Text>
                </Glass>
              </Tap>
            </View>)}
        </View>
        {renderSectionPage()}
      {renderSettings()}
      {renderShareCard()}
      </SafeAreaView>
    );
  }

  return (
    <SafeAreaView style={s.root}>
      <StatusBar style={C.dark ? "light" : "dark"} />
      <ThemeBackground />
      <Animated.View style={{ flex: 1, opacity: tabAnim,
        transform: [{ translateX: tabAnim.interpolate(
          { inputRange: [0, 1], outputRange: [22 * tabDirRef.current, 0] }) }] }}>
      <View style={[s.pad, tab === "Buscar" && { paddingBottom: 2 }]}>
        <Text style={s.brand}>● Binge Theory · v20:39</Text>
        <Text style={s.h1}>{tab}</Text>
        {tab === "Buscar" && (
          <>
            <Glass style={s.searchWrap} intensity={45}>
              <Text style={s.searchIcon}>🔍</Text>
              <TextInput ref={searchInputRef} style={s.searchInput}
                placeholder={discoverType === "users" ? "Procurar usuário por nome ou @…" : "Pesquisar filmes, séries, pessoas…"}
                placeholderTextColor={C.muted} value={query} onChangeText={search}
                returnKeyType="search" autoCorrect={false} />
              {query ? (
                <Tap onPress={() => search("")} accessibilityLabel="Apagar pesquisa"
                  hitSlop={10} style={s.searchClearBtn}>
                  <Text style={s.searchClear}>✕</Text>
                </Tap>) : null}
            </Glass>
            <Text style={s.sub}>{"Filmes, séries e pessoas reais · sem colar chave"}</Text>
            <View style={s.row}>
              {[["movie","Filmes"],["tv","Séries"],["users","Usuários"]].map(([v,label]) => (
                <Tap key={v} style={[s.genreChip, discoverType===v && s.pillOn]}
                  onPress={() => { setDiscoverType(v); setGenreFilter(null);
                    if (v === "users") { loadPeople();
                      if (query.trim().length >= 2) searchUsers(query); }
                    else if (query.trim().length >= 2) search(query, v);
                  }}>
                  <Text style={s.chipText}>{label}</Text>
                </Tap>))}
            </View>
          </>
        )}
        {tab !== "Buscar" && (
          <ScrollView showsVerticalScrollIndicator={false}
            decelerationRate="normal" scrollEventThrottle={16}>
            {tab === "Hoje" && (<>
              <Text style={s.sub}>Sua maratona, suas regras.</Text>
              <View style={s.row}>
                <Text style={s.pill}>{wantToWatchList().length} em Quero ver</Text>
                <Text style={s.pill}>{libraryTitles().filter(x=>x.media_type==="tv").length} séries</Text>
                <Text style={s.pill}>{libraryTitles().filter(x=>x.media_type==="movie").length} filmes</Text>
              </View>
              <Text style={s.h2}>Assistindo · Próximo</Text>
              {(()=>{ const watching=libraryTitles().filter(x=>x.media_type==="tv" && hasPendingReleasedEpisode(x));
                if (watching.length===0) return (
                  <Text style={[s.body,{textAlign:"center"}]}>Nenhum episódio lançado esperando por você. Quando sair um novo das suas séries, ele aparece aqui.</Text>);
                return (<>
                  {watching.map(x=>{
                    const isMarking = marking && marking.id===x.id;
                    const done=isMarking ? marking.done : watchedEpisodeCount(x.id);
                    const total=isMarking ? marking.total : (releasedInfo[x.id]?.releasedCount||done+1);
                    const pct=Math.min(100,Math.round(done/Math.max(total,1)*100));
                    const nextEp = nextEpisodes[x.id];
                    return (<View key={"watch"+x.id} style={s.watchCard}>
                      {isMarking && prefs.animations && (<>
                        <Animated.View pointerEvents="none" style={[s.sweep,{
                          opacity: sweepAnim.interpolate({inputRange:[0,0.35,1],outputRange:[0,0.22,0]})}]} />
                        <Animated.View pointerEvents="none" style={[s.markCheck,{
                          opacity: popAnim,
                          transform:[{scale: popAnim.interpolate({inputRange:[0,1],outputRange:[0.5,1]})}]}]}>
                          <Text style={s.markCheckText}>✓</Text>
                        </Animated.View>
                      </>)}
                      <Tap onPress={()=>key&&openDetail(x)}>
                        {x.poster_path
                          ? <Image source={{uri:`https://image.tmdb.org/t/p/w185${x.poster_path}`}} style={s.watchPoster} />
                          : <View style={[s.watchPoster,s.posterFallback]} />}
                      </Tap>
                      <Tap style={{flex:1}} onPress={()=>key&&openDetail(x)}>
                        <Text style={[s.body,{fontWeight:"800",fontSize:15}]}>{x.title}</Text>
                        <Text style={[s.body,{fontWeight:"700"}]} numberOfLines={2}>
                          {nextEp ? `T${nextEp.season} E${nextEp.episode}${nextEp.name ? " · " + nextEp.name : ""}`
                            : "Próximo episódio para assistir"}</Text>
                        <Text style={s.amber}>{done}/{total} episódios lançados</Text>
                        <View style={s.progressTrack}><View style={[s.progressFill,{width:pct+"%"}]} /></View>
                      </Tap>
                      <Tap style={[s.checkBtn, isMarking && s.checkOn]} onPress={()=>markNextEpisode(x)}
                        accessibilityLabel="Marcar próximo episódio como assistido">
                        <Text style={{color: isMarking ? C.onAmber : C.amber,fontWeight:"800",fontSize:20}}>✓</Text></Tap>
                    </View>);})}
                  <Text style={[s.sub,{textAlign:"center"}]}>Toque no ✓ para marcar o próximo episódio como assistido. Toque no pôster para abrir a série.</Text>
                </>); })()}
              <Text style={s.h2}>Em breve</Text>
              {calendar.length===0
                ? <Text style={s.body}>Episódios futuros das suas séries salvas aparecem aqui, com quantos dias faltam.</Text>
                : <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {calendar.slice(0,30).map((c,i)=>{
                      const days = c.air_date
                        ? Math.round((new Date(c.air_date+"T00:00:00") - new Date(todayLocal()+"T00:00:00"))/86400000)
                        : null;
                      return (<Tap key={i} style={s.soonCard}
                        onPress={()=>openDetail({id:c.id,media_type:c.media_type,title:c.title,poster_path:c.poster_path})}>
                        {c.poster_path
                          ? <Image source={{uri:`https://image.tmdb.org/t/p/w185${c.poster_path}`}} style={s.soonPoster} />
                          : <View style={[s.soonPoster,s.posterFallback]} />}
                        <Text style={[s.body,{textAlign:"center",fontWeight:"700"}]} numberOfLines={2}>{c.title}</Text>
                        <Text style={[s.sub,{textAlign:"center"}]}>{c.media_type==="movie" ? "Estreia do filme" : `T${c.season_number} E${c.episode_number}`} · {days===null?"data a anunciar":days<=0?"hoje":days===1?"amanhã":`em ${days} dias`}{c.finale?" · FINAL":""}</Text>
                      </Tap>);})}
                  </ScrollView>}
              <Tap style={s.bigPrimary} onPress={()=>{
                const today = todayLocal();
                const pool = wantToWatchList().filter((x) =>
                  (x.media_type === "movie" || x.media_type === "tv") &&
                  !(x.release_date && x.release_date > today) &&
                  !(x.first_air_date && x.first_air_date > today));
                if (!pool.length) {
                  Alert.alert("Nada na fila 🎬",
                    "Seu Quero ver está vazio (ou tudo já começou). Salve títulos no Buscar e eu sorteio um para agora.");
                  return;
                }
                openDetail(pool[Math.floor(Math.random()*pool.length)]);
              }}><Text style={s.bigPrimaryText}>✨ O que assistir agora?</Text></Tap>
              <Text style={s.h2}>Filmes — Para ver</Text>
              {(()=>{ const toWatch = wantToWatchList().filter(x=>x.media_type==="movie");
                if (toWatch.length===0) return (
                  <View style={s.emptyCard}>
                    <View style={s.emptyBadge}><Text style={s.emptyBadgeText}>✓</Text></View>
                    <Text style={[s.body,{textAlign:"center"}]}>Nenhum filme esperando. Adicione um filme ao Quero ver a partir da página dele e ele fica aqui, pronto para a próxima sessão.</Text>
                    <Tap onPress={()=>setTab("Buscar")}>
                      <Text style={[s.amber,{textAlign:"center",fontSize:15}]}>Descubra novos filmes</Text>
                    </Tap>
                  </View>);
                return (<ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {toWatch.map(x=>(
                    <Tap key={"fw"+x.id} style={s.soonCard} onPress={()=>openDetail(x)}>
                      {x.poster_path
                        ? <Image source={{uri:`https://image.tmdb.org/t/p/w185${x.poster_path}`}} style={s.soonPoster} />
                        : <View style={[s.soonPoster,s.posterFallback]}><Text style={s.posterText}>{x.title}</Text></View>}
                      <Text style={[s.body,{textAlign:"center",fontWeight:"700"}]} numberOfLines={2}>{x.title}</Text>
                      <Text style={[s.sub,{textAlign:"center"}]}>★ {(x.vote_average||0).toFixed(1)} no TMDB</Text>
                    </Tap>))}
                </ScrollView>); })()}
              <Tap style={s.bigPrimary} onPress={() => setTab("Buscar")}>
                <Text style={s.bigPrimaryText}>Buscar o que assistir</Text>
              </Tap>
            </>)}
            {tab === "Calendário" && (<>
              <Text style={s.sub}>Estreias de episódios e filmes da sua biblioteca, por data.</Text>
              {calendar.length===0
                ? <View style={s.emptyCard}>
                    <View style={s.emptyBadge}><Text style={s.emptyBadgeText}>▦</Text></View>
                    <Text style={[s.body,{textAlign:"center"}]}>Nada com data marcada por aqui. Salve séries e filmes no Quero ver e as próximas estreias aparecem neste calendário.</Text>
                    <Tap onPress={()=>setTab("Buscar")}>
                      <Text style={[s.amber,{textAlign:"center",fontSize:15}]}>Descubra o que assistir</Text>
                    </Tap>
                  </View>
                : (()=>{ const groups = [];
                    for (const c of calendar) {
                      const last = groups[groups.length-1];
                      if (last && last.date===c.air_date) last.items.push(c);
                      else groups.push({ date: c.air_date, items: [c] });
                    }
                    const weekdays = ["Domingo","Segunda-feira","Terça-feira","Quarta-feira","Quinta-feira","Sexta-feira","Sábado"];
                    const todayStr = new Date().toDateString();
                    const tomorrowStr = new Date(Date.now()+86400000).toDateString();
                    const headerFor = (iso) => {
                      const [y,m,dd] = String(iso).split("-").map(Number);
                      const dt = new Date(y, (m||1)-1, dd||1);
                      const label = `${String(dd).padStart(2,"0")}/${String(m).padStart(2,"0")}/${y}`;
                      if (dt.toDateString()===todayStr) return `Hoje, ${label}`;
                      if (dt.toDateString()===tomorrowStr) return `Amanhã, ${label}`;
                      return `${weekdays[dt.getDay()]}, ${label}`;
                    };
                    return groups.map(g=>(
                      <View key={g.date}>
                        <Text style={[s.h2,{textAlign:"left"}]}>{headerFor(g.date)}</Text>
                        {g.items.map((c,i)=>(
                          <Tap key={c.media_type+c.id+"-"+i} style={s.calRow}
                            onPress={()=>openDetail({id:c.id,media_type:c.media_type,title:c.title,poster_path:c.poster_path})}>
                            <View>
                              {c.poster_path
                                ? <Image source={{uri:`https://image.tmdb.org/t/p/w185${c.poster_path}`}} style={s.calPoster} />
                                : <View style={[s.calPoster,s.posterFallback]}><Text style={s.posterText}>{c.title}</Text></View>}
                              {c.finale && <View style={s.finaleBadge}><Text style={s.finaleText}>FINAL</Text></View>}
                            </View>
                            <View style={{flex:1}}>
                              <Text style={[s.body,{fontWeight:"800",fontSize:15}]}>{c.title}</Text>
                              <Text style={s.sub}>{c.media_type==="tv"
                                ? `T${c.season_number} E${c.episode_number}${c.ep_name ? " · " + c.ep_name : ""}`
                                : "Filme · estreia"}</Text>
                              {c.finale && <Text style={s.amber}>Final de temporada</Text>}
                            </View>
                            <Text style={s.amber}>›</Text>
                          </Tap>))}
                      </View>)); })()}
            </>)}
            {tab === "Premiações" && (<>
              <Text style={s.sub}>Toque numa premiação para abrir as categorias. Marque o que já viu e faça seu bolão de quem vai ganhar.</Text>
              <View style={{flexDirection:"row",flexWrap:"wrap",gap:12,marginTop:8}}>
              {AWARDS.map((a) => {
                const art = AWARD_ART.find((x) => a.name.includes(x.match)) ||
                  { emoji: "🏆", color: "#3a2a16", label: a.name };
                const selected = openAward === a.name;
                return (
                  <Tap key={a.name} onPress={()=>setOpenAward(selected?null:a.name)}
                    accessibilityLabel={a.name}
                    style={{width:"47%",aspectRatio:1,borderRadius:22,overflow:"hidden",
                      backgroundColor:art.color,
                      borderColor:selected?C.amber:C.border,
                      borderWidth:selected?2.5:1}}>
                    <View style={{position:"absolute",top:-34,right:-34,width:120,height:120,
                      borderRadius:60,backgroundColor:"rgba(255,255,255,0.14)"}} />
                    <View style={{position:"absolute",bottom:-46,left:-30,width:130,height:130,
                      borderRadius:65,backgroundColor:"rgba(0,0,0,0.28)"}} />
                    <View style={{flex:1,padding:16,justifyContent:"space-between"}}>
                      <Text style={{fontSize:44}}>{art.emoji}</Text>
                      <View>
                        <Text style={{color:"#fff",fontSize:17,fontWeight:"900",
                          letterSpacing:0.6}}>{art.label}</Text>
                        <Text style={{color:"rgba(255,255,255,0.88)",fontSize:12,marginTop:3}}>
                          {a.name.replace(art.label, "").replace(/^\s*·\s*/,"") || a.name}</Text>
                        <Text style={{color:"#ffd98a",fontSize:12,fontWeight:"800",marginTop:6}}>
                          {a.categories.length} categorias · {selected ? "fechar ↑" : "abrir ↓"}</Text>
                      </View>
                    </View>
                  </Tap>);
              })}
              </View>
              {AWARDS.filter((a)=>openAward===a.name).map((a) => (
                <View key={a.name} style={{marginTop:16}}>
                  <Text style={[s.h2,{textAlign:"center"}]}>🏆 {a.name}</Text>
{a.categories.map((cat)=>(
                    <View key={cat.name} style={s.catBox}>
                      <Tap onPress={()=>{ const opening=openCat!==a.name+cat.name; setOpenCat(opening?a.name+cat.name:null); if(opening) cat.items.forEach(resolveAwardItem); }}>
                        <View style={s.sectionHead}>
                          <Text style={[s.body,{fontWeight:"700",flex:1}]}>{cat.name}</Text>
                          <Text style={s.amber}>{openCat===a.name+cat.name?"↑":cat.items.length+" ↓"}</Text>
                        </View>
                      </Tap>
                      {openCat===a.name+cat.name && <>
                      {cat.items.map((title)=>{
                        const id="award-"+a.name+"-"+cat.name+"-"+title;
                        const done=!!(myState[id]&&myState[id].watched);
                        const pick=!!(myState[id]&&myState[id].pick);
                        return (
<View key={id} style={s.libraryRow}>
                            <Tap onPress={async()=>{
                              const hit=awardMedia[title.replace(/🏆/g,"").trim()] || await resolveAwardItem(title);
                              if(hit) openDetail(hit);
                              else Alert.alert("Sem página no TMDB", `"${title}" ainda não tem página no catálogo. O bolão e o ✓ funcionam mesmo assim.`);
                            }}>
                              {awardMedia[title.replace(/🏆/g,"").trim()]?.img
                                ? <Image source={{uri:`https://image.tmdb.org/t/p/w185${awardMedia[title.replace(/🏆/g,"").trim()].img}`}} style={s.awardThumb} />
                                : <View style={[s.awardThumb,s.posterFallback,{justifyContent:"center",alignItems:"center"}]}>
                                    <Text style={{fontSize:20}}>🎬</Text></View>}
                            </Tap>
                            <Tap style={{flex:1}} onPress={async()=>{
                              const hit=awardMedia[title.replace(/🏆/g,"").trim()] || await resolveAwardItem(title);
                              if(hit) openDetail(hit);
                              else Alert.alert("Sem página no TMDB", `"${title}" ainda não tem página no catálogo. O bolão e o ✓ funcionam mesmo assim.`);
                            }}><Text style={s.body}>{title} <Text style={s.amber}>›</Text></Text></Tap>
                            <Tap style={[s.checkBtn,done&&s.checkOn]} onPress={async()=>{
                              const next={...myState,[id]:{...(myState[id]||{}),watched:!done}};
                              setMyState(next); await AsyncStorage.setItem("binge_my_state",JSON.stringify(next)); pushState(next);
                            }}><Text style={{color:done?C.onAmber:C.amber,fontWeight:"800"}}>✓</Text></Tap>
                            <Tap style={[s.checkBtn,pick&&s.checkOn]} onPress={async()=>{
                              const next={...myState};
                              cat.items.forEach(t=>{const k="award-"+a.name+"-"+cat.name+"-"+t;
                                next[k]={...(next[k]||{}),pick:false};});
                              next[id]={...(next[id]||{}),pick:!pick};
                              setMyState(next); await AsyncStorage.setItem("binge_my_state",JSON.stringify(next)); pushState(next);
                            }}><Text style={{fontSize:16}}>🏆</Text></Tap>
                          </View>);
                      })}
<Text style={s.sub}>✓ = já vi · 🏆 = meu bolão</Text>
                      </>}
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
              <Text style={s.h2}>Feed de atividade</Text>
              <Tap style={s.bigGhost} onPress={loadFeed}>
                <Text style={s.bigGhostText}>Atualizar feed</Text><Text style={s.amber}>↻</Text>
              </Tap>
              {feed.length===0
                ? <Text style={s.body}>Siga pessoas e marque títulos como assistidos — a atividade aparece aqui, sem spoiler.</Text>
                : feed.filter(a=>!blocked.includes(a.user_id)).map(a=>(
                  <Tap key={a.id} style={s.watchCard}
                    onPress={()=>{ if (a.tmdb_id && a.media_type)
                      openDetail({id:a.tmdb_id,media_type:a.media_type,
                        title:a.payload?.title,poster_path:a.payload?.poster_path}); }}>
                    {a.payload?.poster_path
                      ? <Image source={{uri:`https://image.tmdb.org/t/p/w185${a.payload.poster_path}`}} style={s.watchPoster} />
                      : null}
                    <View style={{flex:1}}>
                      <Text style={s.body}>
                        <Text style={{fontWeight:"800",color:C.amberLight}}>
                          {a.author?.display_name || a.author?.username || "Cinéfilo"}</Text>
                        {" "}{a.kind==="rated"?"avaliou":a.kind==="liked"?"curtiu":a.kind==="list"?"criou a lista":"assistiu"}{" "}
                        <Text style={{fontWeight:"800"}}>{a.payload?.list_name || a.payload?.title || "Título"}</Text>
                      </Text>
                      <Text style={s.sub}>{a.payload?.rating?`${"★".repeat(Math.round(a.payload.rating))} · `:""}{a.payload?.season?`T${a.payload.season} E${a.payload.episode} · `:""}{timeAgo(a.created_at)}{a.tmdb_id?" · toque para abrir":""}</Text>
                    </View>
                  </Tap>))}
              {feedMsg ? <Text style={s.sub}>{feedMsg}</Text> : null}
              <Text style={s.h2}>Pessoas no Binge Theory</Text>
              <Tap style={s.bigGhost} onPress={loadPeople}>
                <Text style={s.bigGhostText}>Buscar pessoas</Text><Text style={s.amber}>↻</Text>
              </Tap>
              {people.length===0
                ? <Text style={s.body}>Toque em Buscar pessoas. Quem já criou conta aparece aqui para você seguir.</Text>
                : people.filter(u=>!blocked.includes(u.id)).map(u=>(
                  <View key={u.id} style={s.libraryRow}>
                    <Tap style={{flex:1,flexDirection:"row",alignItems:"center",gap:10}}
                      onPress={()=>openUserProfile(u)}>
                      {u.avatar_url
                        ? <Image source={{uri:u.avatar_url}} style={{width:44,height:44,borderRadius:22}} />
                        : <View style={s.libraryIcon}><Text style={s.shortcutIcon}>{u.avatar_emoji||"🎬"}</Text></View>}
                      <Text style={[s.body,{flex:1,fontWeight:"700"}]}>{u.display_name||u.username} <Text style={s.sub}>@{u.username}</Text></Text>
                    </Tap>
                    <Tap style={s.actionPill} onPress={()=>toggleFollow(u)}>
                      <Text style={s.actionText}>{following.includes(u.id)?"Seguindo":"Seguir"}</Text>
                    </Tap>
                  </View>))}
              <Text style={s.h2}>Listas públicas</Text>
              <Tap style={s.bigGhost} onPress={loadPublicLists}>
                <Text style={s.bigGhostText}>Explorar listas da comunidade</Text><Text style={s.amber}>↻</Text>
              </Tap>
              {publicLists===null
                ? <Text style={s.body}>Listas criadas pelos usuários aparecem aqui para explorar.</Text>
                : publicLists.length===0
                  ? <Text style={s.body}>Nenhuma lista pública ainda — crie a sua no Perfil, ela aparece aqui para todo mundo.</Text>
                  : publicLists.filter(l=>!blocked.includes(l.user_id) && !reported.includes("list:"+l.id)).map(l=>(
                    <Tap key={l.id} style={s.libraryRow} onPress={()=>openPublicList(l)}>
                      <View style={s.libraryIcon}><Text style={s.shortcutIcon}>☰</Text></View>
                      <Text style={[s.body,{flex:1,fontWeight:"700"}]}>{l.name}
                        <Text style={s.sub}>  por {l.owner?.display_name||l.owner?.username||"cinéfilo"} · {(l.list_items||[]).length} títulos</Text>
                      </Text>
                      <Text style={s.amber}>›</Text>
                    </Tap>))}
            </>)}
            {tab === "Perfil" && (<>
              <View style={[s.row, { flexWrap: "nowrap", justifyContent: "flex-end" }]}>
                <Tap accessibilityLabel="Compartilhar perfil"
                  onPress={() => Share.share({ message:
                    `🎬 ${profile.name} no Binge Theory — minha maratona, minhas regras.` })}>
                  <Glass style={s.glassRound} pointerEvents="none"><Text style={s.roundText}>↗</Text></Glass>
                </Tap>
                <Tap accessibilityLabel="Configurações"
                  onPress={() => setSettingsPage("menu")}>
                  <Glass style={s.glassRound} pointerEvents="none"><Text style={s.roundText}>⚙</Text></Glass>
                </Tap>
              </View>
              {(() => {
                const watchedEntries = Object.entries(myState).filter(([k,v]) => v.watched && !k.startsWith("award-"));
                const epWatched = validEpisodeEntries(myState);
                const movieWatched = watchedEntries.filter(([k]) => k.startsWith("movie-"));
                const seriesWatched = watchedEntries.filter(([k]) => k.startsWith("tv-") &&
                  !epWatched.some(([ek]) => ek.startsWith("ep-" + k.slice(3) + "-")));
                const watchedCount = epWatched.length + movieWatched.length + seriesWatched.length;
                const comments = Math.max(serverComments, Object.values(myState).reduce((n,v)=>n+((v.comments||[]).length),0));
                const ratings = Object.values(myState).filter(v=>v.rating).length;
                // XP só pelo que foi assistido: episódio 10, filme 25,
                // série inteira sem episódios individuais 100.
                const xp = epWatched.length*10 + movieWatched.length*25 +
                  seriesWatched.length*100;
                const lvl = levelFromXp(xp);
                const level = lvl.band;
                const library = libraryTitles();
                const films = library.filter(x=>x.media_type==="movie");
                const series = library.filter(x=>x.media_type==="tv");
                // Tempo real: duração guardada ao marcar; registros antigos
                // sem duração usam média de filme/episódio só como estimativa.
                const minutes = movieWatched.reduce((n,[,v])=>n+(v.runtime||110),0)
                  + epWatched.reduce((n,[,v])=>n+(v.runtime||45),0);
                const hours = Math.round(minutes/60);
                const achList = buildAchievements(achievementStats());
                const achDone = achList.filter(a=>a.unlocked).length;
                const topRated = library.filter(x=>myState[x.media_type+"-"+x.id]?.rating)
                  .sort((a,b)=>(myState[b.media_type+"-"+b.id].rating)-(myState[a.media_type+"-"+a.id].rating));
                return (<>
{profile.bg ? <Image source={{uri:profile.bg}} style={s.cover} /> : <View style={[s.cover,{backgroundColor:C.slate}]} />}
                  <Tap style={s.avatarRing} onPress={pickProfilePhoto}
                    accessibilityLabel="Trocar foto de perfil">
                    {profile.photo
                      ? <Image source={{uri:profile.photo}} style={s.avatarPhoto} />
                      : <Text style={{fontSize:52}}>{profile.avatar}</Text>}
                    <View style={{position:"absolute",right:-2,bottom:-2,width:34,height:34,
                      borderRadius:17,backgroundColor:C.amber,alignItems:"center",
                      justifyContent:"center",borderWidth:2,borderColor:C.coal}}>
                      <Text style={{fontSize:16}}>📷</Text>
                    </View>
                  </Tap>
                  <Text style={[s.sub,{textAlign:"center",marginTop:6}]}>
                    Toque na foto para trocar pela foto da galeria
                  </Text>
<Text style={[s.h1,{textAlign:"center"}]}>{profile.name || "Seu nome"}</Text>
<Text style={[s.sub,{textAlign:"center"}]}>{profile.instagram ? "@"+profile.instagram.replace(/^@+/,"") : "Cinéfilo do Binge Theory"}</Text>
<Tap style={[s.editBtn,{alignSelf:"center",marginVertical:8}]} onPress={()=>setEditingProfile(!editingProfile)}>
                    <Text style={s.actionText}>{editingProfile?"Fechar edição":"✏️ Editar perfil"}</Text>
                  </Tap>
                  {profile.bio ? <Text style={[s.body,{textAlign:"center"}]}>{profile.bio}</Text> : null}
                  <SocialButtons instagram={profile.instagram} x={profile.x} colors={C} />
                  <Tap style={s.libraryRow} accessibilityLabel="Abrir Conquistas"
                    onPress={()=>{ setAchievementsOpen(true); loadTitleMeta(); }}>
                    <View style={s.libraryIcon}><Text style={s.shortcutIcon}>🏆</Text></View>
                    <View style={{flex:1}}>
                      <Text style={[s.body,{fontWeight:"800",marginVertical:0}]}>Conquistas</Text>
                      <Text style={[s.sub,{marginBottom:0}]}>
                        {achDone} de {achList.length} medalhas · {Math.round(achDone/achList.length*100)}% da coleção</Text>
                      <View style={s.progressTrack}><View style={[s.progressFill,
                        {width: Math.round(achDone/achList.length*100)+"%"}]} /></View>
                    </View>
                    <Text style={s.amber}>›</Text>
                  </Tap>
                  <View style={s.statsGrid}>
                    {[[watchedCount,"Assistidos"],[movieWatched.length,"Filmes"],[hours+"h","Tempo total"],
                      [followCounts.seguindo,"Seguindo"],[followCounts.seguidores,"Seguidores"],[comments,"Comentários"]].map(([n,label])=>(
                      <View key={label} style={s.statBox}>
                        <Text style={s.statNum}>{n}</Text><Text style={s.sub}>{label}</Text>
                      </View>))}
                  </View>
                  {editingProfile && (<>
                  <Text style={s.h2}>Foto de perfil</Text>
                  <View style={[s.row,{justifyContent:"center"}]}>
                    <Tap style={[s.actionPill,s.actionOn]} onPress={pickProfilePhoto}>
                      <Text style={s.actionText}>📷 Escolher foto da galeria</Text></Tap>
                    {profile.photo ? (
                      <Tap style={s.actionPill} onPress={()=>saveProfile({photo:""})}>
                        <Text style={s.actionText}>Remover foto</Text></Tap>) : null}
                  </View>
                  <Text style={[s.sub,{textAlign:"center"}]}>
                    Ou toque direto na sua foto, lá em cima. Sem foto, vale o avatar de cinema abaixo.
                  </Text>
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
                  <Text style={s.h2}>Capa do perfil</Text>
                  <Text style={s.body}>Toque num pôster dos seus títulos para usar como capa. Na página de um filme/série, tocar numa imagem também define a capa.</Text>
                  {library.filter(x=>x.poster_path).length===0
                    ? <Text style={s.body}>Salve ou assista títulos para escolher a capa aqui.</Text>
                    : <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        {library.filter(x=>x.poster_path).slice(0,30).map(x=>(
                          <Tap key={"capa"+x.media_type+x.id} style={s.castCard}
                            onPress={async()=>{ await saveProfile({bg:`https://image.tmdb.org/t/p/w780${x.poster_path}`});
                              Alert.alert("Capa atualizada 🎬", `A capa do seu perfil agora é ${x.title}.`); }}>
                            <Image source={{uri:`https://image.tmdb.org/t/p/w342${x.poster_path}`}} style={s.castPhoto} />
                            <Text style={s.tileTitle} numberOfLines={1}>{x.title}</Text>
                          </Tap>))}
                      </ScrollView>}
                  {profile.bg ? (
                    <Tap style={[s.actionPill,{alignSelf:"center"}]} onPress={()=>saveProfile({bg:null})}>
                      <Text style={s.actionText}>Remover capa</Text></Tap>) : null}
                  <Text style={s.h2}>Avatar</Text>
                  <Text style={s.body}>Personagens e clima de cinema: heróis, vilões, cientistas malucos e clássicos.</Text>
                  <View style={s.row}>
                    {["🎬","🍿","🕶️","🤠","🦸","🦹","👽","🧙","🕵️","🚀","🎭","🧪","🛸","⚡","🛡️","👑","🤖","🧛","🐺","🦇"].map(a=>(
                      <Tap key={a} style={s.starBtn} onPress={()=>saveProfile({avatar:a,photo:""})}>
                        <Text style={{fontSize:24}}>{a}</Text></Tap>))}
                  </View>

</>)}
{(() => {
                    const favSeries = series.filter(x=>isFavorite(myState["tv-"+x.id]));
                    const favFilms = films.filter(x=>isFavorite(myState["movie-"+x.id]));
                    const Row = ({title, data, empty}) => (<>
                      <View style={s.sectionHead}>
                        <Text style={s.h2}>{title}</Text>
                        <Tap onPress={()=>setExpandRow(expandRow===title?null:title)}>
                          <Text style={s.amber}>{expandRow===title?"Mostrar menos":`Ver tudo (${data.length})`}</Text>
                        </Tap>
                      </View>
                      {data.length===0 ? <Text style={s.body}>{empty}</Text> : expandRow===title ? (
                        <View style={[s.row,{justifyContent:"flex-start"}]}>
                          {data.slice(0,90).map(x=>(
                            <Tap key={title+"all"+x.id} style={s.posterCard} onPress={()=>key&&openDetail(x)}>
                              {x.poster_path
                                ? <Image source={{uri:`https://image.tmdb.org/t/p/w342${x.poster_path}`}} style={s.posterBig} />
                                : <View style={[s.posterBig,s.posterFallback]}><Text style={s.posterText}>{x.title}</Text></View>}
                              <Text style={s.tileTitle} numberOfLines={1}>{x.title}</Text>
                            </Tap>))}
                        </View>
                      ) : (
                        <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                          {data.slice(0,12).map(x=>( 
                            <Tap key={title+x.id} style={s.posterCard} onPress={()=>key&&openDetail(x)}>
                              {x.poster_path
                                ? <Image source={{uri:`https://image.tmdb.org/t/p/w342${x.poster_path}`}} style={s.posterBig} />
                                : <View style={[s.posterBig,s.posterFallback]}><Text style={s.posterText}>{x.title}</Text></View>}
                              <View style={s.progressTrack}><View style={[s.progressFill,{width: (myState[x.media_type+"-"+x.id]?.watched ? 100 : releasedInfo[x.id]?.releasedCount ? Math.min(100, Math.round(watchedEpisodeCount(x.id)/releasedInfo[x.id].releasedCount*100)) : 0) + "%"}]} /></View>
                              <Text style={s.tileTitle} numberOfLines={1}>{x.title}</Text>
                            </Tap>))}
                        </ScrollView>)}
                    </>);
                    const seriesGroups = { assistindo: [], atualizadas: [],
                      comecar: [], concluidas: [], canceladas: [] };
                    series.forEach((x) => {
                      const meta = titleMeta["tv-" + x.id];
                      const info = releasedInfo[x.id] || (meta
                        ? { status: meta.status,
                            releasedCount: (meta.status === "Ended" || meta.status === "Canceled")
                              ? (meta.totalEps || 0) : 0,
                            seasons: meta.seasons }
                        : null);
                      const state = classifySeriesState(info,
                        watchedEpisodeCount(x.id),
                        !!(myState["tv-" + x.id] || {}).watched);
                      seriesGroups[state].push(x);
                    });
                    const groupLabels = [
                      ["assistindo", "▶ Ainda assistindo"],
                      ["atualizadas", "⏳ Atualizadas"],
                      ["comecar", "🌱 Ainda vai começar"],
                      ["concluidas", "🏁 Concluídas"],
                      ["canceladas", "🚫 Canceladas"]];
                    return (<>
                      <View style={s.sectionHead}>
                        <Text style={s.h2}>Minhas Séries ({series.length})</Text>
                        <Tap onPress={() => { setSeriesPageOpen(true); loadCalendar(); }}
                          hitSlop={12} style={{paddingVertical:8,paddingLeft:16}}>
                          <Text style={[s.amber,{fontSize:14}]}>Ver tudo ›</Text>
                        </Tap>
                      </View>
                      {series.length === 0
                        ? <Text style={s.body}>Nenhuma série ainda. Salve, assista ou favorite uma série e ela aparece aqui.</Text>
                        : <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                            {(seriesGroups.assistindo.length
                              ? seriesGroups.assistindo : series).slice(0,12).map(x=>(
                              <Tap key={"ms"+x.id} style={s.posterCard} onPress={()=>openDetail(x)}>
                                {x.poster_path
                                  ? <Image source={{uri:`https://image.tmdb.org/t/p/w342${x.poster_path}`}} style={s.posterBig} />
                                  : <View style={[s.posterBig,s.posterFallback]}><Text style={s.posterText}>{x.title}</Text></View>}
                                <Text style={s.tileTitle} numberOfLines={1}>{x.title}</Text>
                              </Tap>))}
                          </ScrollView>}
                      <Row title="Séries favoritas" data={favSeries} empty="Toque em ☆ Favoritar numa série para ela ficar fixada aqui." />
                      <Row title="Meus filmes" data={films} empty="Nenhum filme ainda. Salve, assista ou favorite um filme e ele aparece aqui." />
                      <Row title="Filmes favoritos" data={favFilms} empty="Toque em ☆ Favoritar num filme para ele ficar fixado aqui." />
                    </>);
                  })()}
                  <Text style={s.h2}>Sua biblioteca</Text>
{[["◷","Histórico",watchedCount],["☰","Listas pessoais",lists.length],
                      ["♥","Avaliações",ratings],["★","Mais bem avaliados",topRated.length]].map(([icon,label,count])=>(
                      <Tap key={label} style={s.libraryRow}
                        onPress={()=>setLibrarySection(librarySection===label?null:label)}>
                        <View style={s.libraryIcon}><Text style={s.shortcutIcon}>{icon}</Text></View>
                        <Text style={[s.body,{flex:1,fontWeight:"700"}]}>{label}</Text>
                        <Text style={s.libraryCount}>{count}</Text>
                        <Text style={s.amber}>{librarySection===label?"↑":"›"}</Text>
                      </Tap>))}
                  {librarySection==="Histórico" && (
                    library.filter(x=>myState[x.media_type+"-"+x.id]?.watched).length===0
                      ? <Text style={s.body}>Nada assistido ainda.</Text>
                      : library.filter(x=>myState[x.media_type+"-"+x.id]?.watched).map(x=>(
                        <Tap key={"hist"+x.media_type+x.id} style={s.bigGhost} onPress={()=>openDetail(x)}>
                          <Text style={s.bigGhostText}>✓ {x.title}</Text>
                          <Text style={s.amber}>{x.media_type==="tv"?"Série":"Filme"}</Text>
                        </Tap>)))}
                  {librarySection==="Listas pessoais" && (
                    lists.length===0
                      ? <Text style={s.body}>Nenhuma lista ainda — crie em Minhas listas, abaixo.</Text>
                      : lists.map((l,i)=>(<Text key={"lp"+i} style={s.body}>☰ {l.name} · {(l.items||[]).length} títulos</Text>)))}
                  {librarySection==="Avaliações" && (
                    topRated.length===0
                      ? <Text style={s.body}>Nenhuma avaliação ainda.</Text>
                      : topRated.map(x=>(
                        <Tap key={"av"+x.media_type+x.id} style={s.bigGhost} onPress={()=>openDetail(x)}>
                          <Text style={s.bigGhostText}>{x.title}</Text>
                          <Text style={s.amber}>{"★".repeat(Math.round(myState[x.media_type+"-"+x.id].rating))}</Text>
                        </Tap>)))}
                  {librarySection==="Mais bem avaliados" && (
                    topRated.length===0
                      ? <Text style={s.body}>Avalie títulos para montar seu ranking.</Text>
                      : topRated.slice(0,10).map(x=>(
                        <Tap key={"mb"+x.media_type+x.id} style={s.bigGhost} onPress={()=>openDetail(x)}>
                          <Text style={s.bigGhostText}>{x.title}</Text>
                          <Text style={s.amber}>{"★".repeat(Math.round(myState[x.media_type+"-"+x.id].rating))}</Text>
                        </Tap>)))}
                  <Text style={s.h2}>Mais bem avaliados por você</Text>
                  {topRated.length===0?<Text style={s.body}>Avalie títulos para montar seu ranking.</Text>
                    :topRated.slice(0,30).map(x=>(<Tap key={"top"+x.id} style={s.bigGhost} onPress={()=>key&&openDetail(x)}>
                      <Text style={s.bigGhostText}>{x.title}</Text>
                      <Text style={s.amber}>{"★".repeat(Math.round(myState[x.media_type+"-"+x.id].rating))}</Text></Tap>))}
                  <Text style={s.h2}>Compartilhar</Text>
                  <TextInput style={s.search} placeholder="Seu @ do Instagram"
                    placeholderTextColor={C.muted} value={profile.instagram}
                    onChangeText={(t)=>saveProfile({instagram:t})} autoCapitalize="none" />
                  <Tap style={s.bigPrimary} onPress={()=>Share.share({
                    message:`🎬 No Binge Theory sou nível ${lvl.level} (${level}), com ${xp.toLocaleString("pt-PT")} XP, ${watchedCount} títulos/episódios assistidos e ${hours}h de cinema! ${profile.instagram?"@"+profile.instagram.replace("@",""):""}`})}>
                    <Text style={s.bigPrimaryText}>Compartilhar minha classificação</Text>
                  </Tap>
                  <Text style={s.sub}>Abre a folha de compartilhamento — escolha Instagram para postar ou mandar para os stories.</Text>
                  <Text style={s.h2}>Review do ano</Text>
                  <View style={s.card}>
                    <Text style={s.body}>Seu {new Date().getFullYear()} até agora: {watchedCount} títulos/episódios assistidos, {hours}h de tela, {ratings} avaliações, {comments} comentários, nível {lvl.level} ({level}).</Text>
                    <Text style={s.sub}>Em dezembro, o review completo do ano aparece aqui.</Text>
                  </View>
                </>);
              })()}
              <Text style={s.h2}>Minhas listas</Text>
              {lists.length===0
                ? <Text style={s.body}>Nenhuma lista ainda. Crie a primeira abaixo — ela fica pública no Social.</Text>
                : lists.map((l,i)=>(<View key={i} style={s.card}>
                <View style={s.sectionHead}>
                  <Text style={[s.body,{fontWeight:"800",flex:1}]}>{l.name}</Text>
                  <Tap onPress={()=>{
                    Alert.alert("Excluir lista", `Excluir "${l.name}"? Os títulos continuam na sua biblioteca.`,
                      [{text:"Cancelar",style:"cancel"},
                       {text:"Excluir",style:"destructive",onPress:async()=>{
                          const next=lists.filter((_,j)=>j!==i);
                          setLists(next);
                          await AsyncStorage.setItem("binge_lists",JSON.stringify(next));
                          deleteListServer(l.name);
                        }}]);
                  }}><Text style={s.sub}>🗑 Excluir</Text></Tap>
                </View>
                <Text style={s.sub}>{(l.items||[]).length} títulos · lista pública no Social · toque num título para abrir, ✕ para tirar da lista</Text>
                {(l.items||[]).map((x,j)=>(
                  <View key={j} style={[s.row,{alignItems:"center",flexWrap:"nowrap"}]}>
                    <Tap style={{flex:1}} onPress={()=>openDetail(x)}>
                      <Text style={s.body}>• {x.title}</Text></Tap>
                    <Tap onPress={async()=>{
                      const next=lists.map((y,k)=>k===i?{...y,items:(y.items||[]).filter((_,m)=>m!==j)}:y);
                      setLists(next);
                      await AsyncStorage.setItem("binge_lists",JSON.stringify(next));
                      removeListItemServer(l.name, x);
                    }}><Text style={s.sub}>✕</Text></Tap>
                  </View>))}
                {(l.items||[]).length===0
                  ? <Text style={s.body}>Lista vazia — abra um título e toque em "Adicionar a uma lista".</Text> : null}
                </View>))}
              <TextInput style={s.search} placeholder="Nome da nova lista (ex.: Maratona Nolan)"
                placeholderTextColor={C.muted} value={newList} onChangeText={setNewList} />
              <Tap style={s.bigGhost} onPress={createList}>
                <Text style={s.bigGhostText}>Criar lista</Text><Text style={s.amber}>＋</Text>
              </Tap>
              <Text style={s.h2}>Conta Binge Theory</Text>
              {session ? (<>
                <Text style={s.body}>Logado como {session.user?.email}</Text>
                <Tap style={s.bigGhost} onPress={() => syncAll(session)}>
                  <Text style={s.bigGhostText}>Sincronizar tudo</Text><Text style={s.amber}>↻</Text>
                </Tap>
                <Tap style={s.bigGhost} onPress={signOut}>
                  <Text style={s.bigGhostText}>Sair da conta</Text><Text style={s.amber}>→</Text>
                </Tap>
                <Tap style={s.bigGhost} onPress={deleteAccount}>
                  <Text style={[s.bigGhostText,{color:"#e07a5f"}]}>Excluir minha conta</Text><Text style={s.amber}>›</Text>
                </Tap>
              </>) : (<>
                <Text style={s.body}>Você está explorando sem conta. Entre para sincronizar sua lista, avaliações e comentários.</Text>
                <Tap style={s.bigPrimary} onPress={() => setShowLogin(true)}>
                  <Text style={s.bigPrimaryText}>Entrar / Criar conta</Text>
                </Tap>
              </>)}
              {authMsg ? <Text style={s.sub}>{authMsg}</Text> : null}
              <Text style={s.h2}>Ajuda e regras</Text>
              <Tap style={s.bigGhost} onPress={() => Linking.openURL(TERMS_URL)}>
                <Text style={s.bigGhostText}>Termos de Uso</Text><Text style={s.amber}>›</Text>
              </Tap>
              <Tap style={s.bigGhost} onPress={() => Linking.openURL(PRIVACY_URL)}>
                <Text style={s.bigGhostText}>Política de Privacidade</Text><Text style={s.amber}>›</Text>
              </Tap>
              <Tap style={s.bigGhost}
                onPress={() => Linking.openURL("mailto:" + SUPPORT_EMAIL + "?subject=Suporte%20Binge%20Theory")}>
                <Text style={s.bigGhostText}>Falar com o suporte</Text><Text style={s.amber}>›</Text>
              </Tap>
              {blocked.length ? (
                <Tap style={s.bigGhost} onPress={unblockAll}>
                  <Text style={s.bigGhostText}>Usuários bloqueados ({blocked.length}) — desbloquear todos</Text>
                  <Text style={s.amber}>›</Text>
                </Tap>) : null}
            </>)}
          </ScrollView>
        )}
      </View>
      {tab === "Buscar" && discoverType !== "users" && !query && (
        <ScrollView horizontal showsHorizontalScrollIndicator={false}
          style={{flexGrow:0,flexShrink:0}} decelerationRate="normal"
          contentContainerStyle={{flexDirection:"row",alignItems:"center",
            paddingHorizontal:16,gap:8,paddingVertical:8}}>
          {(discoverType==="tv"
            ? [["Todos",null],["Ação",10759],["Comédia",35],["Drama",18],["Mistério",9648],["Ficção",10765],["Romance",10749],["Animação",16]]
            : [["Todos",null],["Ação",28],["Comédia",35],["Drama",18],["Terror",27],["Ficção",878],["Romance",10749],["Animação",16]]
          ).map(([label,id])=>(
            <Tap key={label} style={[s.genreChip,{marginRight:0},genreFilter===id&&s.pillOn]}
              onPress={async()=>{
                const seq = ++searchSeqRef.current;
                setSearchHasMore(false);
                if (!id) { setGenreFilter(null); loadTrending(); return; }
                setLoading(true);
                try {
                  const r=await tmdb(`/discover/${discoverType==="movie"?"movie":"tv"}?with_genres=${id}&sort_by=popularity.desc`);
                  if (seq !== searchSeqRef.current) return;
                  setGenreFilter(id);
                  setItems((r.results||[]).map(x=>({...x,media_type:discoverType})));
                } catch (e) {
                  if (seq === searchSeqRef.current)
                    Alert.alert("Sem conexão", "Não consegui carregar esse gênero agora.");
                } finally { if (seq === searchSeqRef.current) setLoading(false); }
              }}><Text style={s.chipText}>{label}</Text></Tap>))}
        </ScrollView>
      )}
      {tab === "Buscar" && discoverType !== "users" && !query && !genreFilter && (
        <ScrollView contentContainerStyle={[s.pad,{paddingTop:6}]}
          decelerationRate="normal" scrollEventThrottle={16}
          showsVerticalScrollIndicator={false}>
          <View style={[s.sectionHead,{marginTop:14,marginBottom:6}]}>
            <Text style={[s.h2,{marginTop:0,marginBottom:0}]}>Listas prontas para você</Text>
          </View>
          <Text style={[s.sub,{textAlign:"center"}]}>
            Coleções montadas do catálogo — arraste para o lado e toque para abrir.
          </Text>
          <ScrollView horizontal showsHorizontalScrollIndicator={false}
            decelerationRate="fast" snapToInterval={202}
            contentContainerStyle={{paddingBottom:6}}>
            {CURATED_LISTS.map((list) => (
              <Tap key={list.id} onPress={() => openCuratedList(list)}
                accessibilityLabel={`Abrir lista ${list.title}`}
                style={{width:190,height:128,marginRight:12,borderRadius:C.layout.radius,
                  overflow:"hidden",backgroundColor:list.color,
                  borderColor:C.border,borderWidth:1}}>
                {curatedPreviews[list.id]
                  ? <Image source={{ uri: `https://image.tmdb.org/t/p/w500${curatedPreviews[list.id]}` }}
                      style={{position:"absolute",top:0,left:0,right:0,bottom:0,opacity:0.55}} />
                  : null}
                <View style={{flex:1,justifyContent:"flex-end",padding:14,gap:3,
                  backgroundColor:"rgba(0,0,0,0.38)"}}>
                  <Text style={{fontSize:24}}>{list.emoji}</Text>
                  <Text style={{color:"#fff",fontSize:17,fontWeight:"900"}} numberOfLines={2}>
                    {list.title}</Text>
                  <Text style={{color:"rgba(255,255,255,0.85)",fontSize:12}} numberOfLines={2}>
                    {list.subtitle}</Text>
                  <Text style={{color:C.amberLight,fontSize:12,fontWeight:"800"}}>
                    Ver lista ›</Text>
                </View>
              </Tap>))}
          </ScrollView>
          {sections.map((sec) => (
            <View key={sec.title} style={{marginBottom:30}}>
              <View style={[s.sectionHead,{marginTop:14,marginBottom:16}]}>
                <Text style={[s.h2,{marginTop:0,marginBottom:0}]}>{sec.title}</Text>
                <Tap onPress={() => setSectionPage(sec)} hitSlop={12}
                  style={{paddingVertical:8,paddingLeft:16}}
                  accessibilityLabel={`Ver todos: ${sec.title}`}>
                  <Text style={[s.amber,{fontSize:14}]}>Ver todos ›</Text>
                </Tap>
              </View>
              <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {sec.items.map((x) => (
                  <Tap key={sec.title+x.id} style={s.castCard} onPress={() => openDetail(x)}>
                    {x.poster_path
                      ? <Image source={{ uri: `https://image.tmdb.org/t/p/w185${x.poster_path}` }} style={s.castPhoto} />
                      : <View style={[s.castPhoto, s.posterFallback]}><Text style={s.posterText}>{displayTitle(x)}</Text></View>}
                    <Text style={s.tileTitle} numberOfLines={2}>{displayTitle(x)}</Text>
                    <Text style={s.amber}>★ {(x.vote_average||0).toFixed(1)}</Text>
                  </Tap>))}
              </ScrollView>
            </View>))}
          <Text style={s.h2}>🍅 Rotten Tomatoes</Text>
          <View style={s.card}>
            <Text style={s.body}>
              A pontuação da crítica do Rotten Tomatoes não tem fonte gratuita
              confiável para embutir no app — então não inventamos número.
              Toque para ver os mais bem avaliados pela crítica direto no RT;
              na página de cada título há o atalho para a nota dele lá.
            </Text>
            <Tap style={s.bigGhost} onPress={() => Linking.openURL(
              discoverType === "tv"
                ? "https://www.rottentomatoes.com/browse/tv_series_browse/sort:popular"
                : "https://www.rottentomatoes.com/browse/movies_in_theaters/sort:popular")}>
              <Text style={s.bigGhostText}>Top da crítica no Rotten Tomatoes</Text>
              <Text style={s.amber}>🍅 ↗</Text>
            </Tap>
          </View>
          {trailers.length ? (<>
            <Text style={s.h2}>Trailers populares</Text>
            <Text style={[s.sub,{textAlign:"center"}]}>Estreias e lançamentos atuais, trailer oficial</Text>
            <ScrollView horizontal showsHorizontalScrollIndicator={false}
              decelerationRate="fast" snapToInterval={292}>
              {trailers.map(({ item, key, label }) => (
                <Tap key={"tr"+item.id} style={{width:280,marginRight:12}}
                  onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${key}`)}
                  accessibilityLabel={`Assistir ao trailer de ${displayTitle(item)}`}>
                  <View>
                    <Image source={{ uri: `https://image.tmdb.org/t/p/w780${item.backdrop_path}` }}
                      style={{width:280,height:158,borderRadius:18,backgroundColor:C.petrol,
                        borderColor:C.border,borderWidth:1}} />
                    <View style={{position:"absolute",top:0,left:0,right:0,bottom:0,
                      alignItems:"center",justifyContent:"center"}}>
                      <View style={{width:56,height:56,borderRadius:28,
                        backgroundColor:"rgba(0,0,0,0.55)",borderColor:"rgba(255,255,255,0.7)",
                        borderWidth:1.5,alignItems:"center",justifyContent:"center"}}>
                        <Text style={{color:"#fff",fontSize:22,marginLeft:3}}>▶</Text>
                      </View>
                    </View>
                  </View>
                  <Text style={[s.tileTitle,{textAlign:"center"}]} numberOfLines={1}>{displayTitle(item)}</Text>
                  <Text style={[s.sub,{textAlign:"center"}]}>{label || "Trailer"} · {(item.release_date || item.first_air_date || "").slice(0,4)}</Text>
                </Tap>))}
            </ScrollView>
          </>) : null}
          {newsItems.length ? (<>
            <Text style={s.h2}>Últimas notícias</Text>
            <Text style={[s.sub,{textAlign:"center"}]}>
              Estreias e anúncios do catálogo TMDB
            </Text>
            {newsItems.map(({ item, kind, date }) => (
              <Tap key={"news"+item.id} style={s.calRow} onPress={() => openDetail(item)}>
                {item.backdrop_path || item.poster_path
                  ? <Image source={{ uri: `https://image.tmdb.org/t/p/w342${item.backdrop_path || item.poster_path}` }}
                      style={{width:104,height:64,borderRadius:12,backgroundColor:C.petrol}} />
                  : <View style={[s.libraryIcon,{width:104,height:64,borderRadius:12}]}>
                      <Text style={s.shortcutIcon}>🎬</Text></View>}
                <View style={{flex:1}}>
                  <Text style={s.amber}>{kind}{date ? " · " + date.split("-").reverse().join("/") : ""}</Text>
                  <Text style={[s.body,{fontWeight:"800",marginVertical:2}]} numberOfLines={1}>
                    {displayTitle(item)}</Text>
                  {item.overview
                    ? <Text style={s.sub} numberOfLines={2}>{item.overview}</Text> : null}
                </View>
                <Text style={s.amber}>›</Text>
              </Tap>))}
          </>) : null}
        </ScrollView>
      )}
      {tab === "Buscar" && discoverType !== "users" && (!!query || genreFilter) && (() => {
        const normQ = (t) => String(t || "").normalize("NFD")
          .replace(/[\u0300-\u036f]/g, "").toLowerCase().trim();
        const isExact = (x) => !!query && [x.title, x.name, x.original_title, x.original_name]
          .some((t) => normQ(t) === normQ(query));
        const primary = items.filter((x) => x.media_type === discoverType);
        const secondary = items.filter((x) =>
          x.media_type !== "person" && x.media_type !== discoverType);
        const peopleHits = items.filter((x) => x.media_type === "person");
        const Tile = ({ item }) => {
          const title = item.media_type === "person" ? item.name : displayTitle(item);
          const img = item.poster_path || item.profile_path;
          const exact = isExact(item);
          return (
            <Tap style={[s.tile, exact && s.tileExact]} onPress={() => openDetail(item)}>
              {img
                ? <Image source={{ uri: `https://image.tmdb.org/t/p/w342${img}` }} style={s.poster} />
                : <View style={[s.poster, s.posterFallback]}><Text style={s.posterText}>{title}</Text></View>}
              {exact ? <Text style={s.exactBadge}>★ Resultado principal</Text> : null}
              <Text style={s.tileTitle} numberOfLines={2}>{title}</Text>
              <Text style={s.amber}>
                {item.media_type === "person"
                  ? `${item.known_for_department === "Directing" ? "Direção" : item.known_for_department === "Acting" ? "Atuação" : (item.known_for_department || "Pessoa")}${item.known_for?.[0] ? " · " + (item.known_for[0].title || item.known_for[0].name || "") : ""}`
                  : `${item.media_type === "tv" ? "Série" : "Filme"}${(item.release_date || item.first_air_date) ? " · " + (item.release_date || item.first_air_date).slice(0,4) : ""} · ★ ${(item.vote_average || 0).toFixed(1)}`}
              </Text>
            </Tap>);
        };
        const Section = ({ title, data }) => data.length ? (<>
          <Text style={s.h2}>{title}</Text>
          <View style={s.resultsGrid}>
            {data.map((x) => <Tile key={x.media_type + x.id} item={x} />)}
          </View>
        </>) : null;
        return (
        <ScrollView contentContainerStyle={s.grid}
          decelerationRate="normal" scrollEventThrottle={16}
          showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {items.length === 0
            ? (loading
              ? <ActivityIndicator color={C.amber} size="large" />
              : <Text style={[s.body,{textAlign:"center"}]}>{query
                  ? `Nada encontrado para "${query}". Confira a grafia ou tente o título original em inglês.`
                  : "Nada neste gênero por aqui. Toque em Todos para voltar."}</Text>)
            : (<>
              <Section title={discoverType === "tv" ? "Séries" : "Filmes"} data={primary} />
              <Section title={discoverType === "tv" ? "Filmes" : "Séries"} data={secondary} />
              <Section title="Pessoas — atores, diretores e mais" data={peopleHits} />
            </>)}
          {searchHasMore ? (
            <Tap style={s.bigGhost} onPress={loadMoreSearch}>
              <Text style={[s.bigGhostText,{textAlign:"center"}]}>{loading ? "Carregando…" : "Carregar mais resultados"}</Text>
            </Tap>) : null}
        </ScrollView>);
      })()}
      {tab === "Buscar" && discoverType === "users" && (
        <ScrollView contentContainerStyle={[s.pad, { paddingTop: 6, paddingBottom: 130 }]}
          decelerationRate="normal" showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          {(() => {
            const searching = query.trim().length >= 2;
            const rows = searching ? (userResults || []) :
              people.filter((u) => !blocked.includes(u.id));
            return (<>
              <Text style={s.h2}>{searching ? "Usuários encontrados" : "Cinéfilos no Binge Theory"}</Text>
              {!searching
                ? <Text style={s.sub}>Procure pelo nome ou @ para seguir e ver o perfil, nível, listas e atividade.</Text>
                : null}
              {loading && searching
                ? <ActivityIndicator color={C.amber} size="large" />
                : rows.length === 0
                  ? <Text style={[s.body, { textAlign: "center" }]}>
                      {searching ? (userMsg || "Nenhum usuário encontrado.")
                        : "Ninguém por aqui ainda — quando criarem conta, aparecem nesta lista."}</Text>
                  : rows.map((u) => (
                    <View key={u.id} style={s.libraryRow}>
                      <Tap style={{ flex: 1, flexDirection: "row",
                          alignItems: "center", gap: 10 }}
                        onPress={() => openUserProfile(u)}>
                        {u.avatar_url
                          ? <Image source={{ uri: u.avatar_url }}
                              style={{ width: 48, height: 48, borderRadius: 24 }} />
                          : <View style={s.libraryIcon}>
                              <Text style={s.shortcutIcon}>{u.avatar_emoji || "🎬"}</Text></View>}
                        <View style={{ flex: 1 }}>
                          <Text style={[s.body, { fontWeight: "700", marginVertical: 0 }]}>
                            {u.display_name || u.username}</Text>
                          <Text style={[s.sub, { marginBottom: 0 }]}>@{u.username}
                            {userLevels[u.id]
                              ? ` · Nível ${userLevels[u.id].level} · ${userLevels[u.id].band}` : ""}</Text>
                        </View>
                      </Tap>
                      <Tap style={s.actionPill} onPress={() => toggleFollow(u)}>
                        <Text style={s.actionText}>
                          {following.includes(u.id) ? "Seguindo ✓" : "Seguir"}</Text>
                      </Tap>
                    </View>))}
            </>);
          })()}
        </ScrollView>
      )}
      </Animated.View>
      {episodeDetail && (
        <View style={s.episodeOverlay}
          {...swipeBack(goBack).panHandlers}>
          <ThemeBackground />
          <ScrollView>
            {episodeDetail.ep.still_path
              ? <Image source={{uri:`https://image.tmdb.org/t/p/w780${episodeDetail.ep.still_path}`}} style={s.backdrop} />
              : null}
            <View style={{padding:20,paddingTop:120,gap:10}}>
              <Tap style={s.genreChip} onPress={goBack}>
                <Text style={s.actionText}>‹ Voltar</Text></Tap>
              <Tap onPress={()=>{ const sr=episodeDetail.series;
                  openDetail({id:sr.id,media_type:"tv",title:sr.title,poster_path:sr.poster_path}); }}>
                <Text style={s.amber}>{(episodeDetail.series.title||"").toUpperCase()} ›</Text>
              </Tap>
              <Text style={s.h1}>T{episodeDetail.ep.season_number}E{episodeDetail.ep.episode_number}: {episodeDetail.ep.name}</Text>
              <Text style={s.body}>{episodeDetail.ep.air_date||""}{episodeDetail.ep.runtime?` · ${episodeDetail.ep.runtime}min`:""} · ★ {(episodeDetail.ep.vote_average||0).toFixed(1)}</Text>
              {episodeDetail.ep.overview
                ? (prefs.hideSpoilers &&
                    !(myState[`ep-${episodeDetail.series.id}-${episodeDetail.ep.season_number}-${episodeDetail.ep.episode_number}`] || {}).watched
                  ? <Text style={s.sub}>Sinopse oculta para não dar spoiler — marque o episódio como assistido ou desative em Configurações → Aparência.</Text>
                  : <Text style={s.body}>{episodeDetail.ep.overview}</Text>)
                : null}
              {(()=>{ const eid=`ep-${episodeDetail.series.id}-${episodeDetail.ep.season_number}-${episodeDetail.ep.episode_number}`;
                const st=myState[eid]||{};
                const save=async(patch)=>{
                  if ((patch.watched || patch.rating) && episodeDetail.ep.air_date &&
                      episodeDetail.ep.air_date > todayLocal()) {
                    Alert.alert("Ainda não lançou",
                      `Este episódio estreia em ${episodeDetail.ep.air_date.split("-").reverse().join("/")}.`);
                    return;
                  }
                  const base=myStateRef.current;
                  const sk="tv-"+episodeDetail.series.id;
                  const next={...base,[eid]:{...(base[eid]||{}),...patch,
                    runtime:episodeDetail.ep.runtime||st.runtime||45},
                    [sk]:{...(base[sk]||{}),tracked:true,
                      meta:{id:episodeDetail.series.id,media_type:"tv",
                        title:episodeDetail.series.title,
                        poster_path:episodeDetail.series.poster_path,
                        vote_average:0}}};
                  myStateRef.current=next;
                  setMyState(next);
                  updateNextEpisode(episodeDetail.series.id,null);
                  await AsyncStorage.setItem("binge_my_state",JSON.stringify(next)); pushState(next); };
                return (<>
                  <Tap style={[s.bigPrimary,{marginTop:4}]} onPress={()=>save({watched:!st.watched})}>
                    <Text style={s.bigPrimaryText}>{st.watched?"✓ Assistido — toque para desmarcar":"Marcar assistido"}</Text>
                  </Tap>
                  <View style={[s.row,{flexWrap:"nowrap"}]}>
                    <Tap style={s.smallBtn} onPress={()=>{
                      const img=episodeDetail.ep.still_path||episodeDetail.series.poster_path;
                      const msg=`🎬 ${episodeDetail.series.title} T${episodeDetail.ep.season_number}E${episodeDetail.ep.episode_number} — ${episodeDetail.ep.name} · Binge Theory`;
                      if(img) shareImageFile(img,msg); else Share.share({message:msg});
                    }}><Text style={s.smallBtnText}>Instagram / Story</Text></Tap>
                    <Tap style={s.smallBtn} onPress={()=>shareOnX(
                      `🎬 ${episodeDetail.series.title} T${episodeDetail.ep.season_number}E${episodeDetail.ep.episode_number} — ${episodeDetail.ep.name} · via Binge Theory`)}>
                      <Text style={s.smallBtnText}>Postar no X</Text></Tap>
                    <Tap style={s.smallBtn} onPress={()=>Share.share({
                      message:`🎬 ${episodeDetail.series.title} T${episodeDetail.ep.season_number}E${episodeDetail.ep.episode_number} — ${episodeDetail.ep.name} · Binge Theory`})}>
                      <Text style={s.smallBtnText}>Compartilhar</Text></Tap>
                  </View>
                  <Text style={s.h2}>Avalie este episódio</Text>
                  <View style={s.row}>
                    {[1,2,3,4,5,6,7,8,9,10].map(n=>(
                      <Tap key={n} onPress={()=>save({rating:n,watched:true})}>
                        <Text style={{fontSize:24,color:(st.rating||0)>=n?C.amber:"#5a4a33"}}>♥</Text>
                      </Tap>))}
                  </View>
                  <Text style={s.h2}>Como isso fez você se sentir?</Text>
                  <View style={s.row}>
                    {[["😍","Adorei"],["😂","Divertido"],["😱","Chocado"],["😢","Triste"],["😨","Com medo"],["🤔","Reflexivo"],["😡","Com raiva"],["🥱","Entediado"]].map(([f,label])=>(
                      <Tap key={label} style={[s.genreChip,st.feeling===f&&s.pillOn]} onPress={()=>save({feeling:f})}>
                        <Text style={s.actionText}>{f} {label}</Text></Tap>))}
                  </View>
                  <Text style={s.h2}>Comentários do episódio ({epComments.length})</Text>
                  {epComments.length===0
                    ? <Text style={s.body}>Ninguém comentou este episódio ainda. Seja o primeiro — sem spoiler, ou marque o aviso.</Text>
                    : epComments.filter(c=>!blocked.includes(c.user_id) && !reported.includes("comment:"+c.id)).map((c,i)=>(
                      <View key={i} style={s.libraryRow}>
                        <View style={{flex:1}}>
                          {c.spoiler && prefs.hideSpoilers && !revealedEp[i]
                            ? <Text style={s.amber} onPress={()=>setRevealedEp({...revealedEp,[i]:true})}>⚠️ Spoiler — toque para revelar</Text>
                            : /^https?:\/\/\S+\.(gif|png|jpe?g|webp)/i.test(c.body || "")
                              ? <Image source={{uri:c.body}} style={s.commentImage} />
                              : <Text style={s.body}>{c.body}</Text>}
                          {c.id && c.user_id === session?.user?.id ? (
                            <Tap onPress={async()=>{
                              setEpComments(epComments.filter((x)=>x.id!==c.id));
                              await fetch(`${sbUrl}/rest/v1/comments?id=eq.${c.id}`,
                                {method:"DELETE",headers:{apikey:sbKey,
                                  Authorization:`Bearer ${session.access_token}`}}).catch(()=>{});
                            }}><Text style={s.sub}>🗑 Apagar meu comentário</Text></Tap>) : null}
                        </View>
                        {c.user_id && c.user_id !== session?.user?.id ? (
                          <View>
                            <Tap onPress={()=>reportContent("comment",{id:c.id,userId:c.user_id})}>
                              <Text style={s.sub}>⚑ Denunciar</Text></Tap>
                            <Tap onPress={()=>blockUser(c.user_id)}>
                              <Text style={s.sub}>⊘ Bloquear</Text></Tap>
                          </View>) : null}
                      </View>))}
                  <TextInput style={s.input} placeholder="Comentar este episódio… (cole link de imagem/GIF para postar)"
                    placeholderTextColor="#8a7a5c" value={epComment} onChangeText={setEpComment} />
                  <View style={[s.row,{flexWrap:"nowrap"}]}>
                    <Tap style={[s.smallBtn,!epSpoilerOn&&s.actionOn]} onPress={()=>setEpSpoilerOn(false)}>
                      <Text style={s.smallBtnText}>Sem spoiler</Text></Tap>
                    <Tap style={[s.smallBtn,epSpoilerOn&&s.actionOn]} onPress={()=>setEpSpoilerOn(true)}>
                      <Text style={s.smallBtnText}>⚠️ Com spoiler</Text></Tap>
                  </View>
                  <Tap style={[s.bigPrimary,{marginTop:10,marginBottom:24}]} onPress={async()=>{
                      const body=epComment.trim(); if(!body) return;
                      if (hasOffensiveWord(body)) {
                        Alert.alert("Comentário bloqueado",
                          "Seu comentário contém palavras ofensivas e não foi publicado. Edite e tente de novo.");
                        return;
                      }
                      if(!session?.access_token){
                        Alert.alert("Entre na sua conta",
                          "Comentário de episódio aparece para a comunidade com conta logada.");
                        return;
                      }
                      setEpComment("");
                      try{
                        const r=await fetch(`${sbUrl}/rest/v1/comments`,{method:"POST",
                          headers:{apikey:sbKey,Authorization:`Bearer ${session.access_token}`,"Content-Type":"application/json",Prefer:"return=representation"},
                          body:JSON.stringify({user_id:session.user.id,tmdb_id:episodeDetail.series.id,media_type:"tv",
                            season:episodeDetail.ep.season_number,episode:episodeDetail.ep.episode_number,
                            body,spoiler:epSpoilerOn})});
                        if(!r.ok) throw new Error("comments");
                        const rows=await r.json().catch(()=>null);
                        const row=Array.isArray(rows)&&rows[0]?rows[0]
                          :{body,spoiler:epSpoilerOn,user_id:session.user.id};
                        setEpComments((prev)=>[row,...prev]);
                      }catch(err){
                        Alert.alert("Não consegui publicar","O servidor não confirmou o comentário.");
                      }
                    }}><Text style={s.bigPrimaryText}>Publicar comentário</Text></Tap>
                </>); })()}
            </View>
          </ScrollView>
        </View>)}

      {collectionDetail && (
        <View style={s.episodeOverlay} {...swipeBack(goBack).panHandlers}>
        <ThemeBackground />
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={{padding:20,paddingTop:104,gap:10}}>
              <Tap style={s.genreChip} onPress={goBack}>
                <Text style={s.actionText}>‹ Voltar</Text></Tap>
              {collectionDetail.backdrop_path
                ? <Image source={{uri:`https://image.tmdb.org/t/p/w780${collectionDetail.backdrop_path}`}} style={s.hero} />
                : collectionDetail.poster_path
                  ? <Image source={{uri:`https://image.tmdb.org/t/p/w342${collectionDetail.poster_path}`}} style={[s.castPhoto,{alignSelf:"center"}]} /> : null}
              <Text style={[s.h1,{textAlign:"center"}]}>{collectionDetail.name}</Text>
              {collectionDetail.loading
                ? <><ActivityIndicator color={C.amber} size="large" />
                    <Text style={[s.body,{textAlign:"center"}]}>Carregando os filmes da coleção…</Text></>
                : collectionDetail.parts.length===0
                  ? <Text style={[s.body,{textAlign:"center"}]}>Não consegui listar os filmes desta coleção agora. Confira a conexão e tente de novo.</Text>
                  : <View style={s.calendarGrid}>
                      {collectionDetail.parts.map((x)=>(
                        <Tap key={x.id} style={s.calendarCell}
                          onPress={()=>openDetail(x)}>
                          {x.poster_path
                            ? <Image source={{uri:`https://image.tmdb.org/t/p/w342${x.poster_path}`}} style={s.calendarPoster} />
                            : <View style={[s.calendarPoster,s.posterFallback]}><Text style={s.posterText}>{x.title}</Text></View>}
                          <Text style={[s.body,{textAlign:"center",fontWeight:"700"}]} numberOfLines={2}>{x.title}</Text>
                          <Text style={[s.amber,{textAlign:"center"}]}>{(x.release_date||"").slice(0,4)} · ★ {(x.vote_average||0).toFixed(1)}</Text>
                          <Text style={[s.sub,{textAlign:"center"}]}>{myState["movie-"+x.id]?.watched?"✓ Assistido":"Toque para abrir"}</Text>
                        </Tap>))}
                    </View>}
            </View>
          </ScrollView>
        </View>
      )}
      {onboardStep !== null && (() => {
        const slides = [
          { icon: "🎬", title: "Bem-vindo ao Binge Theory",
            body: "Sua maratona, suas regras. Acompanhe filmes e séries, episódio por episódio, sem perder onde parou." },
          { icon: "🔍", title: "Descubra o que assistir",
            body: "Em Buscar: em alta, estreias, top de cada streaming e prêmios com bolão. Toque num título para ver trailer, elenco e onde assistir." },
          { icon: "🍿", title: "Marque, avalie, comente",
            body: "Quero ver, assistido, curtir e sua nota. Comentários com proteção de spoiler — ninguém estraga sua série." },
          { icon: "👥", title: "Cinema é social",
            body: "Siga amigos, veja a atividade deles no feed e explore listas da comunidade. Crie sua conta para sincronizar tudo em qualquer aparelho." },
        ];
        const slide = slides[onboardStep];
        const last = onboardStep === slides.length - 1;
        const finish = async () => {
          setOnboardStep(null);
          await AsyncStorage.setItem("binge_onboarded", "1");
        };
        return (
          <View style={s.episodeOverlay}>
        <ThemeBackground />
            <View style={{flex:1,justifyContent:"center",padding:28,gap:16}}>
              <Text style={{fontSize:72,textAlign:"center"}}>{slide.icon}</Text>
              <Text style={[s.h1,{textAlign:"center"}]}>{slide.title}</Text>
              <Text style={[s.body,{textAlign:"center",fontSize:16,lineHeight:24}]}>{slide.body}</Text>
              <View style={{flexDirection:"row",justifyContent:"center",gap:8,marginVertical:8}}>
                {slides.map((_,i)=>(
                  <View key={i} style={{width:i===onboardStep?22:8,height:8,borderRadius:4,
                    backgroundColor:i===onboardStep?C.amber:"#3a2f22"}} />
                ))}
              </View>
              <Tap style={s.bigPrimary}
                onPress={()=> last ? finish() : setOnboardStep(onboardStep+1)}>
                <Text style={s.bigPrimaryText}>{last ? "Começar 🍿" : "Continuar"}</Text>
              </Tap>
              {!last && (
                <Tap onPress={finish}>
                  <Text style={[s.sub,{textAlign:"center"}]}>Pular</Text>
                </Tap>)}
            </View>
          </View>
        );
      })()}
      {openList && (
        <View style={s.episodeOverlay} {...swipeBack(goBack).panHandlers}>
        <ThemeBackground />
          <ScrollView showsVerticalScrollIndicator={false}>
            <View style={{padding:20,paddingTop:104,gap:10}}>
              <Tap style={s.genreChip} onPress={goBack}>
                <Text style={s.actionText}>‹ Voltar</Text></Tap>
              <Text style={s.h1}>{openList.name}</Text>
              <Text style={s.sub}>por {openList.owner?.display_name||openList.owner?.username||"cinéfilo"}</Text>
              {openList.user_id && openList.user_id !== session?.user?.id ? (
                <View style={s.row}>
                  <Tap style={s.genreChip}
                    onPress={()=>{ reportContent("list",{id:openList.id,userId:openList.user_id}); goBack(); }}>
                    <Text style={s.actionText}>⚑ Denunciar lista</Text></Tap>
                  <Tap style={s.genreChip}
                    onPress={()=>{ const uid=openList.user_id, nm=openList.owner?.display_name||openList.owner?.username; goBack(); blockUser(uid, nm); }}>
                    <Text style={s.actionText}>⊘ Bloquear autor</Text></Tap>
                </View>) : null}
              {openList.loading
                ? <Text style={s.body}>Carregando títulos…</Text>
                : openList.items.length===0
                  ? <Text style={s.body}>Esta lista ainda está vazia.</Text>
                  : openList.items.map((x,i)=>(
                    <Tap key={i} style={s.libraryRow}
                      onPress={()=>openDetail(x)}>
                      {x.poster_path
                        ? <Image source={{uri:`https://image.tmdb.org/t/p/w185${x.poster_path}`}}
                            style={{width:44,height:66,borderRadius:10}} />
                        : <View style={s.libraryIcon}><Text style={s.shortcutIcon}>🎬</Text></View>}
                      <Text style={[s.body,{flex:1,fontWeight:"700"}]}>{x.title}</Text>
                      <Text style={s.amber}>{x.media_type==="tv"?"Série":"Filme"} · ★ {(x.vote_average||0).toFixed(1)}</Text>
                    </Tap>))}
            </View>
          </ScrollView>
        </View>
      )}
      {visitProfile && (() => {
        const vp = visitProfile;
        const acts = vp.titles || [];
        // Séries/Filmes: biblioteca pública (RPC) quando disponível;
        // senão, títulos únicos da atividade pública dele.
        const libRows = vp.library && vp.library.length ? vp.library.map((r) => ({
          id: r.tmdb_id, media_type: r.media_type, title: r.title,
          poster_path: r.poster_path }))
          : [...new Map(acts.filter((a) => a.tmdb_id)
              .map((a) => [a.media_type + "-" + a.tmdb_id, {
                id: a.tmdb_id, media_type: a.media_type,
                title: a.payload?.title, poster_path: a.payload?.poster_path }]))
              .values()];
        const vpSeries = libRows.filter((x) => x.media_type === "tv");
        const vpFilms = libRows.filter((x) => x.media_type === "movie");
        const li = vp.levelInfo;
        const estMinutes = li ? li.episodes * 45 + li.movies * 110 : 0;
        const estHours = Math.round(estMinutes / 60);
        const tempo = estHours >= 24
          ? `${Math.floor(estHours / 24)}d ${estHours % 24}h` : `${estHours}h`;
        // Troféus estimados pelos números públicos conhecidos.
        const trophies = li ? buildAchievements({
          episodes: li.episodes, movies: li.movies, hours: estHours,
          seasons: 0, seriesDone: 0, ratings: 0, comments: vp.comments || 0,
          lists: (vp.lists || []).length, followers: vp.seguidores || 0,
          following: vp.seguindo || 0, genres: 0, decades: 0, countries: 0,
          level: li.level, favorites: 0, fiveStars: 0, oneStars: 0,
          oldFilms: 0, animation: 0, profileComplete: 0 })
          .filter((a) => a.unlocked).length : 0;
        const PosterRow = ({ title, data }) => data.length ? (<>
          <View style={s.sectionHead}>
            <Text style={s.h2}>{title}</Text>
            <Tap onPress={() => setVisitExpand(visitExpand === title ? null : title)}>
              <Text style={s.amber}>
                {visitExpand === title ? "Mostrar menos" : `Ver tudo (${data.length})`}</Text>
            </Tap>
          </View>
          {visitExpand === title
            ? <View style={[s.row, { justifyContent: "flex-start" }]}>
                {data.map((x) => (
                  <Tap key={title + "all" + x.id} style={s.posterCard}
                    onPress={() => openDetail(x)}>
                    {x.poster_path
                      ? <Image source={{ uri: `https://image.tmdb.org/t/p/w342${x.poster_path}` }}
                          style={s.posterBig} />
                      : <View style={[s.posterBig, s.posterFallback]}>
                          <Text style={s.posterText}>{x.title}</Text></View>}
                    <Text style={s.tileTitle} numberOfLines={1}>{x.title}</Text>
                  </Tap>))}
              </View>
            : <ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {data.map((x) => (
                  <Tap key={title + x.id} style={s.posterCard}
                    onPress={() => openDetail(x)}>
                    {x.poster_path
                      ? <Image source={{ uri: `https://image.tmdb.org/t/p/w342${x.poster_path}` }}
                          style={s.posterBig} />
                      : <View style={[s.posterBig, s.posterFallback]}>
                          <Text style={s.posterText}>{x.title}</Text></View>}
                    <Text style={s.tileTitle} numberOfLines={1}>{x.title}</Text>
                  </Tap>))}
              </ScrollView>}
        </>) : null;
        const verb = (a) => a.kind === "rated" ? "Avaliou" :
          a.kind === "liked" ? "Curtiu" :
          a.kind === "list" ? "Criou a lista" : "Assistiu";
        return (
        <View style={s.episodeOverlay} {...swipeBack(goBack).panHandlers}>
        <ThemeBackground />
          <ScrollView showsVerticalScrollIndicator={false}
            contentContainerStyle={{ paddingBottom: 130 }}>
            {vp.bg_url
              ? <Image source={{ uri: vp.bg_url }}
                  style={{ width: "100%", height: 230 }} />
              : <View style={{ width: "100%", height: 150, backgroundColor: C.slate }} />}
            <View style={{ paddingHorizontal: 20, gap: 10 }}>
              <Tap style={[s.genreChip, { alignSelf: "flex-start", marginTop: 12 }]}
                onPress={goBack}>
                <Text style={s.actionText}>‹ Voltar</Text></Tap>
              <View style={{ alignItems: "center", marginTop: -58 }}>
                {vp.avatar_url
                  ? <Image source={{ uri: vp.avatar_url }}
                      style={{ width: 116, height: 116, borderRadius: 58,
                        borderWidth: 3, borderColor: C.amber }} />
                  : <View style={{ width: 116, height: 116, borderRadius: 58,
                      backgroundColor: C.card, borderWidth: 3, borderColor: C.amber,
                      alignItems: "center", justifyContent: "center" }}>
                      <Text style={{ fontSize: 52 }}>{vp.avatar_emoji || "🎬"}</Text></View>}
              </View>
              <Text style={[s.h1, { textAlign: "center", marginBottom: 0 }]}>
                {vp.display_name || vp.username}</Text>
              <Text style={[s.sub, { textAlign: "center" }]}>@{vp.username}</Text>
              {vp.bio ? <Text style={[s.body, { textAlign: "center" }]}>{vp.bio}</Text> : null}
              <SocialButtons instagram={vp.instagram_handle} x={vp.x_handle} colors={C} />
              {session?.user?.id !== vp.id ? (
                <Tap style={s.bigPrimary} onPress={() => toggleFollow(vp)}>
                  <Text style={s.bigPrimaryText}>
                    {following.includes(vp.id) ? "Seguindo ✓" : "Seguir"}</Text>
                </Tap>) : null}
              {li ? (
                <View style={s.levelCard}>
                  <View style={[s.row, { flexWrap: "nowrap", alignItems: "center" }]}>
                    <View style={{ width: 54, height: 54, borderRadius: 27,
                      backgroundColor: C.actionOn, borderColor: C.amber, borderWidth: 1.5,
                      alignItems: "center", justifyContent: "center" }}>
                      <Text style={{ color: C.amberLight, fontSize: 20, fontWeight: "900" }}>
                        {li.level}</Text>
                    </View>
                    <View style={{ flex: 1 }}>
                      <Text style={[s.body, { fontWeight: "800", fontSize: 16, marginVertical: 0 }]}>
                        Nível {li.level} · {li.band}</Text>
                      <Text style={[s.sub, { marginBottom: 0 }]}>
                        {li.xp.toLocaleString("pt-PT")} XP · {Math.round(li.progress * 100)}% do nível
                        {li.exact ? "" : " · estimado pela atividade pública"}</Text>
                    </View>
                    <View style={{ alignItems: "center" }}>
                      <Text style={{ fontSize: 22 }}>🏆</Text>
                      <Text style={[s.amber, { fontWeight: "800" }]}>{trophies} / 100</Text>
                    </View>
                  </View>
                  <View style={s.progressTrack}><View style={[s.progressFill,
                    { width: Math.round(li.progress * 100) + "%" }]} /></View>
                </View>) : null}
              <View style={s.statsGrid}>
                {[[li?.episodes || 0, "Episódios"], [li?.movies || 0, "Filmes"],
                  [tempo, "Tempo total*"], [vp.seguindo || 0, "Seguindo"],
                  [vp.seguidores || 0, "Seguidores"], [vp.comments || 0, "Comentários"]]
                  .map(([n, label]) => (
                    <View key={label} style={s.statBox}>
                      <Text style={s.statNum}>{n}</Text><Text style={s.sub}>{label}</Text>
                    </View>))}
              </View>
              <Text style={[s.sub, { textAlign: "center" }]}>
                *Tempo total e troféus estimados pelos números públicos.</Text>
              <PosterRow title="Séries" data={vpSeries} />
              <PosterRow title="Filmes" data={vpFilms} />
              <Text style={s.h2}>Listas de {vp.display_name || vp.username}</Text>
              {vp.loading
                ? <Text style={s.body}>Carregando…</Text>
                : (vp.lists || []).length === 0
                  ? <Text style={s.body}>Nenhuma lista pública ainda.</Text>
                  : vp.lists.map((l) => (
                    <Tap key={l.id} style={s.libraryRow}
                      onPress={() => openPublicList({ ...l, owner: vp })}>
                      {l.cover_poster
                        ? <Image source={{ uri: `https://image.tmdb.org/t/p/w185${l.cover_poster}` }}
                            style={{ width: 44, height: 66, borderRadius: 10 }} />
                        : <View style={s.libraryIcon}><Text style={s.shortcutIcon}>☰</Text></View>}
                      <Text style={[s.body, { flex: 1, fontWeight: "700" }]}>{l.name}
                        <Text style={s.sub}>  · {(l.list_items || []).length} títulos</Text>
                      </Text>
                      <Text style={s.amber}>›</Text>
                    </Tap>))}
              <Text style={s.h2}>Atividades recentes</Text>
              {vp.loading
                ? <Text style={s.body}>Carregando…</Text>
                : acts.length === 0
                  ? <Text style={s.body}>Nenhuma atividade ainda. Quando assistir ou avaliar, aparece aqui.</Text>
                  : acts.map((a, i) => (
                    <Tap key={a.id || i} style={s.libraryRow}
                      onPress={() => a.tmdb_id && openDetail({ id: a.tmdb_id,
                        media_type: a.media_type, title: a.payload?.title,
                        poster_path: a.payload?.poster_path })}>
                      {a.payload?.poster_path
                        ? <Image source={{ uri: `https://image.tmdb.org/t/p/w185${a.payload.poster_path}` }}
                            style={{ width: 44, height: 66, borderRadius: 10 }} />
                        : <View style={s.libraryIcon}><Text style={s.shortcutIcon}>
                            {a.kind === "list" ? "☰" : "🎬"}</Text></View>}
                      <View style={{ flex: 1 }}>
                        <Text style={[s.body, { marginVertical: 0 }]}>
                          {verb(a)}{" "}
                          <Text style={{ fontWeight: "800" }}>
                            {a.payload?.list_name || a.payload?.title || "um título"}</Text>
                          {a.payload?.season
                            ? ` · T${a.payload.season} E${a.payload.episode}` +
                              (a.payload.ep_name ? ` · ${a.payload.ep_name}` : "") : ""}
                          {a.payload?.rating ? ` · ${"★".repeat(a.payload.rating)}` : ""}
                        </Text>
                        <Text style={[s.sub, { marginBottom: 0 }]}>{timeAgo(a.created_at)}</Text>
                      </View>
                      {a.tmdb_id ? <Text style={s.amber}>›</Text> : null}
                    </Tap>))}
              {session?.user?.id !== vp.id ? (
                <View style={[s.row, { justifyContent: "center" }]}>
                  <Tap style={s.genreChip}
                    onPress={() => reportContent("profile", { id: vp.id, userId: vp.id })}>
                    <Text style={s.actionText}>⚑ Denunciar perfil</Text></Tap>
                  <Tap style={s.genreChip}
                    onPress={() => blockUser(vp.id, vp.display_name || vp.username)}>
                    <Text style={s.actionText}>⊘ Bloquear</Text></Tap>
                </View>) : null}
              <Tap style={[s.genreChip, { alignSelf: "center" }]} onPress={goBack}>
                <Text style={s.actionText}>‹ Voltar</Text></Tap>
            </View>
          </ScrollView>
        </View>
        );
      })()}
      {renderSectionPage()}
      {renderSettings()}
      {renderShareCard()}
      {renderAchievements()}
      {renderSeriesPage()}
      {renderSeal()}
      {renderAchBanner()}
      <View style={s.dockWrap}>
        <Glass style={s.tabbar} intensity={65}>
          {TABS.map((t) => (
            <Tap key={t} style={[s.tab, tab === t && s.tabOn]}
              onPress={() => goTab(t)} accessibilityLabel={t}>
              <Text style={s.tabIcon}>
                {{ "Hoje": "⌂", "Calendário": "▦", "Buscar": "⌕",
                   "Premiações": "★", "Social": "◎", "Perfil": "◉" }[t]}
              </Text>
              <Text style={[s.tabText, tab === t && s.tabTextOn]} numberOfLines={1} adjustsFontSizeToFit>{t}</Text>
            </Tap>
          ))}
        </Glass>
      </View>
    </SafeAreaView>
  );
}

function makeStyles(C) { const L = C.layout || { radius: 20, chip: 999,
  button: 999, dock: 999, poster: 16, pad: 20, gap: 28 };
  return StyleSheet.create({
  root: { flex: 1, backgroundColor: C.coal },
  glow: { position: "absolute", top: -140, right: -90, width: 320, height: 320,
    borderRadius: 160, backgroundColor: C.glow },
  glassRound: { width: 46, height: 46, borderRadius: 23,
    alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  detailTopBar: { position: "absolute", top: 58, left: 16, right: 16,
    flexDirection: "row", alignItems: "center", zIndex: 40 },
  pad: { padding: L.pad, paddingBottom: 130 },
  brand: { color: C.bone, fontSize: 20, fontWeight: "800", textAlign: "center", letterSpacing: 0.4 },
  h1: { color: C.bone, fontSize: 24, fontWeight: "800", marginVertical: 10, textAlign: "center", letterSpacing: 0.3 },
  h2: { color: C.bone, fontSize: 16, fontWeight: "800", marginTop: L.gap, marginBottom: 12, textAlign: "center", letterSpacing: 0.4 },
  sub: { color: C.muted, marginBottom: 12 },
  body: { color: C.bone, fontSize: 14, lineHeight: 20, marginVertical: 6 },
  amber: { color: C.amber, fontSize: 13, fontWeight: "700" },
  search: {
    backgroundColor: C.card, borderColor: C.borderAccent, borderWidth: 1,
    borderRadius: L.button, color: C.bone, fontSize: 16, minHeight: 56,
    paddingHorizontal: 22, marginVertical: 10,
  },
  searchWrap: { flexDirection: "row", alignItems: "center", gap: 10,
    borderRadius: L.button, minHeight: 56, paddingHorizontal: 20, marginVertical: 10,
    shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 }, elevation: 5 },
  searchIcon: { fontSize: 18 },
  searchInput: { flex: 1, color: C.bone, fontSize: 16, minHeight: 54,
    paddingVertical: 0 },
  searchClearBtn: { width: 34, height: 34, borderRadius: 17,
    backgroundColor: C.actionOn, borderColor: C.borderAccent, borderWidth: 1,
    alignItems: "center", justifyContent: "center" },
  searchClear: { color: C.bone, fontSize: 16, fontWeight: "900", lineHeight: 19 },
  grid: { paddingHorizontal: 14, paddingBottom: 130 },
  resultsGrid: { flexDirection: "row", flexWrap: "wrap" },
  tileExact: { borderColor: C.amber, borderWidth: 1.5, borderRadius: 18,
    padding: 4, backgroundColor: C.actionOn },
  exactBadge: { color: C.amberLight, fontSize: 11, fontWeight: "900",
    marginTop: 6, letterSpacing: 0.3 },
  tile: { width: "31%", margin: "1.1%" },
  poster: { width: "100%", height: 150, borderRadius: L.poster, backgroundColor: C.petrol, borderColor: C.border, borderWidth: 1 },
  posterFallback: { justifyContent: "flex-end", padding: 8 },
  posterText: { color: C.bone, fontWeight: "800" },
  tileTitle: { color: C.bone, fontWeight: "700", marginTop: 8 },
  hero: { width: "100%", height: 200, borderRadius: L.radius + 6, marginVertical: 14 },
  row: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  pill: {
    color: C.bone, backgroundColor: C.card,
    borderColor: C.border, borderWidth: 1,
    borderRadius: L.chip, paddingHorizontal: 14, paddingVertical: 7, overflow: "hidden",
    fontWeight: "700", fontSize: 13,
  },
  bigPrimary: {
    backgroundColor: C.amber, borderRadius: L.button, minHeight: 56,
    alignItems: "center", justifyContent: "center", marginTop: 20, paddingHorizontal: 22,
  },
  bigPrimaryText: { color: C.onAmber, fontSize: 17, fontWeight: "800" },
  bigGhost: {
    backgroundColor: C.card,
    borderColor: C.border, borderWidth: 1, borderRadius: L.button,
    shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 }, elevation: 4,
    minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: 22, marginVertical: 5,
  },
  bigGhostText: { color: C.bone, fontSize: 16, fontWeight: "700", flex: 1 },
  round: {
    width: 48, height: 48, borderRadius: 24,
    borderColor: C.border, borderWidth: 1,
    backgroundColor: C.card,
    alignItems: "center", justifyContent: "center",
  },
  roundText: { color: C.bone, fontSize: 20 },
  dockWrap: { position: "absolute", bottom: 16, left: 16, right: 16,
    flexDirection: "row", alignItems: "stretch", zIndex: 30 },
  tabbar: { flex: 1, flexDirection: "row", borderRadius: L.dock, padding: 6,
    shadowColor: "#000", shadowOpacity: 0.45, shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 }, elevation: 10 },
  tab: { flex: 1, minHeight: 60, borderRadius: L.dock >= 999 ? 999 : Math.max(8, L.dock - 6), alignItems: "center",
    justifyContent: "center", paddingHorizontal: 1, gap: 1 },
  tabOn: { backgroundColor: C.actionOn,
    borderColor: C.amber, borderWidth: 1 },
  tabIcon: { color: C.amberLight, fontSize: 22, fontWeight: "700", lineHeight: 25 },
  tabText: { color: C.muted, fontWeight: "800", fontSize: 11.5, lineHeight: 15 },
  tabTextOn: { color: C.bone },
  castCard: { width: 110, marginRight: 12 },
  castPhoto: { width: 110, height: 140, borderRadius: L.poster, backgroundColor: C.petrol, borderColor: C.border, borderWidth: 1 },
  actionPill: { borderColor: C.border, borderWidth: 1, borderRadius: L.chip,
    paddingHorizontal: 16, paddingVertical: 10, marginTop: 12, marginRight: 8,
    backgroundColor: C.card },
  actionOn: { backgroundColor: C.actionOn, borderColor: C.amber },
  actionText: { color: C.bone, fontWeight: "800", fontSize: 16,
    lineHeight: 21, includeFontPadding: false },
  starBtn: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center",
    backgroundColor: C.card, marginRight: 8 },
  star: { color: C.muted, fontSize: 24 },
  starOn: { color: C.amber },
  cover: { width: "100%", height: 210, borderRadius: L.radius + 8 },
  avatarRing: { width: 118, height: 118, borderRadius: 59, alignSelf: "center",
    marginTop: -59, backgroundColor: C.slate, borderColor: C.amber, borderWidth: 3,
    alignItems: "center", justifyContent: "center" },
  levelCard: { backgroundColor: C.card,
    borderColor: C.border, borderWidth: 1,
    borderRadius: L.radius + 4, padding: 18, marginVertical: 10 },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", gap: 10, marginVertical: 8 },
  statBox: { width: "31%", backgroundColor: C.card,
    borderColor: C.border, borderWidth: 1, borderRadius: L.radius,
    paddingVertical: 14, alignItems: "center" },
  statNum: { color: C.bone, fontSize: 20, fontWeight: "800" },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  posterCard: { width: 128, marginRight: 12 },
  posterBig: { width: 128, height: 188, borderRadius: L.poster, backgroundColor: C.petrol, borderColor: C.border, borderWidth: 1 },
  progressTrack: { height: 5, borderRadius: 3, backgroundColor: C.border, marginTop: 8, overflow: "hidden" },
  progressFill: { height: 5, borderRadius: 3, backgroundColor: C.amber },
  libraryRow: { flexDirection: "row", alignItems: "center", gap: 14,
    backgroundColor: C.card,
    borderColor: C.border, borderWidth: 1,
    borderLeftColor: C.amber, borderLeftWidth: 3,
    borderRadius: L.radius, paddingVertical: 12, paddingHorizontal: 16, marginVertical: 5 },
  libraryIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.petrol,
    alignItems: "center", justifyContent: "center" },
  libraryCount: { color: C.bone, fontSize: 18, fontWeight: "800" },
  shortcutIcon: { color: C.amber, fontSize: 22, fontWeight: "800" },
  avatarPhoto: { width: 112, height: 112, borderRadius: 56 },
  commentImage: { width: "100%", height: 220, borderRadius: 18 },
  editBtn: { backgroundColor: C.petrol, borderColor: C.amber, borderWidth: 1,
    borderRadius: 999, paddingHorizontal: 18, paddingVertical: 10, marginLeft: 12 },
  imageGrid: { flexDirection: "row", flexWrap: "wrap", gap: 8 },
  imageCell: { width: "48%" },
  imageThumb: { width: "100%", height: 104, borderRadius: 14, backgroundColor: C.petrol },
  episodeRow: { flexDirection: "row", alignItems: "center", gap: 12, marginVertical: 6 },
  episodeThumb: { width: 96, height: 56, borderRadius: 12, backgroundColor: C.petrol },
  checkBtn: { width: 50, height: 50, borderRadius: 25, borderColor: C.amber, borderWidth: 2, backgroundColor: C.slate,
    alignItems: "center", justifyContent: "center" },
  checkOn: { backgroundColor: C.amber },
  watchCard: { flexDirection: "row", gap: 14, alignItems: "center", marginVertical: 6,
    backgroundColor: C.card,
    borderColor: C.border, borderWidth: 1, borderRadius: L.radius,
    padding: 12, overflow: "hidden", position: "relative" },
  sweep: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, backgroundColor: C.amber },
  markCheck: { position: "absolute", top: 10, right: 10,
    alignItems: "center", justifyContent: "center" },
  markCheckText: { color: C.onAmber, backgroundColor: C.amberLight, fontSize: 18, fontWeight: "900",
    width: 34, height: 34, borderRadius: 17, textAlign: "center", lineHeight: 34, overflow: "hidden" },
  watchPoster: { width: 76, height: 114, borderRadius: 12, backgroundColor: C.petrol, borderColor: C.border, borderWidth: 1 },
  soonCard: { width: 120, marginRight: 14 },
  soonPoster: { width: 120, height: 180, borderRadius: L.poster, backgroundColor: C.petrol, borderColor: C.border, borderWidth: 1 },
  catBox: { backgroundColor: C.slate, borderColor: C.border, borderWidth: 1,
    borderRadius: L.radius, padding: 12, marginVertical: 5 },
  awardThumb: { width: 44, height: 64, borderRadius: 10, backgroundColor: C.petrol },
  pillOn: { backgroundColor: C.actionOn, borderColor: C.amber },
  genreChip: { alignSelf: "center", flexShrink: 0, minHeight: 42,
    justifyContent: "center",
    borderColor: C.border, borderWidth: 1,
    borderRadius: L.chip, paddingHorizontal: 16, paddingVertical: 9, marginRight: 8,
    backgroundColor: C.card },
  chipText: { color: C.bone, fontWeight: "800", fontSize: 15,
    lineHeight: 20, includeFontPadding: false },
  seasonPoster: { width: 46, height: 69, borderRadius: 10,
    backgroundColor: C.petrol, borderColor: C.border,
    borderWidth: 1 },
  seasonCheck: { width: 44, height: 44, borderRadius: 22,
    borderColor: C.border, borderWidth: 2, backgroundColor: "transparent",
    alignItems: "center", justifyContent: "center" },
  episodeOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: C.coal, zIndex: 50 },
  backdrop: { width: "100%", height: 240, backgroundColor: C.petrol },
  shareBtn: { flex: 1, minHeight: 48, height: 48, borderRadius: 999, borderColor: C.border,
    borderWidth: 1, backgroundColor: C.card, alignItems: "center", justifyContent: "center" },
  sharePreview: { width: "100%", borderRadius: L.radius, overflow: "hidden", backgroundColor: C.slate },
  shareImg: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  shareShade: { flex: 1, justifyContent: "flex-end", padding: 18, gap: 6,
    backgroundColor: "rgba(5,5,8,0.45)" },
  smallBtn: { flex: 1, minHeight: 44, borderRadius: L.chip,
    borderColor: C.border,
    borderWidth: 1, backgroundColor: C.card,
    alignItems: "center", justifyContent: "center",
    paddingHorizontal: 6 },
  smallBtnText: { color: C.bone, fontWeight: "800", fontSize: 13, textAlign: "center" },
  calendarGrid: { flexDirection: "row", flexWrap: "wrap", gap: 12 },
  calendarCell: { width: "30%", flexGrow: 1, maxWidth: "32%" },
  calendarPoster: { width: "100%", aspectRatio: 2/3, borderRadius: L.poster, backgroundColor: C.petrol, borderColor: C.border, borderWidth: 1 },
  card: { backgroundColor: C.card,
    borderColor: C.border, borderWidth: 1,
    borderRadius: L.radius, padding: 16, marginVertical: 6 },
  emptyCard: { backgroundColor: C.slate, borderColor: C.borderAccent, borderWidth: 1,
    borderRadius: L.radius, padding: 22, marginVertical: 6, alignItems: "center", gap: 10 },
  emptyBadge: { width: 52, height: 52, borderRadius: 26, borderColor: C.amber, borderWidth: 1.5,
    backgroundColor: C.actionOn, alignItems: "center", justifyContent: "center" },
  emptyBadgeText: { color: C.amberLight, fontSize: 24, fontWeight: "900" },
  calRow: { flexDirection: "row", gap: 14, alignItems: "center", marginVertical: 5,
    backgroundColor: C.card,
    borderColor: C.border, borderWidth: 1, borderRadius: L.radius,
    padding: 10 },
  calPoster: { width: 58, height: 87, borderRadius: 10, backgroundColor: C.petrol,
    borderColor: C.border, borderWidth: 1 },
  finaleBadge: { position: "absolute", top: 6, left: 6, backgroundColor: "#050508d9",
    borderColor: C.amber, borderWidth: 1, borderRadius: 6, paddingHorizontal: 6, paddingVertical: 2 },
  finaleText: { color: C.amberLight, fontSize: 10, fontWeight: "900", letterSpacing: 0.6 },
}); }
