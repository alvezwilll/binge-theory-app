import React, { useEffect, useMemo, useRef, useState } from "react";
import {
  Alert, Animated, Easing, FlatList, Image, Linking, PanResponder, Platform, Pressable, SafeAreaView, Share,
  KeyboardAvoidingView, ScrollView, SectionList, StyleSheet, Text, TextInput, View,
} from "react-native";
import AsyncStorage from "@react-native-async-storage/async-storage";
let fflate = null;
try { fflate = require("fflate"); } catch (err) {}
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
let GlassView = null, isLiquidGlassAvailable = null;
let SymbolView = null;
try { SymbolView = require("expo-symbols").SymbolView; } catch (err) {}
try { const g = require("expo-glass-effect"); GlassView = g.GlassView; isLiquidGlassAvailable = g.isLiquidGlassAvailable; } catch (err) {}
let Sharing = null, FileSystem = null, ViewShot = null, DocumentPicker = null;
try { DocumentPicker = require("expo-document-picker"); } catch (err) {}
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
// Lei de Postel: o app arruma o que a pessoa digita (acento, @,
// espaços sobrando) em vez de devolver erro/busca vazia. foldText é
// só para COMPARAÇÃO local; para a API vai a query limpa de espaços
// e @ inicial, mas com acentos preservados (o TMDB entende acento e
// a busca atual não muda de comportamento).
function foldText(text) {
  return String(text || "").normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "").toLowerCase()
    .replace(/\s+/g, " ").trim();
}
function cleanSearchQuery(q) {
  return String(q || "").replace(/^\s*@+/, "")
    .replace(/\s+/g, " ").trim();
}
function cleanUsernameInput(text) {
  return String(text || "").trim().replace(/^@+/, "")
    .replace(/\s+/g, "").replace(/[^A-Za-z0-9_]/g, "").toLowerCase();
}
function cleanEmailInput(text) {
  return String(text || "").replace(/\s+/g, "").toLowerCase();
}
// Ano em qualquer formato razoável: "2.024", " 2024 ", "ano 2024".
function parseYearInput(text) {
  const digits = String(text || "").replace(/[^0-9]/g, "");
  if (digits.length < 4) return null;
  const y = parseInt(digits.slice(0, 4), 10);
  return Number.isFinite(y) ? y : null;
}
function emailInlineError(email) {
  const e = cleanEmailInput(email);
  if (!e) return "Digite seu e-mail.";
  if (!/^[^@\s]+@[^@\s]+\.[^@\s]{2,}$/.test(e))
    return "E-mail incompleto — confira o @ e o domínio (ex.: nome@email.com).";
  return "";
}
function passwordInlineError(password, min) {
  const m = min || 6;
  if (!password) return "Digite sua senha.";
  if (password.length < m) return "Senha curta — mínimo " + m + " caracteres.";
  return "";
}
// Recuperação de senha (02/01/2027): o link do e-mail volta por
// deep link bingetheory://auth/recovery com os tokens no hash
// (#access_token=…&refresh_token=…&type=recovery) ou erro
// (?error=…&error_code=otp_expired). Parse puro, sem logar ninguém:
// quem decide é handleRecoveryUrl dentro do App.
function parseRecoveryUrl(url) {
  const u = String(url || "");
  if (!u.startsWith("bingetheory://")) return null;
  const hash = u.split("#")[1] || "";
  const query = (u.split("#")[0].split("?")[1]) || "";
  const params = new URLSearchParams(query);
  new URLSearchParams(hash).forEach((v, k) => params.set(k, v));
  const isRecovery = u.includes("auth/recovery") ||
    params.get("type") === "recovery";
  if (!isRecovery) return null;
  if (params.get("error") || params.get("error_code"))
    return { error: params.get("error_code") || params.get("error") };
  const access = params.get("access_token");
  if (!access) return { error: "sem_token" };
  return { access_token: access,
    refresh_token: params.get("refresh_token") || "" };
}
function usernameInlineError(username) {
  const u = cleanUsernameInput(username);
  if (u.length < 3)
    return "Use pelo menos 3 caracteres: letras, números ou _.";
  return "";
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
// Regra 60-30-10 (29/12/2026, reel do Will): coal/fundo = 60%
// principal; slate/petrol/card/glass/bone/muted = 30% secundária;
// amber/amberLight (CTA, check, progresso, selo) = 10% impacto.
// Glow/pattern/borda são tempero da secundária, não um segundo
// acento — alphas baixos pra o impacto continuar raro e legível.
const THEMES = {
  ambar: { name: "Preto & Âmbar Cinema", desc: "Cinema Vivo · glow quente, vidro em camadas", dark: true,
    bg: "cinema", bgGlow: "rgba(232,170,80,0.20)", bgGlow2: "rgba(170,80,40,0.14)", pattern: "rgba(232,192,122,0.06)", layout: { radius: 24, chip: 999, button: 999, dock: 999, poster: 16, pad: 16, gap: 32 },
    coal: "#050508", slate: "#141210", petrol: "#2a2118", teal: "#8a6a3b",
    amber: "#c9974f", amberLight: "#e8c07a", bone: "#e8e0d0", muted: "#b8a894",
    card: "rgba(255,255,255,0.06)", border: "rgba(255,235,200,0.14)",
    borderAccent: "rgba(201,151,79,0.38)", actionOn: "#3a2a16",
    onAmber: "#1c1408", glow: "rgba(201,151,79,0.13)",
    glass: "rgba(40,30,18,0.46)", glassSolid: "rgba(28,22,16,0.92)",
    glassBorder: "rgba(255,235,200,0.14)" },
  polar: { name: "Polar", desc: "Fundo claro gelado · cartões amplos e arejados", dark: false,
    bg: "polar", bgGlow: "rgba(185,126,44,0.12)", bgGlow2: "rgba(140,180,220,0.10)", pattern: "rgba(29,23,16,0.05)", layout: { radius: 24, chip: 999, button: 999, dock: 999, poster: 24, pad: 24, gap: 32 },
    coal: "#f4f0e8", slate: "#ffffff", petrol: "#e9e0cf", teal: "#b08a4f",
    amber: "#8a5a12", amberLight: "#6e470c", bone: "#1d1710", muted: "#655847",
    card: "rgba(255,255,255,0.72)", border: "rgba(29,23,16,0.16)",
    borderAccent: "rgba(185,126,44,0.42)", actionOn: "#f3dfba",
    onAmber: "#ffffff", glow: "rgba(185,126,44,0.16)",
    glass: "rgba(255,255,255,0.55)", glassSolid: "rgba(255,255,255,0.94)",
    glassBorder: "rgba(29,23,16,0.16)" },
  pbEscuro: { name: "Noir", desc: "Fundo granulado · cartões redondos, denso", dark: true,
    bg: "grain", bgGlow: "rgba(255,255,255,0.06)", bgGlow2: "rgba(255,255,255,0.04)", pattern: "rgba(255,255,255,0.08)", layout: { radius: 24, chip: 999, button: 999, dock: 999, poster: 16, pad: 16, gap: 24 },
    coal: "#000000", slate: "#111111", petrol: "#1e1e1e", teal: "#8a8a8a",
    amber: "#f5f5f5", amberLight: "#ffffff", bone: "#ffffff", muted: "#a8a8a8",
    card: "rgba(255,255,255,0.07)", border: "rgba(255,255,255,0.16)",
    borderAccent: "rgba(255,255,255,0.45)", actionOn: "#2c2c2c",
    onAmber: "#000000", glow: "rgba(255,255,255,0.10)",
    glass: "rgba(18,18,18,0.55)", glassSolid: "rgba(18,18,18,0.94)",
    glassBorder: "rgba(255,255,255,0.16)" },
  // Technicolor substituiu o Estúdio (29/12/2026, escolha do Will):
  // mesma chave pbClaro, então quem tinha Estúdio salvo abre direto
  // nele, sem migração. 60% azul-noite, 30% superfície azulada com
  // texto creme, 10% coral só em check/CTA/progresso/selo.
  pbClaro: { name: "Technicolor", desc: "Sala escura azul-noite · impacto coral", dark: true,
    bg: "technicolor", bgGlow: "rgba(255,90,78,0.12)", bgGlow2: "rgba(80,140,180,0.10)", pattern: "rgba(242,234,216,0.06)", layout: { radius: 24, chip: 999, button: 999, dock: 999, poster: 16, pad: 16, gap: 24 },
    coal: "#101820", slate: "#16222c", petrol: "#1d2b36", teal: "#7fa3b8",
    amber: "#ff5a4e", amberLight: "#ff8a7d", bone: "#f2ead8", muted: "#aebfc9",
    card: "rgba(255,255,255,0.06)", border: "rgba(242,234,216,0.16)",
    borderAccent: "rgba(255,90,78,0.42)", actionOn: "#402722",
    onAmber: "#1a0d0b", glow: "rgba(255,90,78,0.15)",
    glass: "rgba(23,38,49,0.55)", glassSolid: "rgba(23,38,49,0.94)",
    glassBorder: "rgba(242,234,216,0.16)" },
  vermelho: { name: "Cortina Vermelha", desc: "Cortina com vinheta · veludo arredondado", dark: true,
    bg: "curtain", bgGlow: "rgba(229,72,77,0.14)", bgGlow2: "rgba(120,20,28,0.18)", pattern: "rgba(0,0,0,0.18)", layout: { radius: 24, chip: 999, button: 999, dock: 999, poster: 16, pad: 16, gap: 32 },
    coal: "#120405", slate: "#1e0a0c", petrol: "#351116", teal: "#a04a50",
    amber: "#ff6b6f", amberLight: "#ffb3b5", bone: "#f8e9e9", muted: "#c9a6a6",
    card: "rgba(255,255,255,0.06)", border: "rgba(255,205,205,0.16)",
    borderAccent: "rgba(229,72,77,0.42)", actionOn: "#47161b",
    onAmber: "#2a0508", glow: "rgba(229,72,77,0.16)",
    glass: "rgba(34,10,12,0.55)", glassSolid: "rgba(34,10,12,0.94)",
    glassBorder: "rgba(255,205,205,0.16)" },
  verde: { name: "Neon da Madrugada", desc: "Grade neon brilhante · chips redondos", dark: true,
    bg: "neon", bgGlow: "rgba(47,224,122,0.12)", bgGlow2: "rgba(20,180,160,0.08)", pattern: "rgba(47,224,122,0.08)", layout: { radius: 24, chip: 999, button: 999, dock: 999, poster: 16, pad: 16, gap: 24 },
    coal: "#03110a", slate: "#071a10", petrol: "#0d2b1a", teal: "#3f9e68",
    amber: "#2fe07a", amberLight: "#7dffb0", bone: "#e6fff0", muted: "#9fc7ae",
    card: "rgba(255,255,255,0.06)", border: "rgba(190,255,215,0.16)",
    borderAccent: "rgba(47,224,122,0.42)", actionOn: "#0f3d24",
    onAmber: "#04150a", glow: "rgba(47,224,122,0.15)",
    glass: "rgba(6,26,15,0.55)", glassSolid: "rgba(6,26,15,0.94)",
    glassBorder: "rgba(190,255,215,0.16)" },
};
const DEFAULT_PREFS = { theme: "ambar", ratingScale: 5, ratingSymbol: "star",
  animations: true, hideSpoilers: true, originalTitles: false,
  region: "PT", notifications: false, cinemaVivoV1: true };
// Cinema Vivo — sistema visual (29/12/2026, pedido do Will):
// tipografia em 4 tamanhos, espaçamento em grade de 8, vidro em
// camadas sobre glow, imagem de ponta a ponta e luz ambiente.
const TYPE = { s: 13, m: 16, l: 28, xl: 72 };
const SPACE = { xs: 8, s: 16, m: 24, l: 32, xl: 40 };
// Cantos concêntricos (29/12/2026, iOS 26/Liquid Glass): o raio
// de dentro acompanha o de fora — interno = externo − padding
// entre eles, com mínimo legível. Pílula/círculo continua pílula:
// concêntrico de pílula é pílula. Deriva do layout do tema, então
// vale pros 6 temas sem número mágico por tela.
const concentric = (outer, pad, min = 8) =>
  outer >= 999 ? 999 : Math.max(min, outer - pad);
const radiusTokens = (L) => ({ card: L.radius,
  inner: concentric(L.radius, SPACE.s),
  innerTight: concentric(L.radius, SPACE.xs),
  posterInCard: concentric(L.radius, SPACE.s),
  sheet: L.radius, sheetInner: concentric(L.radius, SPACE.s),
  button: L.button, chip: L.chip, dock: L.dock,
  dockInner: concentric(L.dock, SPACE.xs), poster: L.poster });
// Stretchy highlight do dock (29/12/2026, reel de menus de vidro,
// item 3): o destaque da aba ativa estica em direção à nova aba e
// encaixa — borda da frente chega primeiro (com leve overshoot),
// borda de trás vem atrasada, então a pílula alonga e depois
// assenta. Funções puras em unidades de aba (índice), p/ simular
// em Node: bordas [a, b] da pílula no progresso p da transição.
const dockHlSmooth = (t) => { const x = Math.min(1, Math.max(0, t));
  return x * x * (3 - 2 * x); };
function dockHighlightEdges(fromA, fromB, to, p) {
  const dir = Math.sign((to + 0.5) - (fromA + fromB) / 2);
  if (!dir || p >= 1) return [to, to + 1];
  if (p <= 0) return [fromA, fromB];
  // Frente: 0→0,55 do tempo; trás: 0,30→1 (atraso = estica).
  const lead = dockHlSmooth(p / 0.55);
  const trail = dockHlSmooth((p - 0.3) / 0.7);
  const over = dir * 0.07 * Math.sin(Math.PI * Math.min(1, p / 0.55));
  const a = fromA + (to - fromA) * (dir > 0 ? trail : lead) +
    (dir < 0 ? over : 0);
  const b = fromB + (to + 1 - fromB) * (dir > 0 ? lead : trail) +
    (dir > 0 ? over : 0);
  return [a, Math.max(b, a + 0.2)];
}
// Bordas (unidades de aba) → transform da pílula de largura tabW
// ancorada em left=padding: scaleX = largura em abas; translateX
// compensa a origem no centro (borda esquerda visual cai em a).
function dockHighlightTransform(a, b, tabW) {
  return { scaleX: Math.max(0.2, b - a),
    translateX: tabW * ((a + b - 1) / 2) };
}
// Pico-Fim (29/12/2026, reel do Will): a tarefa principal não
// termina caindo na tela inicial — marco concluído ganha tela
// própria de celebração, e avaliação (da obra agora; da App Store
// só depois do lançamento) vem depois desse momento, nunca antes.
// Gatilho é função pura p/ simular em Node: só celebra quando a
// marcação CRUZA a linha de chegada (antes < total <= depois),
// série só quando encerrada/cancelada e todos os lançados vistos
// (ficar em dia no meio da temporada não é fim de nada), temporada
// só quando completa. Quem chama garante marcação individual:
// importação/reconstrução/reparo/massa antiga nunca chamam isto.
function celebrationKeyPure(kind, id, season) {
  if (kind === "movie") return "movie-" + id;
  if (kind === "series") return "tv-" + id + "-series";
  return "tv-" + id + "-s" + season;
}
function episodeMilestonePure(o) {
  const seasonDone = o.seasonTotal > 0 &&
    o.seasonWatchedBefore < o.seasonTotal &&
    o.seasonWatchedAfter >= o.seasonTotal;
  const seriesDone = (o.status === "Ended" || o.status === "Canceled") &&
    o.releasedTotal > 0 && o.watchedBefore < o.releasedTotal &&
    o.watchedAfter >= o.releasedTotal;
  // Série encerrada terminando na última temporada: um momento só,
  // o maior — nunca duas telas empilhadas pelo mesmo episódio.
  if (seriesDone) return "series";
  if (seasonDone) return "season";
  return null;
}
function fmtMarathonPure(minutes) {
  const m = Math.round(Number(minutes) || 0);
  if (m <= 0) return null;
  if (m < 60) return m + " min";
  const h = Math.floor(m / 60), r = m % 60;
  return r ? h + "h" + String(r).padStart(2, "0") : h + "h";
}
// Luz ambiente: o glow/veu acompanha a hora do aparelho (sem
// permissão de localização). Manhã clara e quente, dia neutro,
// entardecer âmbar forte, noite profunda. Recalculado ao abrir e
// a cada minuto com o app aberto (ThemeBackground).
function ambientLight(date) {
  const h = (date || new Date()).getHours();
  if (h >= 6 && h < 10) return { fase: "manhã",
    glow: "rgba(255,196,110,0.30)",
    veilDark: "rgba(255,190,110,0.05)", veilLight: "rgba(255,190,110,0.04)" };
  if (h >= 10 && h < 17) return { fase: "dia",
    glow: "rgba(255,214,140,0.20)",
    veilDark: "rgba(255,220,160,0.02)", veilLight: "rgba(255,220,160,0.02)" };
  if (h >= 17 && h < 20) return { fase: "entardecer",
    glow: "rgba(232,140,60,0.38)",
    veilDark: "rgba(201,120,40,0.10)", veilLight: "rgba(201,120,40,0.06)" };
  return { fase: "noite",
    glow: "rgba(150,100,50,0.16)",
    veilDark: "rgba(0,0,12,0.20)", veilLight: "rgba(10,10,30,0.08)" };
}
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
function classifySeriesState(info, watchedEps, wholeWatched, wholeCount, paused) {
  if (paused) return "pausadas";
  info = normalizeReleasedInfo(info, todayLocal());
  const status = info?.status || "";
  const released = info?.releasedCount || 0;
  // Série marcada inteira: se saiu episódio novo depois da marcação
  // (released passou da contagem guardada), volta para "assistindo".
  const wholeStale = wholeWatched && typeof wholeCount === "number" &&
    released > wholeCount;
  // Progresso individual manda: série "assistida inteira" por sync
  // antigo mas com episódios individuais faltando (Dexter 17/18)
  // está assistindo, não atualizada. Só sem episódio individual a
  // marcação inteira vale como tudo assistido.
  const done = wholeWatched && watchedEps === 0
    ? (wholeStale ? wholeCount : Math.max(watchedEps, released))
    : watchedEps;
  const allDone = released > 0 && done >= released && !wholeStale;
  // Decisão: cancelada com 0 assistidos fica em "Canceladas" (não em
  // "Ainda vai começar": série morta não é fila de estreia).
  if (status === "Canceled") return allDone ? "concluidas" : "canceladas";
  if (done === 0) return "comecar";
  if (status === "Ended") return allDone ? "concluidas" : "assistindo";
  if (released > 0 && done < released) return "assistindo";
  if (released > 0 && done >= released) return "atualizadas";
  return "assistindo";
}

// "Visto por último" de verdade: maior carimbo entre marcações de
// episódio assistido, marcação inteira/filme assistido e atividade
// registrada no servidor. Sem rastro = 0 e a ordem original da
// biblioteca decide (estável, não embaralha a cada abertura).
function lastWatchedMapPure(state, activityAt) {
  const map = { ...(activityAt || {}) };
  for (const [k, v] of Object.entries(state || {})) {
    if (!v?.watched || !v._ts) continue;
    const e = k.match(/^ep-(\d+)-\d+-\d+$/);
    const key = e ? "tv-" + e[1]
      : /^(movie|tv)-\d+$/.test(k) ? k : null;
    if (key && v._ts > (map[key] || 0)) map[key] = v._ts;
  }
  return map;
}
function lastWatchedAtPure(state, item, activityAt) {
  if (!item) return 0;
  return lastWatchedMapPure(state, activityAt)
    [item.media_type + "-" + item.id] || 0;
}
function sortByLastWatchedPure(list, state, activityAt) {
  const map = lastWatchedMapPure(state, activityAt);
  return (list || []).map((x, i) => ({ x, i,
      ts: map[x.media_type + "-" + x.id] || 0 }))
    .sort((a, b) => (b.ts - a.ts) || (a.i - b.i))
    .map((d) => d.x);
}
function fmtDateBR(ts) {
  if (!ts) return "";
  const d = new Date(ts);
  if (!Number.isFinite(d.getTime())) return "";
  return String(d.getDate()).padStart(2, "0") + "/" +
    String(d.getMonth() + 1).padStart(2, "0") + "/" + d.getFullYear();
}
function statusLabelPT(status) {
  return { "Returning Series": "Em exibição", "Ended": "Encerrada",
    "Canceled": "Cancelada", "In Production": "Em produção",
    "Planned": "Planejada", "Pilot": "Piloto", "Released": "Lançado",
    "Post Production": "Pós-produção" }[status] || status || "";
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
  if (GlassView && (!isLiquidGlassAvailable || isLiquidGlassAvailable())) {
    return (<GlassView glassEffectStyle="regular" isInteractive tintColor="transparent"
      style={[style, { overflow: "hidden", backgroundColor: "transparent" }]} pointerEvents={pointerEvents}>
      {children}</GlassView>);
  }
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
  const [amb, setAmb] = useState(() => ambientLight());
  useEffect(() => {
    setAmb(ambientLight());
    const t = setInterval(() => setAmb(ambientLight()), 60000);
    return () => clearInterval(t);
  }, []);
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
  if (T.bg === "neon" || T.bg === "technicolor") {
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
      {/* Luz ambiente: glow quente cuja força/cor segue a hora do dia */}
      <View style={{ position: "absolute", top: -120, left: -80, width: 320, height: 320,
        borderRadius: 160, backgroundColor: amb.glow }} />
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
      <View style={{ position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
        backgroundColor: T.dark ? amb.veilDark : amb.veilLight }} />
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
// Filtro do Buscar (folha de filtros sobre o discover do TMDB).
// Parâmetros conferidos no proxy em 23/12/2026: with_genres,
// with_origin_country (filme e série), datas, vote_average.gte,
// with_watch_providers+watch_region e with_status (0 em exibição,
// 3 concluída, 4 cancelada; 2 "em produção" volta vazio — fora).
// /watch/providers responde 400 no proxy, então a lista é fixa.
const FILTER_GENRES = {
  movie: [[28,"Ação"],[12,"Aventura"],[16,"Animação"],[35,"Comédia"],[80,"Crime"],
    [99,"Documentário"],[18,"Drama"],[10751,"Família"],[14,"Fantasia"],[36,"História"],
    [27,"Terror"],[10402,"Música"],[9648,"Mistério"],[10749,"Romance"],
    [878,"Ficção científica"],[53,"Thriller"],[10752,"Guerra"],[37,"Faroeste"]],
  tv: [[10759,"Ação & Aventura"],[16,"Animação"],[35,"Comédia"],[80,"Crime"],
    [99,"Documentário"],[18,"Drama"],[10751,"Família"],[10762,"Kids"],[9648,"Mistério"],
    [10765,"Ficção & Fantasia"],[10766,"Novela"],[10764,"Reality"],[10768,"Guerra & Política"]],
};
const FILTER_COUNTRIES = [["US","EUA"],["GB","Reino Unido"],["PT","Portugal"],
  ["BR","Brasil"],["ES","Espanha"],["FR","França"],["DE","Alemanha"],["IT","Itália"],
  ["JP","Japão"],["KR","Coreia do Sul"],["CA","Canadá"],["AU","Austrália"],
  ["MX","México"],["IN","Índia"]];
const FILTER_PROVIDERS = [...PROVIDERS,
  { name: "Crunchyroll", id: 283 }, { name: "MUBI", id: 11 },
  { name: "Paramount+", id: 531 }, { name: "Globoplay", id: 307 }];
const FILTER_SORTS = [["popularity.desc","Popularidade"],
  ["date.desc","Estreia ↓ mais novo"],["date.asc","Estreia ↑ mais antigo"],
  ["vote_average.desc","Pontuação"],["title.asc","Título A–Z"]];
const EMPTY_FILTERS = { type: "tv", genres: [], country: null, status: null,
  yearFrom: "", yearTo: "", minRating: 0, providers: [],
  hideWatched: false, hideSaved: false, anime: false, sort: "popularity.desc" };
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
  10: "https://www.primevideo.com/search/ref=atv_nb_sr?phrase=", 35: "https://www.rakuten.tv/pt/search?q=", 188: "https://www.youtube.com/results?search_query=",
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
  { id: "terror", title: "Terror & Mistério", emoji: "👻", color: "#1c1c22",
    subtitle: "Terror no cinema, mistério sombrio nas séries — luz apagada",
    paths: ["/discover/movie?with_genres=27&sort_by=popularity.desc&vote_count.gte=600&vote_average.gte=6.5",
            "/discover/tv?with_genres=9648&without_genres=80,10764,10767&sort_by=popularity.desc&vote_count.gte=250&vote_average.gte=7.5"] },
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
          <Text style={{ color: colors.bone, fontSize: 16, fontWeight: "900",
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
// Fade nas bordas do carrossel (29/12/2026, reel de detalhes de
// design): fileira horizontal de pôsteres não corta seco na borda —
// dissolve no fundo do tema (coal dos 6 temas) em 32px, sinalizando
// que há mais pra arrastar. Sem lib de gradiente: 8 faixas de 4px
// com opacidade decrescente (curva suave, teto 0,88 pra o glow/luz
// ambiente do fundo ainda respirar na borda, sem costura dura).
// pointerEvents none: não bloqueia toque nem rolagem, sem layout
// shift (overlay absoluto sobre a fileira). Decisão pela
// simplicidade: fade sempre presente e discreto, mesmo se o
// conteúdo couber sem rolar — sem estado de scroll por fileira,
// sem re-render ao arrastar; nas pontas em repouso ele só amacia
// a borda do primeiro/último pôster.
function hexToRgba(hex, alpha) {
  const h = String(hex || "#000000").replace("#", "");
  const n = parseInt(h.length === 3
    ? h.split("").map((c) => c + c).join("") : h, 16);
  return `rgba(${(n >> 16) & 255},${(n >> 8) & 255},${n & 255},${alpha})`;
}
const RAIL_FADE_STEPS = 8;
const RAIL_FADE_W = 32;
function railFadeAlpha(i) {
  // i=0 na borda externa -> i=7 encostando no conteúdo.
  const x = 1 - (i + 0.5) / RAIL_FADE_STEPS;
  return Math.round(0.88 * Math.pow(x, 1.6) * 1000) / 1000;
}
function RailFade({ children, style }) {
  const T = CURRENT_THEME;
  const strip = (side, i) => (
    <View key={side + i} style={{ width: RAIL_FADE_W / RAIL_FADE_STEPS,
      backgroundColor: hexToRgba(T.coal, railFadeAlpha(i)) }} />);
  const idx = Array.from({ length: RAIL_FADE_STEPS }, (_, i) => i);
  return (
    <View style={[{ position: "relative" }, style]}>
      {children}
      <View pointerEvents="none" style={{ position: "absolute", top: 0,
        bottom: 0, left: 0, width: RAIL_FADE_W, flexDirection: "row" }}>
        {idx.map((i) => strip("l", i))}
      </View>
      <View pointerEvents="none" style={{ position: "absolute", top: 0,
        bottom: 0, right: 0, width: RAIL_FADE_W, flexDirection: "row" }}>
        {idx.slice().reverse().map((i) => strip("r", i))}
      </View>
    </View>);
}
// ===== Componentes Cinema Vivo (29/12/2026, pacote aprovado) =====
// Skeleton, stepper e segmented em JS puro, vidro do tema atual
// (CURRENT_THEME, como Glass/PosterImage), grade de 8, fontes 13/16.
let ANIMATIONS_ON = true;
// Pulso de opacidade do skeleton; sem animações nas preferências,
// fica estático. Loop parado no unmount (some com os dados/erro,
// na mesma condição em que o spinner aparecia).
function SkeletonPulse({ style, children }) {
  const anim = useRef(new Animated.Value(0.45)).current;
  useEffect(() => {
    if (!ANIMATIONS_ON) { anim.setValue(0.6); return undefined; }
    const loop = Animated.loop(Animated.sequence([
      Animated.timing(anim, { toValue: 0.9, duration: 700,
        useNativeDriver: true }),
      Animated.timing(anim, { toValue: 0.45, duration: 700,
        useNativeDriver: true }),
    ]));
    loop.start();
    return () => loop.stop();
  }, [anim]);
  return (<Animated.View pointerEvents="none"
    style={[{ opacity: anim }, style]}>{children}</Animated.View>);
}
// Atalho do sheet do dock com stagger leve (40ms entre itens,
// fade + subida curta, <300ms no total, easing suave).
function DockShortcut({ index, label, onPress, s, animations }) {
  const anim = useRef(new Animated.Value(animations ? 0 : 1)).current;
  useEffect(() => {
    if (!animations) { anim.setValue(1); return undefined; }
    const a = Animated.timing(anim, { toValue: 1, duration: 180,
      delay: index * 40, easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [anim, index, animations]);
  return (
    <Animated.View style={{ opacity: anim,
      transform: [{ translateY: anim.interpolate(
        { inputRange: [0, 1], outputRange: [8, 0] }) }] }}>
      <Tap style={s.dockSheetAction} onPress={onPress}
        accessibilityLabel={label}>
        <Text style={s.dockSheetActionText} numberOfLines={1}>{label}</Text>
      </Tap>
    </Animated.View>);
}
function skelBlock(T, extra) {
  return { backgroundColor: T.glass, borderColor: T.glassBorder,
    borderWidth: 1, ...extra };
}
// Silhueta de grade de pôsteres (Buscar, filtro, coleção).
function SkeletonPosters({ count = 6 }) {
  const T = CURRENT_THEME;
  const L = T.layout || {};
  return (<SkeletonPulse style={{ flexDirection: "row", flexWrap: "wrap" }}>
    {Array.from({ length: count }).map((_, i) => (
      <View key={i} style={{ width: "31%", margin: "1.1%" }}>
        <View style={skelBlock(T, { height: 150,
          borderRadius: L.poster || 16 })} />
        <View style={skelBlock(T, { height: 16, borderRadius: 8,
          marginTop: SPACE.xs })} />
        <View style={skelBlock(T, { height: 16, width: "56%",
          borderRadius: 8, marginTop: SPACE.xs })} />
      </View>))}
  </SkeletonPulse>);
}
// Silhueta de linhas com miniatura (Ver tudo, usuários).
function SkeletonRows({ count = 5, thumbW = 76, thumbH = 114,
    thumbRadius }) {
  const T = CURRENT_THEME;
  const L = T.layout || {};
  return (<SkeletonPulse>
    {Array.from({ length: count }).map((_, i) => (
      <View key={i} style={skelBlock(T, { flexDirection: "row",
        gap: SPACE.s, alignItems: "center",
        borderRadius: L.radius || 24, padding: SPACE.s,
        marginVertical: SPACE.xs })}>
        <View style={skelBlock(T, { width: thumbW, height: thumbH,
          borderRadius: thumbRadius ?? concentric(L.radius || 24, SPACE.s) })} />
        <View style={{ flex: 1, gap: SPACE.xs }}>
          <View style={skelBlock(T, { height: 16, borderRadius: 8 })} />
          <View style={skelBlock(T, { height: 16, width: "64%",
            borderRadius: 8 })} />
          <View style={skelBlock(T, { height: 16, width: "40%",
            borderRadius: 8 })} />
        </View>
      </View>))}
  </SkeletonPulse>);
}
// Silhueta de linhas de texto (ferramentas de dados).
function SkeletonLines({ count = 3 }) {
  const T = CURRENT_THEME;
  return (<SkeletonPulse style={{ gap: SPACE.xs,
      marginVertical: SPACE.xs }}>
    {Array.from({ length: count }).map((_, i) => (
      <View key={i} style={skelBlock(T, { height: 16, borderRadius: 8,
        width: i === count - 1 ? "56%" : "100%" })} />))}
  </SkeletonPulse>);
}
// Stepper − valor + de vidro com borda âmbar. value null/"" é o
// estado vazio (ex.: ano sem limite): o primeiro toque parte de
// emptyValue. Segurar pula longStep (ano: 10) sem disparar o toque.
function clampStep(value, delta, min, max) {
  return Math.max(min, Math.min(max, value + delta));
}
function Stepper({ value, emptyValue, display, onChange, min = 0,
    max = 999, step = 1, longStep, style, accessibilityLabel }) {
  const T = CURRENT_THEME;
  const longAtRef = useRef(0);
  const empty = value === null || value === undefined || value === "";
  const atMin = !empty && value <= min;
  const atMax = !empty && value >= max;
  const move = (dir, big) => {
    const base = empty ? emptyValue : value;
    if (base === null || base === undefined) return;
    const next = empty ? clampStep(base, 0, min, max)
      : clampStep(base, dir * (big && longStep ? longStep : step),
          min, max);
    if (next !== value) onChange(next);
  };
  const btn = (dir, glyph, disabled, label) => (
    <Tap disabled={disabled} accessibilityLabel={label}
      style={{ width: 48, height: 48, borderRadius: 24,
        alignItems: "center", justifyContent: "center",
        backgroundColor: T.glass, borderColor: T.borderAccent,
        borderWidth: 1, opacity: disabled ? 0.35 : 1 }}
      onLongPress={() => { longAtRef.current = Date.now();
        move(dir, true); }}
      onPress={() => {
        if (Date.now() - longAtRef.current < 600) return;
        move(dir, false);
      }}>
      <Text style={{ color: T.amber, fontSize: TYPE.m,
        fontWeight: "900", lineHeight: 16 }}>{glyph}</Text>
    </Tap>);
  return (<View style={[{ flexDirection: "row", alignItems: "center",
        gap: SPACE.xs }, style]} accessibilityLabel={accessibilityLabel}>
    {btn(-1, "−", atMin, "Diminuir")}
    {display}
    {btn(1, "+", atMax, "Aumentar")}
  </View>);
}
// Segmented de vidro: container translúcido, selecionado âmbar.
// Só visual — estado/comportamento continuam os de cada tela.
function Segmented({ options, value, onChange, style }) {
  const T = CURRENT_THEME;
  return (<View style={[{ flexDirection: "row", gap: 4, padding: 4,
        borderRadius: 999, backgroundColor: T.glass,
        borderColor: T.glassBorder, borderWidth: 1 }, style]}>
    {options.map(([v, label]) => {
      const on = value === v;
      return (<Tap key={String(v)} onPress={() => onChange(v)}
        accessibilityLabel={label}
        style={{ flex: 1, minHeight: 40, borderRadius: 999,
          alignItems: "center", justifyContent: "center",
          paddingHorizontal: SPACE.xs, paddingVertical: SPACE.xs,
          backgroundColor: on ? T.amber : "transparent",
          borderColor: on ? T.amber : "transparent", borderWidth: 1 }}>
        <Text style={{ color: on ? T.onAmber : T.bone,
          fontSize: TYPE.s, lineHeight: 16, fontWeight: "800",
          textAlign: "center" }}>{label}</Text>
      </Tap>);
    })}
  </View>);
}

// ===== Detalhes de design (29/12/2026, pacote aprovado) =====
// Tokens de movimento: interface sempre <300ms, slow in/out,
// interrompível, frequência de uso manda na discrição.
const MOTION = { fast: 150, base: 220, slow: 300,
  ease: Easing.inOut(Easing.cubic) };
// 1) Pulsar pra confirmar: escala 1→1,15→1 em 220ms quando `on`
// vira true (marcar/favoritar) ou quando `signal` muda (check de
// próximo episódio, que não tem estado on/off). Desmarcar NÃO
// pulsa — confirmação é só da ação positiva; o toast cobre o resto.
// O wrapper não captura toque: o botão segue tocável durante o pulso.
function ConfirmPulse({ on, signal, style, children }) {
  const scale = useRef(new Animated.Value(1)).current;
  const prev = useRef({ on: !!on, signal });
  useEffect(() => {
    const turnedOn = !!on && !prev.current.on;
    const signaled = signal !== undefined &&
      prev.current.signal !== undefined && signal !== prev.current.signal;
    prev.current = { on: !!on, signal };
    if ((!turnedOn && !signaled) || !ANIMATIONS_ON) return undefined;
    scale.stopAnimation();
    scale.setValue(1);
    const a = Animated.sequence([
      Animated.timing(scale, { toValue: 1.15, duration: 110,
        easing: MOTION.ease, useNativeDriver: true }),
      Animated.timing(scale, { toValue: 1, duration: 110,
        easing: MOTION.ease, useNativeDriver: true }),
    ]);
    a.start();
    return () => a.stop();
  }, [on, signal, scale]);
  return (<Animated.View style={[style,
    { transform: [{ scale }] }]}>{children}</Animated.View>);
}
// 3) Ícone com desfoque: blur real não existe para glifo de texto
// sem lib (blurRadius é só de Image), então o morph é crossfade +
// escala com uma camada-halo transitória (opacidade máxima no meio
// da troca, maior e translúcida) que simula o desfoque — sem corte
// seco entre vazio e preenchido.
function MorphIcon({ on, offGlyph, onGlyph, offStyle, onStyle,
    size = 24 }) {
  const anim = useRef(new Animated.Value(on ? 1 : 0)).current;
  const first = useRef(true);
  useEffect(() => {
    if (first.current) { first.current = false;
      anim.setValue(on ? 1 : 0); return undefined; }
    if (!ANIMATIONS_ON) { anim.setValue(on ? 1 : 0); return undefined; }
    anim.stopAnimation();
    const a = Animated.timing(anim, { toValue: on ? 1 : 0,
      duration: MOTION.base, easing: MOTION.ease,
      useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [on, anim]);
  const layer = { position: "absolute", top: 0, left: 0, right: 0,
    bottom: 0, textAlign: "center" };
  return (<View pointerEvents="none" style={{ width: size,
      height: size, alignItems: "center", justifyContent: "center" }}>
    <Animated.Text style={[offStyle, layer, {
      opacity: anim.interpolate({ inputRange: [0, 1],
        outputRange: [1, 0] }),
      transform: [{ scale: anim.interpolate({ inputRange: [0, 1],
        outputRange: [1, 0.8] }) }] }]}>{offGlyph}</Animated.Text>
    <Animated.Text style={[onStyle, layer, {
      opacity: anim.interpolate({ inputRange: [0, 0.5, 1],
        outputRange: [0, 0.35, 0] }),
      transform: [{ scale: anim.interpolate(
        { inputRange: [0, 0.5, 1], outputRange: [1, 1.4, 1.15] }) }] }]}>
      {onGlyph}</Animated.Text>
    <Animated.Text style={[onStyle, layer, {
      opacity: anim,
      transform: [{ scale: anim.interpolate({ inputRange: [0, 1],
        outputRange: [0.8, 1] }) }] }]}>{onGlyph}</Animated.Text>
  </View>);
}
// ===== Botões com vida (29/12/2026, 4 de 11 aprovados) =====
// Treme no erro: ±6px em ~300ms, slow in/out, interrompível (novo
// erro no meio recomeça do valor na tela). Só acompanha a mensagem
// inline — nunca é o único sinal. Sem animações, fica parado.
function ShakeOnError({ signal, style, children }) {
  const x = useRef(new Animated.Value(0)).current;
  const prev = useRef(signal);
  useEffect(() => {
    if (signal === prev.current) return undefined;
    prev.current = signal;
    if (!ANIMATIONS_ON) { x.setValue(0); return undefined; }
    x.stopAnimation();
    const step = (v) => Animated.timing(x, { toValue: v, duration: 60,
      easing: MOTION.ease, useNativeDriver: true });
    const a = Animated.sequence([step(-6), step(6), step(-4), step(4), step(0)]);
    a.start();
    return () => a.stop();
  }, [signal, x]);
  return (<Animated.View style={[style,
    { transform: [{ translateX: x }] }]}>{children}</Animated.View>);
}
// Coração que estoura: 8 partículas âmbar irradiam do centro e somem
// em 380ms, só ao favoritar (desfavoritar não estoura). Overlay sem
// toque e sem layout shift; pulso/morph existentes seguem iguais.
const BURST_ANGLES = [0, 45, 90, 135, 180, 225, 270, 315];
function FavoriteBurst({ on, radius = 28, style, children }) {
  const anim = useRef(new Animated.Value(1)).current;
  const prev = useRef(!!on);
  useEffect(() => {
    const turnedOn = !!on && !prev.current;
    prev.current = !!on;
    if (!turnedOn || !ANIMATIONS_ON) return undefined;
    anim.stopAnimation();
    anim.setValue(0);
    const a = Animated.timing(anim, { toValue: 1, duration: 380,
      easing: Easing.out(Easing.cubic), useNativeDriver: true });
    a.start();
    return () => a.stop();
  }, [on, anim]);
  const T = CURRENT_THEME;
  return (<View style={[{ position: "relative" }, style]}>
    {children}
    <View pointerEvents="none" style={{ position: "absolute", top: 0,
        left: 0, right: 0, bottom: 0, alignItems: "center",
        justifyContent: "center" }}>
      {BURST_ANGLES.map((deg, i) => {
        const rad = (deg * Math.PI) / 180;
        const dx = Math.cos(rad) * radius, dy = Math.sin(rad) * radius;
        return (<Animated.View key={deg} style={{
          position: "absolute", width: 6, height: 6, borderRadius: 3,
          backgroundColor: i % 2 ? T.amberLight : T.amber,
          opacity: anim.interpolate({ inputRange: [0, 0.15, 1],
            outputRange: [0, 1, 0] }),
          transform: [
            { translateX: anim.interpolate({ inputRange: [0, 1],
                outputRange: [0, dx] }) },
            { translateY: anim.interpolate({ inputRange: [0, 1],
                outputRange: [0, dy] }) },
            { scale: anim.interpolate({ inputRange: [0, 1],
                outputRange: [1, 0.4] }) },
          ] }} />);
      })}
    </View>
  </View>);
}
// Segurar pra confirmar (destrutivo): preencher por ~1,2s dispara o
// fluxo atual (que mantém TODAS as confirmações); soltar antes cancela
// e o preenchimento volta. Toque curto não faz nada além de mostrar a
// dica; o rótulo acessível anuncia o gesto ("Segure para excluir…").
const HOLD_MS = 1200;
function HoldToConfirm({ style, textStyle, label, rightText, onConfirm }) {
  const fill = useRef(new Animated.Value(0)).current;
  const [width, setWidth] = useState(0);
  const [hint, setHint] = useState(false);
  const fired = useRef(false);
  const animRef = useRef(null);
  const flat = StyleSheet.flatten(style) || {};
  const start = () => {
    fired.current = false;
    setHint(false);
    if (animRef.current) animRef.current.stop();
    fill.stopAnimation();
    const a = Animated.timing(fill, { toValue: 1, duration: HOLD_MS,
      easing: Easing.linear, useNativeDriver: false });
    animRef.current = a;
    a.start(({ finished }) => {
      if (!finished || fired.current) return;
      fired.current = true;
      fill.setValue(0);
      onConfirm();
    });
  };
  const cancel = () => {
    if (animRef.current) animRef.current.stop();
    if (fired.current) { fill.setValue(0); return; }
    Animated.timing(fill, { toValue: 0, duration: 180,
      easing: MOTION.ease, useNativeDriver: false }).start();
  };
  return (
    <Pressable accessibilityRole="button"
      accessibilityLabel={label}
      accessibilityHint="Mantenha pressionado por cerca de um segundo para continuar. Soltar antes cancela."
      onLayout={(e) => setWidth(e.nativeEvent.layout.width)}
      onPressIn={start} onPressOut={cancel}
      onPress={() => { if (!fired.current) setHint(true); }}
      style={({ pressed }) => [style,
        { overflow: "hidden", position: "relative" },
        pressed && { opacity: 0.85 }]}>
      <Animated.View pointerEvents="none" style={{
        position: "absolute", top: 0, bottom: 0, left: 0,
        width: fill.interpolate({ inputRange: [0, 1],
          outputRange: [0, Math.max(width, 1)] }),
        backgroundColor: "rgba(224,122,95,0.35)",
        borderRadius: flat.borderRadius || 0 }} />
      <Text style={textStyle}>{hint
        ? "Segure para excluir — soltar antes cancela" : label}</Text>
      {rightText ? <Text style={{ color: CURRENT_THEME.amber,
        fontSize: 13, lineHeight: 16, fontWeight: "800" }}>{rightText}</Text> : null}
    </Pressable>);
}
// Botão que vira carregando: indicador discreto girando no próprio
// botão enquanto a operação real roda (status real, sem tempo
// inventado). Sem animações, fica estático.
function BusyMark({ busy, color }) {
  const spin = useRef(new Animated.Value(0)).current;
  useEffect(() => {
    if (!busy) return undefined;
    if (!ANIMATIONS_ON) { spin.setValue(0); return undefined; }
    spin.setValue(0);
    const loop = Animated.loop(Animated.timing(spin, { toValue: 1,
      duration: 700, easing: Easing.linear, useNativeDriver: true }));
    loop.start();
    return () => loop.stop();
  }, [busy, spin]);
  if (!busy) return null;
  return (<Animated.Text style={{ color: color || CURRENT_THEME.amber,
      fontSize: 16, lineHeight: 24, fontWeight: "900", marginRight: 8,
      transform: [{ rotate: spin.interpolate({ inputRange: [0, 1],
        outputRange: ["0deg", "360deg"] }) }] }}>↻</Animated.Text>);
}

// 5) Revelar com máscara: a imagem entra como cortina — desliza de
// -32px com fade e leve escala dentro de um clip arredondado, uma
// vez por montagem/carregamento (chave estável = não re-anima no
// scroll). Usado em heroes e pôsteres de cartão via PosterImage;
// grades grandes de busca ficam de fora por performance (documentado).
function CurtainImage({ uri, style, onError }) {
  const anim = useRef(new Animated.Value(ANIMATIONS_ON ? 0 : 1)).current;
  const flat = StyleSheet.flatten(style) || {};
  const reveal = () => {
    if (!ANIMATIONS_ON) { anim.setValue(1); return; }
    anim.stopAnimation();
    Animated.timing(anim, { toValue: 1, duration: MOTION.slow,
      easing: MOTION.ease, useNativeDriver: true }).start();
  };
  return (<View style={[style, { overflow: "hidden" }]}>
    <Animated.View style={{ position: "absolute", top: 0, left: 0,
        right: 0, bottom: 0, opacity: anim,
        transform: [
          { translateX: anim.interpolate({ inputRange: [0, 1],
              outputRange: [-32, 0] }) },
          { scale: anim.interpolate({ inputRange: [0, 1],
              outputRange: [1.06, 1] }) },
        ] }}>
      <Image source={{ uri }} fadeDuration={0} onLoad={reveal}
        onError={onError}
        style={{ position: "absolute", top: 0, left: 0, right: 0,
          bottom: 0, borderRadius: flat.borderRadius || 0 }} />
    </Animated.View>
  </View>);
}

// Pôster com fallback de verdade: se a imagem falhar ao carregar
// (URL morta/sem rede), mostra o título em vez de retângulo em branco.
// Carregando, entra com revelação de cortina (CurtainImage).
function PosterImage({ uri, style, title, textStyle }) {
  const [failed, setFailed] = useState(false);
  if (!uri || failed) return (
    <View style={[style, { justifyContent: "flex-end", padding: 8,
      backgroundColor: CURRENT_THEME.petrol }]}>
      <Text style={textStyle || { color: CURRENT_THEME.bone, fontSize: 13,
        fontWeight: "800" }} numberOfLines={3}>{title || "🎬"}</Text>
    </View>);
  return <CurtainImage uri={uri} style={style}
    onError={() => setFailed(true)} />;
}

// ===== Núcleo de sincronização/contagem (correção 21/12) =====
// Causa da contagem inflada: o estado pessoal é um blob JSON; a mescla
// era união sem registro de deleções, então chave apagada/podada num
// aparelho voltava da nuvem no próximo pull, e a contagem somava toda
// chave "ep-" sem validar contra os metadados reais da série.
// Agora: (a) cada registro tem _ts e a mescla é "o mais novo vence";
// (b) deleções viram tombstones (__deleted) sincronizados no próprio
// blob, com __alive para recriações; (c) episódio só conta se for
// comprovadamente válido (temporada real, dentro do tamanho, já
// lançado); sem metadados, fica fora do número exibido (registro
// preservado) até a validação chegar.
function epParse(k) {
  const m = String(k).match(/^ep-(\d+)-(\d+)-(\d+)$/);
  return m ? { id: Number(m[1]), season: Number(m[2]), ep: Number(m[3]) } : null;
}
function seasonCountMap(seasons) {
  if (!seasons || !seasons.length) return null;
  const map = {};
  seasons.forEach((sn) => { if (sn.count > 0) map[sn.n] = sn; });
  return Object.keys(map).length ? map : null;
}
function addDaysISO(iso, days) {
  const [y, m, d] = String(iso).split("-").map(Number);
  const dt = new Date(y, (m || 1) - 1, (d || 1) + days);
  return dt.getFullYear() + "-" + String(dt.getMonth() + 1).padStart(2, "0") +
    "-" + String(dt.getDate()).padStart(2, "0");
}
// Streaming global com drop na véspera à noite (21h ET = 02h em
// Lisboa no dia listado): a Apple antecipa finais em feriados
// (Nocturne/12 12 12: de 25/12 para 23/12/2026) e o TMDB nem sempre
// acompanha — Nocturne T1E10 seguia 24/12 com o episódio já no ar
// em Portugal dia 23. Para séries da Apple TV, air_date de amanhã
// já conta como lançado. Broadcast/cabo US (CBS, NBC, HBO...) não
// têm graça: episódio de amanhã continua futuro, porque lá a data
// do TMDB é a exibição US e em Portugal só chega na madrugada
// seguinte. Netflix/Disney/Prime/Max também sem graça: a data do
// TMDB já é o dia do drop e em Lisboa cai na manhã desse dia.
function releaseGraceDays(networks) {
  const names = (networks || []).map((n) =>
    String(typeof n === "string" ? n : n?.name || "").toLowerCase());
  return names.some((n) => n.includes("apple")) ? 1 : 0;
}
function episodeAirReleased(airDate, networks, today) {
  if (!airDate) return false;
  return airDate <= addDaysISO(today, releaseGraceDays(networks));
}
// O TMDB demora a virar a chave: no dia em que o episódio sai, ele
// continua em next_episode_to_air (ex.: 12 12 12 T1E8 em 23/12/2026,
// last ainda no E7 de 17/12) e só vira last_episode_to_air depois.
// Quem manda é a data: next já lançado (com a graça da Apple acima)
// promove a last, sobe o releasedCount e limpa o next, senão a
// série zerada nunca reabre no Assistindo e o episódio fica preso
// no Em breve. Episódio futuro de verdade não é tocado.
function normalizeReleasedInfo(info, today) {
  if (!info) return info;
  const next = info.next;
  if (!next || !(next.season_number > 0) ||
      !episodeAirReleased(next.air_date, info.networks, today))
    return info;
  const counts = seasonCountMap(info.seasons);
  let ordinal = next.episode_number || 0;
  if (counts) {
    for (const n of Object.keys(counts)) {
      if (Number(n) < next.season_number) ordinal += counts[n].count;
    }
  }
  return { ...info, released: true, releasedKnown: true,
    releasedCount: Math.max(info.releasedCount || 0, ordinal),
    last: next, next: null };
}
function releasedCapOf(info) {
  info = normalizeReleasedInfo(info, todayLocal());
  if (!info || typeof info.releasedCount !== "number") return null;
  if (info.releasedKnown === false) return null;
  // Cache antigo: releasedCount 0 sem last/next e série não encerrada
  // era "não sei", não "nada lançado" — não pode zerar a contagem.
  if (info.releasedKnown === undefined && info.releasedCount === 0 &&
      !info.last && !info.next &&
      info.status !== "Ended" && info.status !== "Canceled") return null;
  return info.releasedCount;
}
// Zeigarnik gentil (29/12/2026): tarefa quase fechada puxa à
// conclusão — microtexto discreto quando faltam 1-3 episódios pra
// fechar a temporada. Sem culpa, sem urgência, sem notificação:
// só aparece com total conhecido, temporada já começada e TODOS os
// episódios restantes já lançados (fechar depende só de assistir;
// se ainda há episódio por sair, "faltam X pra fechar" seria falso).
function seasonClosingHintPure(seasonTotal, releasedInSeason, watchedInSeason) {
  if (![seasonTotal, releasedInSeason, watchedInSeason].every(
      (v) => typeof v === "number" && Number.isFinite(v))) return null;
  if (seasonTotal <= 0 || watchedInSeason <= 0) return null;
  const remaining = seasonTotal - watchedInSeason;
  if (remaining < 1 || remaining > 3) return null;
  if (releasedInSeason < seasonTotal) return null;
  return remaining === 1
    ? "Falta 1 pra fechar a temporada"
    : `Faltam ${remaining} pra fechar a temporada`;
}
// Episódios já lançados dentro de uma temporada, a partir do
// releasedCount ordinal e dos tamanhos por temporada. Sem
// metadados completos (temporada anterior sem tamanho conhecido
// furaria a conta), devolve null — nunca inventa número.
function releasedInSeasonOf(info, seasonNumber, today) {
  const norm = normalizeReleasedInfo(info, today);
  const cap = releasedCapOf(norm);
  if (cap === null || !seasonNumber) return null;
  const counts = seasonCountMap(norm?.seasons);
  if (!counts || !counts[seasonNumber]) return null;
  let before = 0;
  for (const sn of norm.seasons || []) {
    if (sn.n >= seasonNumber) continue;
    if (!(sn.count > 0)) return null;
    before += sn.count;
  }
  return Math.max(0, Math.min(counts[seasonNumber].count, cap - before));
}
function episodeInvalidReason(e, info, meta, today, pre) {
  // Episódio que sai hoje não é "futuro" nem pode ser podado, mesmo
  // que o TMDB ainda o chame de next_episode_to_air.
  const norm = normalizeReleasedInfo(info, today);
  const counts = pre ? pre.counts
    : seasonCountMap(info?.seasons) || seasonCountMap(meta?.seasons);
  const cap = norm !== info ? releasedCapOf(norm)
    : pre ? pre.cap : releasedCapOf(info);
  info = norm;
  if (!counts && cap === null) return "sem-metadados";
  if (counts) {
    const sn = counts[e.season];
    if (!sn || e.ep > sn.count) return "fora-da-temporada";
    if (sn.air && sn.air > today && cap === null) return "temporada-futura";
    let ordinal = e.ep;
    for (const n of Object.keys(counts)) {
      if (Number(n) < e.season) ordinal += counts[n].count;
    }
    if (cap !== null && ordinal > cap) return "nao-lancado";
  }
  const last = info?.last, next = info?.next;
  if (last && last.season_number > 0 &&
      (e.season > last.season_number ||
       (e.season === last.season_number && e.ep > last.episode_number)))
    return "alem-do-ultimo-lancado";
  if (next && next.season_number > 0 &&
      (e.season > next.season_number ||
       (e.season === next.season_number && e.ep >= next.episode_number)))
    return "futuro";
  if (cap === 0) return "nao-estreou";
  return null;
}
function validEpisodeEntriesPure(state, releasedInfo, titleMeta, today) {
  const bySeries = {};
  const seen = new Set();
  for (const [k, v] of Object.entries(state || {})) {
    const e = epParse(k);
    if (!e || !v?.watched || e.season === 0 || e.ep === 0) continue;
    const norm = e.id + "-" + e.season + "-" + e.ep;
    if (seen.has(norm)) continue;
    seen.add(norm);
    (bySeries[e.id] = bySeries[e.id] || []).push([k, v, e]);
  }
  const out = [];
  for (const [id, list] of Object.entries(bySeries)) {
    const info = (releasedInfo || {})[id];
    const meta = (titleMeta || {})["tv-" + id];
    const counts = seasonCountMap(info?.seasons) || seasonCountMap(meta?.seasons);
    const cap = releasedCapOf(info);
    const pre = { counts, cap };
    const ok = list.filter(([, , e]) =>
      !episodeInvalidReason(e, info, meta, today, pre));
    if (!counts && cap !== null) {
      ok.sort((a, b) => a[2].season - b[2].season || a[2].ep - b[2].ep);
      ok.slice(0, cap).forEach(([k, v]) => out.push([k, v]));
    } else {
      ok.forEach(([k, v]) => out.push([k, v]));
    }
  }
  return out;
}
// Poda: só com metadados FRESCOS daquela série (infoBatch recém-buscado)
// e nunca em registro criado depois do início da busca (marcação nova
// de episódio que acabou de sair não pode ser apagada por cache velho).
function phantomKeysFor(state, id, info, today, guardTs, keysForId) {
  if (!info || !info.freshAt || info.releasedKnown === false) return [];
  const counts = seasonCountMap(info.seasons);
  if (!counts && releasedCapOf(info) !== 0) return [];
  const bad = [];
  const entries = keysForId
    ? keysForId.map((k) => [k, (state || {})[k]])
    : Object.entries(state || {});
  for (const [k, v] of entries) {
    const e = epParse(k);
    if (!e || e.id !== Number(id) || e.season === 0) continue;
    if (guardTs && (v?._ts || 0) > guardTs) continue;
    const reason = episodeInvalidReason(e, info, null, today,
      { counts, cap: releasedCapOf(info) });
    if (reason && reason !== "sem-metadados") bad.push(k);
  }
  return bad;
}
function mergeStates(local, cloud) {
  const L = local || {}, C = cloud || {};
  const deleted = { ...(C.__deleted || {}) };
  for (const [k, ts] of Object.entries(L.__deleted || {}))
    deleted[k] = Math.max(deleted[k] || 0, ts || 0);
  const alive = { ...(C.__alive || {}) };
  for (const [k, ts] of Object.entries(L.__alive || {}))
    alive[k] = Math.max(alive[k] || 0, ts || 0);
  const out = { __deleted: deleted, __alive: alive };
  const keys = new Set([...Object.keys(L), ...Object.keys(C)]);
  keys.delete("__deleted"); keys.delete("__alive");
  for (const k of keys) {
    const l = L[k], c = C[k];
    let entry;
    if (l && c) {
      const lt = l._ts || 0, ct = c._ts || 0;
      // Mais novo vence inteiro: campo apagado (wholeCount, nota)
      // não ressuscita do registro velho.
      entry = lt >= ct ? { ...l } : { ...c };
      if (!entry.meta && (l.meta || c.meta)) entry.meta = l.meta || c.meta;
      entry._ts = Math.max(lt, ct) || undefined;
      if (!entry._ts) delete entry._ts;
    } else entry = l || c;
    if (!entry) continue;
    const delTs = deleted[k] || 0;
    if (delTs && delTs >= (entry._ts || 0) && delTs > (alive[k] || 0))
      continue; // deleção mais nova que o registro: não ressuscita
    out[k] = entry;
  }
  return out;
}
function withTombstone(state, key, ts) {
  const now = ts || Date.now();
  const next = { ...(state || {}) };
  next.__deleted = { ...(next.__deleted || {}),
    [key]: Math.max(now, (next.__deleted || {})[key] || 0) };
  if (next[key] && !key.includes(":")) delete next[key];
  return next;
}
function withAlive(state, key) {
  const next = { ...(state || {}) };
  next.__alive = { ...(next.__alive || {}), [key]: Date.now() };
  return next;
}
function isTombstoned(state, key) {
  const del = (state?.__deleted || {})[key] || 0;
  const alive = (state?.__alive || {})[key] || 0;
  return del > alive;
}
// Trailer: oficial de verdade (official=true) para ganhar o selo;
// legendado em pt OU en entra na comparação (item 21/22).
function pickTrailerPure(ptList, enList) {
  const all = [
    ...(ptList || []).map((t) => ({ ...t, _lang: "pt" })),
    ...(enList || []).map((t) => ({ ...t, _lang: "en" })),
  ].filter((t) => t.site === "YouTube" &&
    (t.type === "Trailer" || t.type === "Teaser"));
  const score = (t) =>
    (t.type === "Trailer" ? 40 : 10) +
    (t.official ? 35 : 0) +
    (/legendad|subtit|legenda/i.test(t.name || "") ? 25 : 0) +
    (t._lang === "pt" ? 8 : 0) +
    (/official|oficial/i.test(t.name || "") ? 6 : 0);
  const best = all.sort((a, b) => score(b) - score(a))[0] || null;
  if (!best) return null;
  const legendado = /legendad|subtit|legenda/i.test(best.name || "");
  const kind = best.type === "Teaser" ? "Teaser" : "Trailer";
  best._label = best.official
    ? (legendado ? kind + " oficial legendado" : kind + " oficial")
    : (legendado ? kind + " legendado" : kind);
  return best;
}
const AWARD_ALIASES = {
  "Love Story: John F. Kennedy Jr. and Carolyn Bessette": "Love Story",
  "Love Story: John F. Kennedy Jr. & Carolyn Bessette": "Love Story",
  "Uma Batalha Após a Outra": "One Battle After Another",
};

// ===== Reparo da contagem por série (22/12, estado real) =====
// Correção de rota: a hipótese do "lote com _ts idêntico" estava
// errada para o estado real. O _ts só nasceu na v21:32 (21/12 à
// noite, commitState carimbando só as chaves alteradas); TODA chave
// anterior — real ou gerada — ficou sem carimbo, e a mescla preserva
// a ausência. No aparelho: 12.880 sem _ts + 4 recentes com _ts.
// Sem carimbo não há prova automática de origem. O que resta é a
// assinatura por série: constar ZERADA (todos os lançados marcados)
// sem nenhum rastro pessoal (atividade, nota, sentimento, voto,
// favorito, importação/reconstrução). A decisão é do usuário, série
// a série, na prévia — nada pré-marcado, nada apagado sem confirmar.
// Protegido sempre: episódio com nota/sentimento/voto/reassistir/
// source/atividade e qualquer marcação COM _ts (recente de verdade).
function diagnoseSeriesRepair(state, activity, releasedInfo, titleMeta,
    library) {
  const actEps = activity?.epKeys || new Set();
  const actSeries = activity?.seriesIds || new Set();
  const libById = {};
  (library || []).forEach((x) => {
    if (x && x.media_type === "tv") libById[x.id] = x;
  });
  const bySeries = new Map();
  let total = 0, noTsTotal = 0;
  for (const [k, v] of Object.entries(state || {})) {
    const e = epParse(k);
    if (!e || !v?.watched || e.season === 0 || e.ep === 0) continue;
    total += 1;
    if (!v._ts) noTsTotal += 1;
    if (!bySeries.has(e.id)) bySeries.set(e.id, []);
    bySeries.get(e.id).push({ k, v, e });
  }
  const series = [];
  for (const [id, items] of bySeries.entries()) {
    const st = (state || {})["tv-" + id] || {};
    const info = (releasedInfo || {})[id] || null;
    const meta = st.meta || (titleMeta || {})["tv-" + id] || libById[id] || {};
    const released = info && typeof info.releasedCount === "number" &&
      info.releasedKnown !== false ? info.releasedCount : null;
    const isProtected = (x) => !!(x.v._ts || x.v.rating || x.v.feeling ||
      x.v.favChar || x.v.rewatch || x.v.source ||
      actEps.has(id + "-" + x.e.season + "-" + x.e.ep));
    const removable = items.filter((x) => !isProtected(x));
    const protectedCount = items.length - removable.length;
    const hasActivity = actSeries.has(id) ||
      items.some((x) => actEps.has(id + "-" + x.e.season + "-" + x.e.ep));
    const personalTrace = !!(hasActivity || protectedCount > 0 ||
      st.rating || st.favorite || st.liked || st.source);
    const zerada = released !== null && released > 0 &&
      items.length >= released;
    // Grupo da assinatura: zerada, sem rastro, e quase tudo removível.
    const suspicious = zerada && !personalTrace && removable.length > 0;
    series.push({
      id, title: meta.title || meta.name || ("Série " + id),
      poster_path: meta.poster_path || null,
      total: items.length, released, zerada, suspicious,
      removableKeys: removable.map((x) => x.k),
      removableCount: removable.length, protectedCount,
      noTsCount: items.filter((x) => !x.v._ts).length,
      hasActivity, personalTrace,
      wholeWatched: !!st.watched,
      wholeCount: typeof st.wholeCount === "number" ? st.wholeCount : null,
      status: info?.status || null,
    });
  }
  const byCount = (a, b) => b.removableCount - a.removableCount ||
    a.title.localeCompare(b.title);
  const suspiciousSeries = series.filter((x) => x.suspicious).sort(byCount);
  const otherSeries = series.filter((x) => !x.suspicious &&
    x.removableCount > 0).sort(byCount);
  const protectedSeries = series.filter((x) => x.removableCount === 0)
    .sort(byCount);
  return { total, noTsTotal, series, suspiciousSeries, otherSeries,
    protectedSeries,
    suspiciousEps: suspiciousSeries.reduce((n, x) => n + x.removableCount, 0),
    activityCount: actEps.size };
}
// Aplica o reparo SOMENTE nas chaves das séries escolhidas na prévia:
// tombstone por chave (não ressuscita no sync) e, nas séries que
// ficarem sem episódio marcado, limpa watched/wholeCount mantendo
// tracked/meta/nota/favorito — a série continua na biblioteca, só
// volta a um estado honesto. Proteção final repetida aqui.
function applyCountRepair(state, removableKeys) {
  const next = { ...(state || {}) };
  const now = Date.now();
  const removedSeries = new Set();
  let removed = 0;
  const deleted = { ...(next.__deleted || {}) };
  const alive = { ...(next.__alive || {}) };
  for (const k of removableKeys || []) {
    const e = epParse(k);
    if (!e || !next[k]?.watched) continue;
    if (next[k]._ts || next[k].rating || next[k].feeling ||
        next[k].favChar || next[k].rewatch || next[k].source)
      continue; // proteção final, mesmo se listado
    deleted[k] = Math.max(now, deleted[k] || 0, (alive[k] || 0) + 1);
    delete alive[k];
    delete next[k];
    removedSeries.add(e.id);
    removed += 1;
  }
  next.__deleted = deleted;
  next.__alive = alive;
  let wholeCleared = 0;
  const remainingBySeries = new Set();
  for (const k of Object.keys(next)) {
    const e = epParse(k);
    if (e && next[k]?.watched) remainingBySeries.add(e.id);
  }
  for (const id of removedSeries) {
    const sk = "tv-" + id;
    const st = next[sk];
    if (!st?.watched || remainingBySeries.has(id)) continue;
    const clean = { ...st, tracked: true };
    delete clean.watched; delete clean.wholeCount;
    next[sk] = { ...clean, _ts: now };
    wholeCleared += 1;
  }
  return { state: next, removed, wholeCleared,
    seriesAffected: removedSeries.size };
}
// ----- Importador: CSV tolerante (RFC-4180) + formatos conhecidos -----
function parseCsvText(text) {
  const src = String(text || "").replace(/^\uFEFF/, "");
  if (!src.trim()) return [];
  const firstLine = src.split(/\r?\n/)[0] || "";
  const delim = ["\t", ";", ","].sort((a, b) =>
    firstLine.split(b).length - firstLine.split(a).length)[0];
  const rows = [];
  let row = [], field = "", inQuotes = false;
  for (let i = 0; i < src.length; i++) {
    const ch = src[i];
    if (inQuotes) {
      if (ch === '"') {
        if (src[i + 1] === '"') { field += '"'; i++; }
        else inQuotes = false;
      } else field += ch;
    } else if (ch === '"') inQuotes = true;
    else if (ch === delim) { row.push(field); field = ""; }
    else if (ch === "\n" || ch === "\r") {
      if (ch === "\r" && src[i + 1] === "\n") i++;
      row.push(field); field = "";
      if (row.some((c) => String(c).trim() !== "")) rows.push(row);
      row = [];
    } else field += ch;
  }
  row.push(field);
  if (row.some((c) => String(c).trim() !== "")) rows.push(row);
  if (rows.length < 2) return [];
  const headers = rows[0].map((h) => String(h).trim().toLowerCase()
    .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9]+/g, "_").replace(/^_+|_+$/g, ""));
  return rows.slice(1).map((r) => {
    const o = {};
    headers.forEach((h, i) => { if (h) o[h] = (r[i] ?? "").trim(); });
    return o;
  });
}
function importPick(row, aliases) {
  for (const a of aliases) {
    const v = row[a];
    if (v !== undefined && v !== "" && v !== "<nil>" && v !== "null")
      return v;
  }
  return "";
}
function importBool(v) {
  return /^(true|1|yes|sim)$/i.test(String(v || "").trim());
}
function importNum(v) {
  if (v === "" || v === null || v === undefined) return null;
  const n = Number(String(v).replace(",", "."));
  return Number.isFinite(n) ? Math.round(n) : null;
}
function importYear(v) {
  const m = String(v || "").match(/(19|20)\d{2}/);
  const y = m ? Number(m[0]) : null;
  return y && y > 1900 ? y : null;
}
// Normaliza arquivos conhecidos (TV Time GDPR, Letterboxd, Trakt e
// CSV/JSON genérico) para registros únicos. Arquivos sensíveis do
// export (tokens, IP, sessão) nunca entram: a allowlist é por nome
// conhecido + cabeçalho, e o resto é ignorado sem ser lido a fundo.
const IMPORT_SENSITIVE = /(access_token|refresh_token|ip_address|user_session|device_data|user_personal|auth-prod|ad_identifier|password)/i;
function normalizeImportFiles(files) {
  // files: [{ name, text }] -> { series: Map, movies: Map, notes }
  const series = new Map(), movies = new Map(), notes = [];
  const getSeries = (key, title) => {
    if (!series.has(key)) series.set(key, { key, title: title || "",
      tvdbId: null, tmdbId: null, episodes: new Map(), want: false,
      favorite: false, rating: null, archived: false, paused: false,
      nbSeen: null });
    const s = series.get(key);
    if (title && !s.title) s.title = title;
    return s;
  };
  const getMovie = (key, title) => {
    if (!movies.has(key)) movies.set(key, { key, title: title || "",
      year: null, tmdbId: null, watched: false, want: false,
      favorite: false, rating: null, rewatch: 0 });
    const m = movies.get(key);
    if (title && !m.title) m.title = title;
    return m;
  };
  for (const file of files || []) {
    const base = String(file.name || "").split("/").pop().toLowerCase();
    if (IMPORT_SENSITIVE.test(base)) continue;
    let rows = [];
    const text = String(file.text || "");
    if (/\.json$/i.test(base) || /^\s*[[{]/.test(text)) {
      try {
        const parsed = JSON.parse(text);
        rows = Array.isArray(parsed) ? parsed
          : (parsed.items || parsed.history || parsed.watched || []);
        rows = rows.map((r) => {
          const o = {};
          Object.entries(r || {}).forEach(([k, v]) => {
            o[k.toLowerCase().replace(/[^a-z0-9]+/g, "_")] =
              v === null || v === undefined ? "" : String(v);
          });
          return o;
        });
      } catch (e) { notes.push(base + ": JSON ilegível, pulado."); continue; }
    } else rows = parseCsvText(text);
    if (!rows.length) continue;
    for (const row of rows) {
      const key = importPick(row, ["key"]);
      const type = importPick(row, ["type", "entity_type", "action"]).toLowerCase();
      // TV Time v2: episódios e metadados de série
      if (/^(watch|rewatch)-episode-/.test(key) ||
          (base.includes("tracking-prod-records-v2") && key.startsWith("watch-"))) {
        const title = importPick(row, ["series_name", "tv_show_name", "show_name", "title", "name"]);
        const sId = importPick(row, ["s_id", "tv_show_id", "show_id", "tvdb_id"]);
        const sn = importNum(importPick(row, ["season_number", "s_no", "episode_season_number", "season"]));
        const en = importNum(importPick(row, ["episode_number", "ep_no", "episode"]));
        if ((title || sId) && sn !== null && en !== null) {
          const s = getSeries(sId ? "tvdb:" + sId : "name:" + title.toLowerCase(), title);
          if (sId) s.tvdbId = importNum(sId);
          const ek = sn + "-" + en;
          const prev = s.episodes.get(ek) || { season: sn, episode: en, rewatch: 0 };
          if (key.startsWith("rewatch-")) prev.rewatch += 1;
          s.episodes.set(ek, prev);
        }
        continue;
      }
      if (key.startsWith("user-series-")) {
        const title = importPick(row, ["series_name", "tv_show_name", "title", "name"]);
        const sId = importPick(row, ["s_id", "tv_show_id", "show_id", "tvdb_id"]);
        if (!title && !sId) continue;
        const s = getSeries(sId ? "tvdb:" + sId : "name:" + title.toLowerCase(), title);
        if (sId) s.tvdbId = importNum(sId);
        if (importBool(importPick(row, ["is_for_later", "for_later"]))) s.want = true;
        if (importBool(importPick(row, ["is_archived", "archived"]))) {
          s.archived = true;
          if (s.episodes.size) s.paused = true;
        }
        continue;
      }
      // TV Time v1 / filmes: várias linhas por uuid, watch vence
      if (base.includes("tracking-prod-records") &&
          (importPick(row, ["movie_name"]) || type === "movie")) {
        const title = importPick(row, ["movie_name", "title", "name"]);
        const uuid = importPick(row, ["uuid"]) || title.toLowerCase();
        if (!title) continue;
        const m = getMovie("uuid:" + uuid, title);
        m.year = m.year || importYear(importPick(row, ["release_date", "year"]));
        if (/^(watch|rewatch)/.test(key) || type === "watch") m.watched = true;
        if (key.startsWith("rewatch-") || type === "rewatch") m.rewatch += 1;
        if ((key.startsWith("towatch-") || type === "towatch") && !m.watched)
          m.want = true;
        continue;
      }
      // seen_episode_*: log compacto de episódios
      if (/seen_episode/.test(base)) {
        const title = importPick(row, ["tv_show_name", "series_name", "show_name", "title", "name"]);
        const sn = importNum(importPick(row, ["episode_season_number", "season_number", "season"]));
        const en = importNum(importPick(row, ["episode_number", "episode"]));
        if (title && sn !== null && en !== null) {
          const s = getSeries("name:" + title.toLowerCase(), title);
          s.episodes.set(sn + "-" + en, { season: sn, episode: en, rewatch: 0 });
        }
        continue;
      }
      if (base === "followed_tv_show.csv" || base === "user_tv_show_data.csv" ||
          base === "user_show_special_status.csv" || base === "tv_show_rate.csv") {
        const title = importPick(row, ["tv_show_name", "series_name", "show_name", "name", "title"]);
        const sId = importPick(row, ["tv_show_id", "s_id", "show_id", "tvdb_id", "id"]);
        if (!title && !sId) continue;
        const s = getSeries(sId ? "tvdb:" + sId : "name:" + title.toLowerCase(), title);
        if (sId) s.tvdbId = importNum(sId);
        if (importBool(importPick(row, ["archived", "is_archived"]))) s.archived = true;
        if (importBool(importPick(row, ["is_favorited", "favorite", "favourite"])))
          s.favorite = true;
        const nb = importNum(importPick(row, ["nb_episodes_seen"]));
        if (nb !== null) s.nbSeen = nb;
        const rating = Number(importPick(row, ["rating"]));
        if (rating > 0 && rating <= 5) s.rating = rating;
        if (base === "user_show_special_status.csv") s.want = true;
        continue;
      }
      // Letterboxd / Trakt / genérico
      const title = importPick(row, ["title", "name", "movie_name", "series_name", "show_name"]);
      if (!title) continue;
      const tmdbId = importNum(importPick(row, ["tmdbid", "tmdb_id", "tmdb"]));
      const year = importYear(importPick(row, ["year", "release_date", "first_air_date"]));
      const sn = importNum(importPick(row, ["season", "season_number"]));
      const en = importNum(importPick(row, ["episode", "episode_number"]));
      const isShow = /show|series|tv/.test(type) || (sn !== null && en !== null);
      const ratingRaw = Number(String(importPick(row, ["rating", "rating10", "score"])).replace(",", "."));
      const rating = ratingRaw > 5 && ratingRaw <= 10 ? ratingRaw / 2
        : ratingRaw > 0 && ratingRaw <= 5 ? ratingRaw : null;
      const want = /watchlist|towatch|want/.test(type) ||
        /watchlist/.test(base);
      if (isShow) {
        const s = getSeries(tmdbId ? "tmdb:" + tmdbId : "name:" + title.toLowerCase(), title);
        if (tmdbId) s.tmdbId = tmdbId;
        if (sn !== null && en !== null)
          s.episodes.set(sn + "-" + en, { season: sn, episode: en, rewatch: 0 });
        else if (want) s.want = true;
        if (rating) s.rating = rating;
        if (importBool(importPick(row, ["favorite", "favourite", "liked"])))
          s.favorite = true;
      } else {
        const m = getMovie(tmdbId ? "tmdb:" + tmdbId
          : "name:" + title.toLowerCase() + "|" + (year || ""), title);
        if (tmdbId) m.tmdbId = tmdbId;
        m.year = m.year || year;
        if (want && !m.watched) m.want = true; else m.watched = true;
        if (rating) m.rating = rating;
        if (importBool(importPick(row, ["favorite", "favourite", "liked"])))
          m.favorite = true;
        if (importBool(importPick(row, ["rewatch"]))) m.rewatch += 1;
      }
    }
  }
  // Série seguida sem episódio = quero ver; arquivada sem episódio some
  for (const [k, s] of [...series.entries()]) {
    if (s.archived && s.episodes.size === 0 && !s.favorite) series.delete(k);
    else if (s.episodes.size === 0 && !s.rating) s.want = true;
    if (s.episodes.size) s.want = false;
  }
  for (const m of movies.values()) if (m.watched) m.want = false;
  return { series: [...series.values()], movies: [...movies.values()], notes };
}
function normTitleKey(t) {
  return String(t || "").normalize("NFD").replace(/[\u0300-\u036f]/g, "")
    .toLowerCase().replace(/\s*\(\d{4}\)\s*$/, "")
    .replace(/[^a-z0-9]+/g, " ").trim();
}

export default function App() {
  const [tab, setTab] = useState("Buscar");
  const [prefs, setPrefs] = useState(DEFAULT_PREFS);
  const C = THEMES[prefs.theme] || THEMES.ambar;
  CURRENT_THEME = C;
  ANIMATIONS_ON = prefs.animations !== false;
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
  const [authTouched, setAuthTouched] = useState({});
  const [authShake, setAuthShake] = useState({ email: 0, password: 0 });
  const [authAction, setAuthAction] = useState("");
  // Recuperação: sessão separada da sessão normal — nunca entra em
  // setSession/AsyncStorage nem sincroniza antes de trocar a senha.
  const [recovery, setRecovery] = useState(null);
  const [newPassword, setNewPassword] = useState("");
  const [newPassword2, setNewPassword2] = useState("");
  const [recoveryMsg, setRecoveryMsg] = useState("");
  const [recoveryTouched, setRecoveryTouched] = useState(false);
  const [syncBusy, setSyncBusy] = useState(false);
  const syncBusyCount = useRef(0);
  const [profileSaving, setProfileSaving] = useState(false);
  const profileSavingCount = useRef(0);
  const [usernameTouched, setUsernameTouched] = useState(false);
  const [syncStatus, setSyncStatus] = useState("");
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
  const [filterOpen, setFilterOpen] = useState(false);
  const [filters, setFilters] = useState(EMPTY_FILTERS);
  const [filterResults, setFilterResults] = useState(null);
  const [community, setCommunity] = useState([]);
  const [epComments, setEpComments] = useState([]);
  const [epCast, setEpCast] = useState([]);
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
  const [profile, setProfile] = useState({ name: "", username: "", avatar: "🎬", bg: null, instagram: "", x: "", bio: "", photo: "" });
  const [authReady, setAuthReady] = useState(false);
  const [guestOk, setGuestOk] = useState(false);
  const [showLogin, setShowLogin] = useState(false);
  const [authMode, setAuthMode] = useState("entrar");
  // Login Cinema Vivo (29/12/2026, reel do Will): fluxo único, sem
  // abas Entrar/Criar — Apple/Google primeiro, e-mail expande.
  const [emailOpen, setEmailOpen] = useState(false);
  const [lastLoginMethod, setLastLoginMethod] = useState(null);
  const emailFormAnim = useRef(new Animated.Value(0)).current;
  const loginScrollRef = useRef(null);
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
  const [filmsPageOpen, setFilmsPageOpen] = useState(false);
  const [seriesQuery, setSeriesQuery] = useState("");
  const [filmsQuery, setFilmsQuery] = useState("");
  const [activityAt, setActivityAt] = useState({});
  const activityAtForRef = useRef(null);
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
  const calendarQueuedRef = useRef(false);
  const searchSeqRef = useRef(0);
  const detailSeqRef = useRef(0);
  const authBusyRef = useRef(false);
  const sessionGenRef = useRef(0);
  const profilePushTimer = useRef(null);
  const achBaselineRef = useRef(false);
  const sealRef = useRef(null);
  const sessionRef = useRef(null);
  const syncQueueRef = useRef(Promise.resolve());
  const initialPullDoneRef = useRef(false);
  const stateDirtyRef = useRef(false);
  const libraryRef = useRef([]);
  const followBusyRef = useRef(new Set());
  const commentBusyRef = useRef(false);
  const activitySeenRef = useRef({});
  const achQueueRef = useRef([]);
  const shareCardRef = useRef(null);
  const markingRef = useRef(null);
  const epIndexRef = useRef({ countBySeries: {}, countBySeason: {}, started: new Set(), rawStarted: new Set() });
  const usernameDirtyRef = useRef(false);
  const followingRef = useRef([]);
  const episodeDetailRef = useRef(null);
  const listsRef = useRef([]);
  const metaReadyRef = useRef(false);
  const episodesSeriesRef = useRef(null);
  const [validSnapshot, setValidSnapshot] = useState(null);
  const validSnapshotRef = useRef(null);
  const [validationReady, setValidationReady] = useState(false);
  const validationReadyRef = useRef(false);
  const [authBusy, setAuthBusy] = useState(false);
  const [achBanner, setAchBanner] = useState(null);
  const [sealAch, setSealAch] = useState(null);
  const [achDates, setAchDates] = useState({});
  // Toast de vidro global (29/12/2026): sucesso/info/validação leve
  // sem bloquear a tela — substitui o Alert nesses casos. Alert
  // nativo fica só para destrutivo/escolha/erro que exige decisão.
  // Um toast por vez: o novo substitui o anterior e reinicia o timer.
  const [toast, setToast] = useState(null);
  // Celebração Pico-Fim: tela própria de marco (filme/série/
  // temporada terminados). Marcos já celebrados ficam no aparelho
  // (binge_celebrated) e nunca repetem; fila curta p/ dois marcos
  // seguidos não empilharem. Conquista que coincidir espera: o
  // banner fica oculto enquanto a celebração está aberta e aparece
  // ao fechar (prioridade do momento, documentado em renderAchBanner).
  const [celebration, setCelebration] = useState(null);
  const celebrationAnim = useRef(new Animated.Value(0)).current;
  const celebratedRef = useRef(null); // null = ainda não lido do disco
  const celebrationQueueRef = useRef([]);
  const celebrationOpenRef = useRef(false);
  const toastAnim = useRef(new Animated.Value(0)).current;
  const toastTimerRef = useRef(null);
  function showToast(title, body) {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
    setToast({ title: String(title || ""), body: body ? String(body) : "" });
    toastAnim.stopAnimation();
    Animated.timing(toastAnim, { toValue: 1,
      duration: prefs.animations ? 220 : 0, useNativeDriver: true }).start();
    // ~2,5s; texto mais longo ganha tempo de leitura (teto 4,5s).
    const hold = Math.min(4500,
      2500 + Math.max(0, String(body || "").length - 60) * 15);
    toastTimerRef.current = setTimeout(() => {
      Animated.timing(toastAnim, { toValue: 0,
        duration: prefs.animations ? 200 : 0, useNativeDriver: true })
        .start(({ finished }) => { if (finished) setToast(null); });
    }, hold);
  }
  useEffect(() => () => {
    if (toastTimerRef.current) clearTimeout(toastTimerRef.current);
  }, []);
  // Minutos conhecidos de episódios assistidos (só runtime gravado;
  // sem runtime conhecido, não inventa — devolve 0 e a tela omite).
  function watchedMinutes(state, id, season) {
    let total = 0;
    for (const [k, v] of Object.entries(state || {})) {
      const e = epParse(k);
      if (!e || e.id !== Number(id) || !v?.watched) continue;
      if (season && e.season !== season) continue;
      if (v.runtime > 0) total += v.runtime;
    }
    return total;
  }
  function seasonWatchedCount(state, id, season) {
    let n = 0;
    for (const [k, v] of Object.entries(state || {})) {
      const e = epParse(k);
      if (e && e.id === Number(id) && e.season === season && v?.watched) n += 1;
    }
    return n;
  }
  // Abre a celebração de um marco novo. Chamar SÓ depois da
  // marcação salva (commitState) e só de ação individual do Will:
  // importação/reconstrução/reparo/marcação em massa não passam
  // por aqui. Payload: { kind, season?, item, episodes?, minutes? }.
  async function maybeCelebrate(payload) {
    try {
      const key = celebrationKeyPure(payload.kind, payload.item.id,
        payload.season);
      if (!celebratedRef.current) {
        const raw = await AsyncStorage.getItem("binge_celebrated");
        celebratedRef.current = new Set(raw ? JSON.parse(raw) : []);
      }
      if (celebratedRef.current.has(key)) return;
      celebratedRef.current.add(key);
      AsyncStorage.setItem("binge_celebrated",
        JSON.stringify([...celebratedRef.current])).catch(() => {});
      const show = () => {
        celebrationOpenRef.current = true;
        setCelebration(payload);
        celebrationAnim.stopAnimation();
        celebrationAnim.setValue(prefs.animations ? 0 : 1);
        Animated.timing(celebrationAnim, { toValue: 1,
          duration: prefs.animations ? 300 : 0,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true }).start();
      };
      if (celebrationOpenRef.current) {
        celebrationQueueRef.current.push(payload);
        return;
      }
      // Respiro curto: o check/pulso confirma primeiro, a tela
      // entra depois — celebração nunca bloqueia a marcação.
      setTimeout(show, prefs.animations ? 380 : 0);
    } catch (e) {}
  }
  function closeCelebration() {
    const next = celebrationQueueRef.current.shift();
    const finish = () => {
      if (next) {
        setCelebration(next);
        celebrationAnim.stopAnimation();
        celebrationAnim.setValue(prefs.animations ? 0 : 1);
        Animated.timing(celebrationAnim, { toValue: 1,
          duration: prefs.animations ? 300 : 0,
          easing: Easing.inOut(Easing.cubic),
          useNativeDriver: true }).start();
      } else {
        celebrationOpenRef.current = false;
        setCelebration(null);
      }
    };
    celebrationAnim.stopAnimation(); // interrompível
    Animated.timing(celebrationAnim, { toValue: 0,
      duration: prefs.animations ? 200 : 0,
      easing: Easing.inOut(Easing.cubic),
      useNativeDriver: true }).start(({ finished }) => {
        if (finished) finish();
      });
    // PONTO DE ENTRADA FUTURO — avaliação na App Store: só depois
    // do lançamento, aqui, ao fechar uma celebração (momento de
    // maior satisfação, regra Pico-Fim), via expo-store-review
    // (módulo NATIVO: exige build nova, não entra por OTA e não
    // foi adicionado agora de propósito). Respeitar limite da
    // Apple (máx. 3 pedidos/ano) e nunca pedir antes de um marco.
  }
  // Gatilho de episódio marcado individualmente: compara antes/
  // depois e só celebra cruzando temporada/série. newlyMarked
  // diferente de 1 (marcar anteriores/temporada em massa) não
  // celebra — massa antiga não é momento, é faxina.
  function maybeCelebrateEpisode(o) {
    if (o.newlyMarked !== 1) return;
    const kind = episodeMilestonePure(o);
    if (!kind) return;
    maybeCelebrate({ kind, season: o.season, item: o.item,
      episodes: kind === "series" ? o.watchedAfter : o.seasonWatchedAfter,
      minutes: watchedMinutes(myStateRef.current, o.item.id,
        kind === "series" ? null : o.season) });
  }
  // Dock vivo (29/12/2026, itens 1+5+8 do reel de barras de menu):
  // encolhe ao rolar para baixo (rótulos somem, escala cai), volta ao
  // subir/parar/no topo; ícone ativo pulsa ao trocar de aba; segurar
  // uma aba abre atalhos em sheet de vidro. Tudo Animated nativo.
  const dockAnim = useRef(new Animated.Value(0)).current; // 0 aberto, 1 encolhido
  const dockIconAnim = useRef(new Animated.Value(1)).current;
  // Stretchy highlight: pílula de vidro/âmbar atrás da aba ativa.
  // dockHlAnim é o progresso 0→1 da transição; a transição guarda
  // as bordas de partida (capturadas no meio do voo se trocar de
  // aba rápido — interrompe e recomeça do ponto atual, sem fila).
  const [dockW, setDockW] = useState(0);
  const dockHlAnim = useRef(new Animated.Value(1)).current;
  const dockHlProgressRef = useRef(1);
  const dockHlTransRef = useRef(null);
  const [dockHlTrans, setDockHlTrans] = useState(() => {
    const i = Math.max(0, TABS.indexOf(tab));
    const tr = { fromA: i, fromB: i + 1, to: i };
    dockHlTransRef.current = tr;
    return tr;
  });
  useEffect(() => {
    const id = dockHlAnim.addListener(({ value }) => {
      dockHlProgressRef.current = value;
    });
    return () => dockHlAnim.removeListener(id);
  }, [dockHlAnim]);
  const dockShrunkRef = useRef(false);
  const dockIdleTimerRef = useRef(null);
  const lastScrollYRef = useRef(0);
  const mainScrollRef = useRef(null);
  const emBreveYRef = useRef(null);
  const dockLongPressAtRef = useRef(0);
  const [dockSheet, setDockSheet] = useState(null);
  function setDockShrunk(shrunk) {
    if (dockShrunkRef.current === shrunk) return;
    dockShrunkRef.current = shrunk;
    dockAnim.stopAnimation(); // interruptível: reverte do ponto atual
    Animated.timing(dockAnim, { toValue: shrunk ? 1 : 0,
      duration: prefs.animations ? 220 : 0,
      easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start();
  }
  // onScroll das telas principais (só rolagem vertical; fileiras
  // horizontais não chamam isto, sem conflito de gesto).
  function handleMainScroll(e) {
    const y = e.nativeEvent.contentOffset.y;
    const dy = y - lastScrollYRef.current;
    lastScrollYRef.current = y;
    if (y < 40) setDockShrunk(false);
    else if (dy > 6) setDockShrunk(true);
    else if (dy < -6) setDockShrunk(false);
    if (dockIdleTimerRef.current) clearTimeout(dockIdleTimerRef.current);
    dockIdleTimerRef.current = setTimeout(() => setDockShrunk(false), 1100);
  }
  useEffect(() => () => {
    if (dockIdleTimerRef.current) clearTimeout(dockIdleTimerRef.current);
  }, []);
  // Título compacto do detalhe (item 9): barra de vidro com o título
  // em 16 aparece quando o título 28 sai da tela ao rolar.
  const detailCompactAnim = useRef(new Animated.Value(0)).current;
  const detailCompactRef = useRef(false);
  function handleDetailScroll(e) {
    const y = e.nativeEvent.contentOffset.y;
    const compact = y > 300;
    if (detailCompactRef.current === compact) return;
    detailCompactRef.current = compact;
    detailCompactAnim.stopAnimation(); // interruptível
    Animated.timing(detailCompactAnim, { toValue: compact ? 1 : 0,
      duration: prefs.animations ? 220 : 0,
      easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start();
  }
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
    // Trocar de aba reabre o dock e pulsa o ícone ativo (item 5).
    setDockShrunk(false);
    lastScrollYRef.current = 0;
    // Stretchy highlight segue a aba: parte das bordas atuais
    // (mesmo no meio de uma transição anterior) e estica até a
    // nova aba em 260ms; sem animações, encaixa direto.
    {
      const to = Math.max(0, TABS.indexOf(tab));
      const cur = dockHlTransRef.current;
      const [curA, curB] = dockHighlightEdges(cur.fromA, cur.fromB,
        cur.to, dockHlProgressRef.current);
      const settled = Math.abs(curA - to) < 0.001 &&
        Math.abs(curB - (to + 1)) < 0.001;
      dockHlAnim.stopAnimation();
      if (prefs.animations && !settled) {
        const tr = { fromA: curA, fromB: curB, to };
        dockHlTransRef.current = tr;
        setDockHlTrans(tr);
        dockHlProgressRef.current = 0;
        dockHlAnim.setValue(0);
        Animated.timing(dockHlAnim, { toValue: 1, duration: 260,
          easing: Easing.linear, useNativeDriver: true }).start();
      } else {
        const tr = { fromA: to, fromB: to + 1, to };
        dockHlTransRef.current = tr;
        setDockHlTrans(tr);
        dockHlProgressRef.current = 1;
        dockHlAnim.setValue(1);
      }
    }
    if (prefs.animations) {
      dockIconAnim.stopAnimation();
      Animated.sequence([
        Animated.timing(dockIconAnim, { toValue: 1.28, duration: 130,
          easing: Easing.out(Easing.cubic), useNativeDriver: true }),
        Animated.spring(dockIconAnim, { toValue: 1, friction: 5,
          tension: 160, useNativeDriver: true }),
      ]).start();
    } else dockIconAnim.setValue(1);
  }, [tab]);
  useEffect(() => {
    swipeX.setValue(0);
    detailCompactRef.current = false;
    detailCompactAnim.setValue(0);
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
      collectionDetail, episodes, openSeason, community,
      episodesSeriesId: episodesSeriesRef.current,
      seriesPageOpen, filmsPageOpen, seriesTab, achievementsOpen, settingsPage,
      filterResults };
  }
  function clearOverlays() {
    setDetail(null); setSectionPage(null); setEpisodeDetail(null);
    setVisitProfile(null); setOpenList(null); setCollectionDetail(null);
    setSeriesPageOpen(false); setFilmsPageOpen(false); setAchievementsOpen(false);
    setFilterResults(null);
  }
  function pushFrame() {
    const frame = captureFrame();
    const has = frame.detail || frame.sectionPage || frame.episodeDetail ||
      frame.visitProfile || frame.openList || frame.collectionDetail ||
      frame.seriesPageOpen || frame.filmsPageOpen || frame.achievementsOpen ||
      frame.filterResults;
    if (has) navStackRef.current.push(frame);
    return has;
  }
  function goBack() {
    detailSeqRef.current += 1; // invalida commit pendente de detalhe/coleção
    setLoading(false); // quem invalida o seq destrava o skeleton
    const frame = navStackRef.current.pop();
    if (!frame) { clearOverlays(); return; }
    setDetail(frame.detail || null);
    setSectionPage(frame.sectionPage || null);
    setEpisodeDetail(frame.episodeDetail || null);
    setVisitProfile(frame.visitProfile || null);
    setOpenList(frame.openList || null);
    setCollectionDetail(frame.collectionDetail || null);
    setSeriesPageOpen(!!frame.seriesPageOpen);
    setFilmsPageOpen(!!frame.filmsPageOpen);
    if (frame.seriesTab) setSeriesTab(frame.seriesTab);
    setAchievementsOpen(!!frame.achievementsOpen);
    setFilterResults(frame.filterResults || null);
    if (frame.episodes) setEpisodes(frame.episodes);
    if (frame.openSeason) setOpenSeason(frame.openSeason);
    if (frame.community) setCommunity(frame.community);
    episodesSeriesRef.current = frame.episodesSeriesId ?? null;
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
  useEffect(() => { sessionRef.current = session; }, [session]);
  useEffect(() => { savedRef.current = saved; }, [saved]);
  useEffect(() => { profileRef.current = profile; }, [profile]);
  useEffect(() => { followingRef.current = following; }, [following]);
  useEffect(() => { episodeDetailRef.current = episodeDetail; }, [episodeDetail]);
  // Biblioteca do perfil = Quero ver (saved) + tudo que já foi assistido,
  // curtido, favoritado ou avaliado (myState com metadados). Antes o Perfil
  // lia só de "saved", então marcar Assistido/Curtido num filme que não
  // estava em Quero ver não fazia o filme aparecer no perfil.
  function isFavorite(st) {
    if (!st) return false;
    return st.favorite === true || (st.favorite === undefined && !!st.liked);
  }
  function computeLibrary() {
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
  const libraryMemo = useMemo(() => {
    const lib = computeLibrary();
    libraryRef.current = lib;
    return lib;
  }, [saved, myState]);
  function libraryTitles() { return libraryRef.current; }
  // Grava estado pessoal: carimba _ts nas chaves alteradas (mescla
  // "mais novo vence"), persiste e enfileira o push confirmado.
  function commitState(next, changedKeys) {
    const now = Date.now();
    const stamped = { ...next };
    (changedKeys || []).forEach((k) => {
      if (stamped[k]) stamped[k] = { ...stamped[k], _ts: now };
    });
    myStateRef.current = stamped;
    setMyState(stamped);
    AsyncStorage.setItem("binge_my_state", JSON.stringify(stamped)).catch(() => {});
    pushState(stamped);
    return stamped;
  }
  function seasonCountsFor(id) {
    const seasons = releasedInfoRef.current[id]?.seasons ||
      titleMetaRef.current["tv-" + id]?.seasons || null;
    const map = seasonCountMap(seasons);
    if (!map) return null;
    const out = {};
    Object.values(map).forEach((sn) => { out[sn.n] = sn.count; });
    return out;
  }
  function validEpisodeEntries(state) {
    return validEpisodeEntriesPure(state || myStateRef.current,
      releasedInfoRef.current, titleMetaRef.current, todayLocal());
  }
  // Poda só das séries recém-validadas neste lote (infoBatch fresco),
  // com tombstone por chave e push confirmado na fila. Progresso real
  // não é tocado: registro novo (depois do início da busca) é poupado.
  async function prunePhantomEpisodes(infoBatch, guardTs, deferPush) {
    if (!infoBatch || !Object.keys(infoBatch).length) return 0;
    releasedInfoRef.current = { ...releasedInfoRef.current, ...infoBatch };
    let next = myStateRef.current;
    let removed = 0;
    const today = todayLocal();
    // Agrupa chaves por série numa passada só (não varre 12 mil chaves
    // por série do lote).
    const keysById = {};
    for (const k of Object.keys(next)) {
      const e = epParse(k);
      if (e && infoBatch[e.id]) (keysById[e.id] = keysById[e.id] || []).push(k);
    }
    for (const [id, info] of Object.entries(infoBatch)) {
      const bad = phantomKeysFor(next, id, info, today, guardTs,
        keysById[id] || []);
      for (const k of bad) {
        next = withTombstone(next, k,
          Math.max(Date.now(), (next[k]?._ts || 0) + 1));
        removed += 1;
      }
      // Migração: série marcada inteira ganha a contagem de lançados
      // de hoje como base; episódio novo depois disso reabre a série.
      const sk = "tv-" + id;
      if (next[sk]?.watched && typeof next[sk].wholeCount !== "number" &&
          typeof info.releasedCount === "number" && info.releasedKnown) {
        next = { ...next, [sk]: { ...next[sk], wholeCount: info.releasedCount } };
      }
    }
    if (!removed && next === myStateRef.current) return 0;
    myStateRef.current = next;
    setMyState(next);
    await AsyncStorage.setItem("binge_my_state", JSON.stringify(next)).catch(() => {});
    if (removed && !deferPush) {
      const ok = await pushState(next);
      if (ok) reconcileAchievementsAfterCleanup();
      else markDirty(true);
    } else if (removed) {
      markDirty(true); // push único confirmado no fim do calendário
    } else pushState(next);
    return removed;
  }
  // Depois da limpeza confirmada, selos fantasmas saem da base e das
  // datas — conquista que não está mais desbloqueada não fica exibida.
  async function reconcileAchievementsAfterCleanup() {
    try {
      const all = buildAchievements(achievementStatsRef.current());
      const unlockedIds = all.filter((a) => a.unlocked).map((a) => a.id);
      await AsyncStorage.setItem("binge_ach_unlocked",
        JSON.stringify(unlockedIds));
      setAchDates((prev) => {
        const dates = {};
        unlockedIds.forEach((id) => { if (prev[id]) dates[id] = prev[id]; });
        AsyncStorage.setItem("binge_ach_dates", JSON.stringify(dates)).catch(() => {});
        return dates;
      });
      achBaselineRef.current = true;
    } catch (e) {}
  }
  const achievementStatsRef = useRef(() => ({}));
  const epIndex = useMemo(() => {
    const entries = validEpisodeEntriesPure(myState, releasedInfo,
      titleMeta, todayLocal());
    const countBySeries = {};
    const countBySeason = {};
    const started = new Set();
    const rawStarted = new Set();
    for (const k of Object.keys(myState)) {
      const e = epParse(k);
      if (e && e.season > 0 && myState[k]?.watched)
        rawStarted.add(String(e.id));
    }
    for (const [k] of entries) {
      const id = k.split("-")[1];
      countBySeries[id] = (countBySeries[id] || 0) + 1;
      const e = epParse(k);
      if (e) countBySeason[e.id + "-" + e.season] =
        (countBySeason[e.id + "-" + e.season] || 0) + 1;
      started.add(id);
    }
    const idx = { entries, countBySeries, countBySeason, started, rawStarted };
    epIndexRef.current = idx;
    return idx;
  }, [myState, releasedInfo, titleMeta]);
  function watchedEpisodeCount(id) {
    return epIndexRef.current.countBySeries[String(id)] || 0;
  }
  // Microtexto Zeigarnik da temporada em andamento (ver
  // seasonClosingHintPure): total e lançados vêm dos metadados já
  // carregados, assistidos do índice válido. Sem total, sem texto.
  function seasonClosingHint(id, seasonNumber) {
    if (!seasonNumber) return null;
    const info = releasedInfoRef.current[id] || releasedInfo[id];
    const total = seasonCountMap(info?.seasons)?.[seasonNumber]?.count;
    if (!total) return null;
    return seasonClosingHintPure(total,
      releasedInSeasonOf(info, seasonNumber, todayLocal()),
      epIndexRef.current.countBySeason?.[id + "-" + seasonNumber] || 0);
  }
  // Quero ver lógico: começou a ver (filme assistido, série assistida ou
  // qualquer episódio marcado), sai do Quero ver automaticamente. O
  // registro continua guardado: desmarcar tudo faz voltar ao Quero ver.
  function hasStarted(x) {
    if (!x || typeof x === "string") return false;
    if (myStateRef.current[x.media_type + "-" + x.id]?.watched) return true;
    if (x.media_type !== "tv") return false;
    // Começou = episódio válido assistido; antes da validação, o
    // índice bruto (calculado uma vez) evita varrer 12 mil chaves
    // por card/render. Fantasma validado não conta como começou.
    if (epIndex.started.has(String(x.id))) return true;
    return !validationReadyRef.current &&
      epIndex.rawStarted.has(String(x.id));
  }
  const wantListMemo = useMemo(() => {
    const seen = new Set();
    return saved.filter((x) => {
      if (typeof x === "string" || x.media_type === "person") return false;
      const k = x.media_type + "-" + x.id;
      if (seen.has(k)) return false;
      seen.add(k);
      return !hasStarted(x);
    });
  }, [saved, epIndex, myState, validationReady]);
  function wantToWatchList() { return wantListMemo; }
  // Em breve/Calendário ao vivo: episódio (ou filme) já marcado
  // assistido sai da barra na hora, sem esperar o próximo
  // loadCalendar — marcar na página da série tem que refletir aqui.
  function visibleCalendar() {
    return calendar.filter((c) => c.media_type === "movie"
      ? !(myState["movie-" + c.id] || {}).watched
      : !myState[`ep-${c.id}-${c.season_number}-${c.episode_number}`]?.watched);
  }
  // Regra do "Assistindo · Próximo": a série só fica em cima se tiver
  // episódio JÁ LANÇADO ainda não assistido. Assistiu o último lançado,
  // ela sai daí e fica só no "Em breve" com o próximo a lançar.
  function hasPendingReleasedEpisode(x) {
    // Normaliza na decisão: cache de ontem (ou app aberto virando a
    // meia-noite) não pode segurar o episódio que lançou hoje fora
    // do Assistindo até o próximo loadCalendar terminar.
    const info = normalizeReleasedInfo(
      releasedInfoRef.current[x.id] || releasedInfo[x.id], todayLocal());
    if (!info || !info.releasedCount) return false;
    const st = myStateRef.current["tv-" + x.id] || {};
    if (st.paused) return false; // pausada sai do Assistindo, progresso fica
    const idx = epIndexRef.current;
    const done = idx.countBySeries[String(x.id)] || 0;
    const started = idx.started.has(String(x.id)) ||
      idx.rawStarted.has(String(x.id)) || st.watched || st.tracked;
    if (!started) return false; // nunca começada não entra no Assistindo
    // Progresso individual faltando manda, mesmo com watched/wholeCount
    // gravados por sync antigo (Dexter 17/18 tem que aparecer).
    if (done > 0) return done < info.releasedCount;
    if (st.watched && typeof st.wholeCount === "number")
      return info.releasedCount > st.wholeCount; // episódio novo reabre
    if (st.watched) return false; // marcada inteira, sem base: em dia
    return idx.rawStarted.has(String(x.id));
  }

  useEffect(() => {
    AsyncStorage.multiGet(["binge_sb_key","binge_session","binge_my_state","binge_lists","binge_profile","binge_guest","binge_blocked","binge_reported","binge_released_info","binge_ach_dates","binge_saved","binge_valid_stats","binge_state_dirty"]).then((pairs) => {
      const k = pairs[0][1], sess = pairs[1][1];
      // chave pública embutida: ignora chave antiga salva no aparelho
      if (sess) { try { const parsed = JSON.parse(sess); setSession(parsed); refreshSession(parsed); } catch (e) {} }
      const ms = pairs[2] && pairs[2][1];
      if (ms) { try { const parsed = JSON.parse(ms);
        if (parsed && typeof parsed === "object" && !Array.isArray(parsed)) {
          for (const kk of Object.keys(parsed))
            if (!parsed[kk] || typeof parsed[kk] !== "object") delete parsed[kk];
          myStateRef.current = parsed; setMyState(parsed);
        } } catch (e) {} }
      const ls = pairs[3] && pairs[3][1];
      if (ls) { try { const v = JSON.parse(ls); if (Array.isArray(v)) setLists(v); } catch (e) {} }
      const pf = pairs[4] && pairs[4][1];
      if (pf) { try { setProfile(JSON.parse(pf)); } catch (e) {} }
      if (pairs[5] && pairs[5][1]) setGuestOk(true);
      try { if (pairs[6] && pairs[6][1]) { const v = JSON.parse(pairs[6][1]); if (Array.isArray(v)) setBlocked(v); } } catch (e) {}
      try { if (pairs[7] && pairs[7][1]) { const v = JSON.parse(pairs[7][1]); if (Array.isArray(v)) setReported(v); } } catch (e) {}
      try { if (pairs[8] && pairs[8][1]) { const parsed = JSON.parse(pairs[8][1]);
        // Cache gravado antes do episódio sair: promove o que venceu
        // de ontem pra hoje já na abertura, sem esperar a rede.
        for (const id of Object.keys(parsed))
          parsed[id] = normalizeReleasedInfo(parsed[id], todayLocal());
        releasedInfoRef.current = parsed; setReleasedInfo(parsed); } } catch (e) {}
      try { if (pairs[9] && pairs[9][1]) setAchDates(JSON.parse(pairs[9][1])); } catch (e) {}
      try { if (pairs[10] && pairs[10][1]) { const parsed = JSON.parse(pairs[10][1]);
        if (Array.isArray(parsed)) { savedRef.current = parsed; setSaved(parsed); } } } catch (e) {}
      try { if (pairs[11] && pairs[11][1]) { const parsed = JSON.parse(pairs[11][1]);
        validSnapshotRef.current = parsed; setValidSnapshot(parsed); } } catch (e) {}
      if (pairs[12] && pairs[12][1]) stateDirtyRef.current = true;
      setAuthReady(true);
    }).catch(() => setAuthReady(true));
    AsyncStorage.getItem("binge_prefs").then((v) => {
      if (v) { try {
        const parsed = JSON.parse(v);
        // Migração única Cinema Vivo (29/12/2026): quem estava salvo
        // num tema antigo (ex.: Noir) abre uma vez no Preto & Âmbar
        // novo; a flag impede repetir — depois pode voltar ao Noir.
        if (!parsed.cinemaVivoV1) {
          const migrated = { ...parsed, theme: "ambar", cinemaVivoV1: true };
          setPrefs({ ...DEFAULT_PREFS, ...migrated });
          AsyncStorage.setItem("binge_prefs",
            JSON.stringify({ ...DEFAULT_PREFS, ...migrated })).catch(() => {});
        } else setPrefs({ ...DEFAULT_PREFS, ...parsed });
      } catch (e) {} }
    });
    AsyncStorage.getItem("binge_onboarded").then((v) => { if (!v) setOnboardStep(0); });
    // Selo "Último login": só o método (apple/google/email), nunca
    // credencial nenhuma.
    AsyncStorage.getItem("binge_last_login").then((v) => {
      if (v === "apple" || v === "google" || v === "email")
        setLastLoginMethod(v);
    }).catch(() => {});
    AsyncStorage.getItem("binge_following").then((v) => {
      if (v) { try { const a = JSON.parse(v); if (Array.isArray(a)) setFollowing(a); } catch (err) {} }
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
    // separados. Embutir "?query=" no path fazia o proxy responder 400.
    // Timeout de 12s: rede travada vira erro tratável, não tela eterna.
    // /recommendations e /collection respondem 400 no proxy (confirmado):
    // degradamos sem gastar a chamada. Pendência: liberar essas rotas na
    // Edge Function `tmdb` no Supabase (passo do Will, sem chave no chat).
    const [cleanPath, queryString] = String(path).split("?");
    if (/\/recommendations$/.test(cleanPath) || /^\/collection\//.test(cleanPath))
      throw new Error("TMDB rota não liberada no proxy");
    const params = new URLSearchParams({ path: cleanPath, language: lang || "pt-PT" });
    if (queryString) {
      for (const [k, v] of new URLSearchParams(queryString)) params.set(k, v);
    }
    const ctrl = typeof AbortController !== "undefined" ? new AbortController() : null;
    const timer = ctrl ? setTimeout(() => ctrl.abort(), 12000) : null;
    try {
      const r = await fetch(`${TMDB_PROXY}?${params.toString()}`,
        ctrl ? { signal: ctrl.signal } : undefined);
      if (!r.ok) throw new Error("TMDB " + r.status);
      return await r.json();
    } finally { if (timer) clearTimeout(timer); }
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
          vote_average: item.vote_average,
          release_date: item.release_date || null,
          first_air_date: item.first_air_date || null }];
    savedRef.current = next;
    setSaved(next);
    await AsyncStorage.setItem("binge_saved", JSON.stringify(next));
    // Tombstone/alive sincronizado: remover Quero ver não ressuscita
    // no pull; readicionar depois também vence o tombstone antigo.
    commitState(exists
      ? withTombstone(myStateRef.current, "saved:" + id)
      : withAlive(myStateRef.current, "saved:" + id), []);
    if (session && sbKey) {
      try {
        const st = myStateRef.current[id] || {};
        if (exists && !(st.watched || st.liked || st.favorite || st.rating)) {
          const rd = await fetch(`${sbUrl}/rest/v1/user_titles?tmdb_id=eq.${item.id}&media_type=eq.${item.media_type}`, {
            method: "DELETE",
            headers: { apikey: sbKey, Authorization: `Bearer ${session.access_token}` },
          });
          if (!rd.ok) stateDirtyRef.current = true;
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
    const seq = searchSeqRef.current;
    setLoading(true);
    try {
      const d = await tmdb("/trending/all/week");
      if (seq !== searchSeqRef.current) return;
      setItems((d.results || []).filter((x) => x.media_type === "movie" || x.media_type === "tv"));
    } catch (e) { if (seq === searchSeqRef.current) setItems([]); }
    if (seq === searchSeqRef.current) setLoading(false);
  }
  async function runSearch(q, page) {
    const enc = encodeURIComponent(cleanSearchQuery(q));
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
    const norm = foldText;
    const nq = foldText(cleanSearchQuery(q));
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
    const peopleHits = all.filter((x) => x.media_type === "person").slice(0, 6);
    const titleHits = all.filter((x) => x.media_type !== "person");
    const totalPages = Math.max(...settled.map((s2) =>
      s2.status === "fulfilled" ? (s2.value.total_pages || 1) : 1));
    // Títulos primeiro (a série/filme procurado em destaque), pessoas por
    // último — quem pesquisa procura o título antes do elenco.
    const anyOk = settled.some((x) => x.status === "fulfilled");
    return { results: [...titleHits, ...peopleHits],
      hasMore: page < Math.min(totalPages, 10), offline: !anyOk };
  }
  async function searchUsers(q) {
    const seq = ++searchSeqRef.current;
    const clean = cleanSearchQuery(q).replace(/[,()%_\\]/g, "");
    if (clean.length < 2) { setUserResults(null); setUserMsg(""); return; }
    setLoading(true);
    try {
      const h = { apikey: sbKey, Authorization: `Bearer ${session?.access_token || sbKey}` };
      const cols = "id,username,display_name,bio,instagram_handle,x_handle,bg_url,avatar_emoji";
      const fetchUsers = async (term) => {
        const pattern = term.split(/\s+/).map(encodeURIComponent).join("*");
        let r = await fetch(
          `${sbUrl}/rest/v1/profiles?select=${cols},avatar_url&or=(username.ilike.*${pattern}*,display_name.ilike.*${pattern}*)&limit=30`,
          { headers: h });
        let d = await r.json();
        if (!Array.isArray(d)) {
          r = await fetch(
            `${sbUrl}/rest/v1/profiles?select=${cols}&or=(username.ilike.*${pattern}*,display_name.ilike.*${pattern}*)&limit=30`,
            { headers: h });
          d = await r.json();
        }
        return d;
      };
      let data = await fetchUsers(clean);
      // Postel: "joão" também acha "joao" e vice-versa — se a forma
      // digitada não trouxer ninguém, tenta a forma sem acento.
      const folded = foldText(clean);
      if (Array.isArray(data) && !data.length && folded !== clean.toLowerCase())
        data = await fetchUsers(folded);
      if (seq !== searchSeqRef.current) return;
      if (!Array.isArray(data)) throw new Error("users");
      const rows = data
        .filter((u) => u.id !== session?.user?.id && !blocked.includes(u.id));
      setUserResults(rows);
      setUserMsg(rows.length ? "" :
        `Nenhum usuário encontrado para "${cleanSearchQuery(q)}". Confira o nome ou o @.`);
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
      if (seq === searchSeqRef.current && Object.keys(lv).length)
        setUserLevels((prev) => ({ ...prev, ...lv }));
    } catch (e) {
      if (seq === searchSeqRef.current) {
        setUserResults([]);
        setUserMsg("Não consegui buscar usuários agora. Confira a conexão e tente de novo.");
      }
    }
    if (seq === searchSeqRef.current) setLoading(false);
  }
  function search(q, typeOverride) {
    const seq = ++searchSeqRef.current;
    setQuery(q);
    if (searchTimer.current) clearTimeout(searchTimer.current);
    if ((typeOverride || discoverType) === "users") {
      if (cleanSearchQuery(q).length < 2) { setUserResults(null); setUserMsg(""); return; }
      searchTimer.current = setTimeout(() => searchUsers(q), 350);
      return;
    }
    if (cleanSearchQuery(q).length < 2) { setSearchHasMore(false); setGenreFilter(null); loadTrending(); return; }
    searchTimer.current = setTimeout(async () => {
      setLoading(true);
      try {
        const { results, hasMore, offline } = await runSearch(q, 1);
        if (seq !== searchSeqRef.current) return;
        if (offline) {
          setItems([]); setSearchHasMore(false);
          setUserMsg("Sem conexão com o catálogo agora — confira a internet e tente de novo.");
          setLoading(false);
          return;
        }
        setUserMsg("");
        setItems(results); setSearchPage(1); setSearchHasMore(hasMore);
      } catch (e) {
        if (seq === searchSeqRef.current) { setItems([]); setSearchHasMore(false); }
      }
      if (seq === searchSeqRef.current) setLoading(false);
    }, 350);
  }
  async function loadMoreSearch() {
    if (!query.trim() || loading) return;
    const seq = searchSeqRef.current;
    const q0 = query;
    setLoading(true);
    try {
      const nextPage = searchPage + 1;
      const { results, hasMore } = await runSearch(q0, nextPage);
      if (seq !== searchSeqRef.current) { setLoading(false); return; }
      setItems((prev) => {
        const keys = new Set(prev.map((x) => x.media_type + "-" + x.id));
        return [...prev, ...results.filter((x) => !keys.has(x.media_type + "-" + x.id))];
      });
      setSearchPage(nextPage); setSearchHasMore(hasMore);
    } catch (e) {}
    if (seq === searchSeqRef.current) setLoading(false);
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
  function rememberLoginMethod(method) {
    setLastLoginMethod(method);
    AsyncStorage.setItem("binge_last_login", method).catch(() => {});
  }
  function toggleEmailForm() {
    const next = !emailOpen;
    setEmailOpen(next);
    emailFormAnim.stopAnimation();
    Animated.timing(emailFormAnim, { toValue: next ? 1 : 0,
      duration: prefs.animations ? 220 : 0,
      easing: Easing.inOut(Easing.cubic), useNativeDriver: true }).start();
    if (next) setTimeout(() => loginScrollRef.current?.scrollToEnd(
      { animated: !!prefs.animations }), prefs.animations ? 240 : 0);
  }
  function bumpAuthShake(emailBad, passwordBad) {
    setAuthShake((p) => ({ email: p.email + (emailBad ? 1 : 0),
      password: p.password + (passwordBad ? 1 : 0) }));
  }
  async function resetPassword() {
    if (authBusyRef.current) return;
    if (emailInlineError(email)) {
      setAuthTouched((p) => ({ ...p, email: true }));
      bumpAuthShake(true, false);
      setAuthMsg("Escreva seu e-mail aí em cima que eu mando o link de recuperação.");
      return;
    }
    authBusyRef.current = true; setAuthBusy(true); setAuthAction("recover");
    try {
      await sbAuth("recover?redirect_to=" +
        encodeURIComponent("bingetheory://auth/recovery"),
        { email: cleanEmailInput(email) });
      setAuthMsg("Link de recuperação enviado. Confere seu e-mail e toca no link — ele abre o app direto na tela de nova senha.");
    } catch (e) { setAuthMsg(e.message); }
    finally { authBusyRef.current = false; setAuthBusy(false); setAuthAction(""); }
  }
  function closeRecovery(msg) {
    const rec = recovery;
    setRecovery(null); setNewPassword(""); setNewPassword2("");
    setRecoveryMsg(""); setRecoveryTouched(false);
    // Revoga a sessão de recuperação no servidor: token descartado
    // não continua válido até expirar sozinho.
    if (rec?.access_token) {
      fetch(`${sbUrl}/auth/v1/logout`, { method: "POST",
        headers: { apikey: sbKey,
          Authorization: `Bearer ${rec.access_token}` } }).catch(() => {});
    }
    if (!sessionRef.current) {
      setShowLogin(true); setAuthMode("entrar"); setEmailOpen(true);
      emailFormAnim.setValue(1);
    }
    if (msg) setAuthMsg(msg);
  }
  async function handleRecoveryUrl(url) {
    const parsed = parseRecoveryUrl(url);
    if (!parsed) return;
    setNewPassword(""); setNewPassword2(""); setRecoveryTouched(false);
    if (parsed.error) {
      setRecovery({ error: parsed.error });
      setRecoveryMsg("Este link expirou ou já foi usado. Pede um novo link de recuperação e toca nele assim que chegar.");
      return;
    }
    setRecovery(parsed); setRecoveryMsg("");
    // Valida já: link expirado mostra erro aqui, não depois de
    // digitar a senha. Sem rede não condena o link — o PUT decide.
    try {
      const r = await fetch(`${sbUrl}/auth/v1/user`, {
        headers: { apikey: sbKey,
          Authorization: `Bearer ${parsed.access_token}` } });
      if (r.status === 401 || r.status === 403) {
        setRecovery({ error: "expirado" });
        setRecoveryMsg("Este link expirou ou já foi usado. Pede um novo link de recuperação e toca nele assim que chegar.");
        return;
      }
      if (r.ok) {
        const user = await r.json().catch(() => null);
        if (user?.email) setRecovery((prev) =>
          prev?.access_token === parsed.access_token
            ? { ...prev, email: user.email } : prev);
      }
    } catch (e) {}
  }
  useEffect(() => {
    // App fechado: getInitialURL. App aberto: evento 'url'.
    Linking.getInitialURL().then((url) => {
      if (url) handleRecoveryUrl(url);
    }).catch(() => {});
    const sub = Linking.addEventListener("url", (ev) => {
      if (ev?.url) handleRecoveryUrl(ev.url);
    });
    return () => { try { sub.remove(); } catch (e) {} };
  }, []);
  async function submitNewPassword() {
    if (authBusyRef.current || !recovery?.access_token) return;
    setRecoveryTouched(true);
    if (passwordInlineError(newPassword, 8)) {
      setRecoveryMsg("A nova senha precisa de pelo menos 8 caracteres.");
      return;
    }
    if (newPassword !== newPassword2) {
      setRecoveryMsg("As duas senhas não conferem — digita a mesma nos dois campos.");
      return;
    }
    authBusyRef.current = true; setAuthBusy(true);
    setAuthAction("nova-senha"); setRecoveryMsg("");
    try {
      const r = await fetch(`${sbUrl}/auth/v1/user`, {
        method: "PUT",
        headers: { apikey: sbKey, "Content-Type": "application/json",
          Authorization: `Bearer ${recovery.access_token}` },
        body: JSON.stringify({ password: newPassword }) });
      const d = await r.json().catch(() => ({}));
      if (r.status === 401 || r.status === 403) {
        setRecovery({ error: "expirado" });
        setRecoveryMsg("Este link expirou ou já foi usado. Pede um novo link de recuperação e toca nele assim que chegar.");
        return;
      }
      if (!r.ok) {
        setRecoveryMsg(d.msg || d.error_description || d.message ||
          "Não consegui trocar a senha agora. Tenta de novo.");
        return;
      }
      // Sucesso: NÃO loga direto com o token de recuperação. Revoga
      // essa sessão e volta ao login — entrar com a senha nova prova
      // que ela funciona e evita sincronizar biblioteca de outra
      // conta neste aparelho sem a pessoa perceber.
      if (recovery.email) setEmail(recovery.email);
      setPassword("");
      closeRecovery("Senha trocada. Entra com a nova senha.");
      showToast("Senha trocada", "Entra com a nova senha.");
    } catch (e) {
      setRecoveryMsg("Sem conexão para trocar a senha. Confere a internet e tenta de novo — o link continua válido por pouco tempo.");
    } finally {
      authBusyRef.current = false; setAuthBusy(false); setAuthAction("");
    }
  }
  async function signIn() {
    if (authBusyRef.current) return;
    if (emailInlineError(email) || passwordInlineError(password)) {
      setAuthTouched({ email: true, password: true });
      bumpAuthShake(!!emailInlineError(email), !!passwordInlineError(password));
      setAuthMsg("Confira o e-mail e a senha (mínimo 6 caracteres)."); return;
    }
    authBusyRef.current = true; setAuthBusy(true); setAuthAction("entrar");
    try {
      const d = await sbAuth("token?grant_type=password", { email: cleanEmailInput(email), password });
      const sess = { access_token: d.access_token, refresh_token: d.refresh_token, user: d.user };
      setSession(sess);
      await AsyncStorage.setItem("binge_session", JSON.stringify(sess));
      rememberLoginMethod("email");
      setShowLogin(false);
      setAuthMsg("Login feito. Sincronizando tudo…");
      await syncAll(sess);
    } catch (e) { setAuthMsg(e.message); }
    finally { authBusyRef.current = false; setAuthBusy(false); setAuthAction(""); }
  }
  async function signUp() {
    if (!termsOk) { setAuthMsg("Para criar conta, aceite os Termos de Uso."); return; }
    if (authBusyRef.current) return;
    if (emailInlineError(email) || passwordInlineError(password, 8)) {
      setAuthTouched({ email: true, password: true });
      bumpAuthShake(!!emailInlineError(email), !!passwordInlineError(password, 8));
      setAuthMsg("Confira o e-mail e a senha (mínimo 8 caracteres)."); return;
    }
    authBusyRef.current = true; setAuthBusy(true); setAuthAction("criar");
    try {
      const d = await sbAuth("signup", { email: cleanEmailInput(email), password });
      if (d.access_token) {
        const sess = { access_token: d.access_token, refresh_token: d.refresh_token, user: d.user };
        setSession(sess);
        await AsyncStorage.setItem("binge_session", JSON.stringify(sess));
        rememberLoginMethod("email");
        setShowLogin(false);
        setAuthMsg("Conta criada. Boa maratona.");
        await syncAll(sess);
      } else {
        rememberLoginMethod("email");
        setAuthMsg("Conta criada. Confirma pelo link no seu e-mail e entra aqui.");
        setAuthMode("entrar");
      }
    } catch (e) { setAuthMsg(e.message); }
    finally { authBusyRef.current = false; setAuthBusy(false); setAuthAction(""); }
  }
  async function signInApple() {
    if (authBusyRef.current) return;
    if (!AppleAuth) { setAuthMsg("Entrar com Apple só funciona no app instalável atualizado."); return; }
    authBusyRef.current = true; setAuthBusy(true);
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
      rememberLoginMethod("apple");
      setShowLogin(false);
      setAuthMsg("Sessão iniciada com Apple. Boa maratona.");
      await syncAll(sess);
    } catch (e) {
      if (e?.code === "ERR_REQUEST_CANCELED") return;
      setAuthMsg("Não consegui concluir o login com Apple. " + (e?.message || ""));
    } finally { authBusyRef.current = false; setAuthBusy(false); }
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
          const del = async (url) => {
            const r = await fetch(url, { method: "DELETE",
              headers: { ...h, Prefer: "return=representation" } });
            if (!r.ok && r.status !== 404) { failed = true; return; }
            await r.json().catch(() => null); // linhas apagadas conferidas
          };
          try {
            for (const t of ["activity","comments","follows","user_titles","episode_progress","user_state","lists","reports","blocks"]) {
              const col = t === "follows" || t === "blocks" ? "follower_id" : t === "reports" ? "reporter_id" : "user_id";
              const realCol = t === "blocks" ? "blocker_id" : col;
              await del(`${sbUrl}/rest/v1/${t}?${realCol}=eq.${me}`);
            }
            // Foto de perfil no Storage (bucket avatars).
            try {
              await fetch(`${sbUrl}/storage/v1/object/avatars/${me}.jpg`,
                { method: "DELETE", headers: h });
            } catch (e) {}
            await del(`${sbUrl}/rest/v1/follows?following_id=eq.${me}`);
            await del(`${sbUrl}/rest/v1/blocks?blocked_id=eq.${me}`);
            await del(`${sbUrl}/rest/v1/profiles?id=eq.${me}`);
          } catch (err) { failed = true; }
          if (failed) {
            Alert.alert("Não consegui excluir agora",
              "O servidor não confirmou a exclusão (conexão ou sessão). Nada foi apagado neste aparelho — tente de novo logado.");
            return;
          }
          await clearUserData();
          setSettingsPage(null); setShowLogin(true);
          Alert.alert("Conta excluída", "Seus dados foram apagados. O registro de login em si só some com uma rota administrativa no servidor (pendência documentada) — ele não guarda mais nenhum dado seu. Obrigado por ter usado o Binge Theory.");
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
        // Sessão revogada/expirada: não fingir que está logado. Os
        // dados locais ficam, mas marcados com o dono — outra conta
        // não os adota (ver ensureDataOwner no syncAll).
        sessionRef.current = null;
        setSession(null);
        await AsyncStorage.removeItem("binge_session");
        setAuthMsg("Sua sessão expirou. Entre de novo para sincronizar.");
        return;
      }
      // 5xx: servidor falhou; mantém a sessão local sem sincronizar
      // (não finge login confirmado) e avisa.
      if (gen === sessionGenRef.current) {
        setSession(sess);
        setAuthMsg("Não consegui confirmar sua sessão agora (servidor). Seus dados estão neste aparelho; tente sincronizar daqui a pouco.");
        initialPullDoneRef.current = true; loadCalendar(true);
      }
      return;
    } catch (err) {
      if (gen === sessionGenRef.current) {
        setSession(sess);
        setAuthMsg("Sem conexão para confirmar a sessão. Você pode explorar; a sincronização volta com a internet.");
        initialPullDoneRef.current = true; loadCalendar(true);
      }
    }
  }
  async function signInGoogle() {
    if (authBusyRef.current) return;
    authBusyRef.current = true; setAuthBusy(true);
    const redirect = "bingetheory://auth/callback";
    const url = `${sbUrl}/auth/v1/authorize?provider=google&redirect_to=${encodeURIComponent(redirect)}`;
    if (!WebBrowser) { Linking.openURL(url);
      authBusyRef.current = false; setAuthBusy(false); return; }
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
      rememberLoginMethod("google");
      setShowLogin(false);
      setAuthMsg("Sessão iniciada com Google. Boa maratona.");
      await syncAll(sess);
    } catch (err) { setAuthMsg("Não consegui concluir o login com Google."); }
    finally { authBusyRef.current = false; setAuthBusy(false); }
  }
  async function clearUserData() {
    sessionGenRef.current += 1;
    setSession(null); setGuestOk(false); setSaved([]); setMyState({});
    setLists([]); setFollowing([]); setBlocked([]); setReported([]);
    setProfile({ name: "", username: "", avatar: "🎬", bg: null, instagram: "", x: "", bio: "", photo: "" });
    setFeed([]); setCalendar([]); setNextEpisodes({});
    myStateRef.current = {}; savedRef.current = []; nextEpRef.current = {};
    profileRef.current = { name: "", username: "", avatar: "🎬", bg: null, instagram: "", x: "", bio: "", photo: "" };
    listsRef.current = []; followingRef.current = [];
    setFollowCounts({ seguindo: 0, seguidores: 0 }); setPeople([]);
    achQueueRef.current = []; setAchBanner(null); setSealAch(null);
    if (profilePushTimer.current) clearTimeout(profilePushTimer.current);
    usernameDirtyRef.current = false; calendarAtRef.current = 0;
    releasedInfoRef.current = {}; setReleasedInfo({});
    titleMetaRef.current = {}; setTitleMeta({});
    navStackRef.current = []; clearOverlays();
    try { setRepairDiag(null); setRepairSel({}); setDataTool(null); setDataMsg(""); } catch (e) {}
    await AsyncStorage.multiRemove(["binge_session","binge_saved","binge_my_state",
      "binge_lists","binge_profile","binge_following","binge_guest",
      "binge_blocked","binge_reported","binge_next_episodes",
      "binge_ach_unlocked","binge_ach_dates","binge_valid_stats",
      "binge_data_owner","binge_state_dirty"]).catch(() => {});
    achBaselineRef.current = false; setAchDates({});
    sessionRef.current = null; initialPullDoneRef.current = false;
    validSnapshotRef.current = null; setValidSnapshot(null);
    validationReadyRef.current = false; setValidationReady(false);
    libraryRef.current = [];
  }
  async function signOut() {
    if (stateDirtyRef.current) {
      const go = await new Promise((res) => Alert.alert(
        "Há mudanças ainda não sincronizadas",
        "Se sair agora, marcações/deleções deste aparelho que ainda não subiram podem voltar atrás no próximo login. Fique online e sincronize antes, ou saia mesmo assim.",
        [{ text: "Ficar e sincronizar", style: "cancel", onPress: () => res(false) },
         { text: "Sair mesmo assim", style: "destructive", onPress: () => res(true) }]));
      if (!go) return;
    }
    // Revoga a sessão no servidor e limpa os dados do aparelho: o
    // próximo usuário não herda nem "adota" a biblioteca de quem saiu.
    const sess = sessionRef.current || session;
    if (sess?.access_token) {
      try {
        await fetch(`${sbUrl}/auth/v1/logout`, { method: "POST",
          headers: { apikey: sbKey, Authorization: `Bearer ${sess.access_token}` } });
      } catch (e) {}
    }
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
        // Desbloqueio tem tombstone: linha antiga no servidor não
        // re-bloqueia; e pedimos a remoção dela de novo.
        const tomb = ids.filter((id) =>
          isTombstoned(myStateRef.current, "block:" + id));
        for (const id of tomb) {
          fetch(`${sbUrl}/rest/v1/blocks?blocker_id=eq.${s2.user.id}&blocked_id=eq.${id}`,
            { method: "DELETE",
              headers: { apikey: sbKey, Authorization: `Bearer ${s2.access_token}` } })
            .catch(() => {});
        }
        const aliveIds = ids.filter((id) => !tomb.includes(id));
        // Servidor manda: desbloqueio em outro aparelho propaga.
        // Local só entra se tiver alive mais novo que o tombstone.
        const merged = [...new Set(aliveIds)]
          .filter((id) => !isTombstoned(myStateRef.current, "block:" + id));
        setBlocked(merged);
        AsyncStorage.setItem("binge_blocked", JSON.stringify(merged)).catch(() => {});
      }
    } catch (e) {}
  }
  function reportContent(kind, target) {
    if (!session?.access_token) {
      showToast("Entre na sua conta", "Para denunciar conteúdo, entre na sua conta primeiro.");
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
          // Denunciar perfil oculta a pessoa na hora (feed, pessoas,
          // listas) e fecha o perfil aberto dela.
          if (kind === "profile" && target.userId) {
            setFeed((prev) => prev.filter((a) => a.user_id !== target.userId));
            setPeople((prev) => prev.filter((u) => u.id !== target.userId));
            if (visitProfile?.id === target.userId) goBack();
          }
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
          showToast(serverOk ? "Denúncia enviada" : "Conteúdo ocultado",
            serverOk
              ? "Obrigado. O conteúdo foi ocultado para você e será analisado em até 24 horas."
              : "O conteúdo foi ocultado neste aparelho, mas o servidor não confirmou a denúncia. Tente de novo mais tarde.");
        } }]);
  }
  function blockUser(userId, name) {
    if (!userId) return;
    if (!session?.access_token) {
      showToast("Entre na sua conta", "Para bloquear um usuário, entre na sua conta primeiro.");
      return;
    }
    Alert.alert("Bloquear usuário",
      `Bloquear ${name || "este usuário"}? Você não verá mais comentários, listas e atividade dele.`,
      [{ text: "Cancelar", style: "cancel" },
       { text: "Bloquear", style: "destructive", onPress: async () => {
          commitState(withAlive(myStateRef.current, "block:" + userId), []);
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
          showToast("Usuário bloqueado",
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
    const ids = [...blocked];
    let st = myStateRef.current;
    ids.forEach((id) => { st = withTombstone(st, "block:" + id); });
    commitState(st, []);
    setBlocked([]);
    await AsyncStorage.removeItem("binge_blocked");
    if (session?.access_token) {
      try {
        const r = await fetch(`${sbUrl}/rest/v1/blocks?blocker_id=eq.${session.user.id}`,
          { method: "DELETE",
            headers: { apikey: sbKey, Authorization: `Bearer ${session.access_token}`,
              Prefer: "return=representation" } });
        if (!r.ok) throw new Error("blocks " + r.status);
      } catch (e) {
        showToast("Desbloqueio neste aparelho",
          "O servidor não confirmou ainda, mas o desbloqueio ficou registrado e não volta atrás no próximo sync.");
      }
    }
  }
  // ===== Sincronização serializada (fila única) =====
  // Push/pull nunca correm ao mesmo tempo: cada operação entra na fila
  // e espera a anterior. Push confere r.ok e tenta de novo; se falhar,
  // marca "sujo" e o próximo sync reenvia — nada some em silêncio.
  function enqueueSync(job) {
    const gen = sessionGenRef.current;
    const guarded = () => (gen === sessionGenRef.current ? job() : false);
    const run = syncQueueRef.current.then(guarded, guarded);
    syncQueueRef.current = run.catch(() => {});
    return run;
  }
  function sbHeaders(sess) {
    return { apikey: sbKey, Authorization: `Bearer ${(sess || sessionRef.current)?.access_token || sbKey}`,
      "Content-Type": "application/json" };
  }
  async function markDirty(dirty) {
    stateDirtyRef.current = dirty;
    try {
      if (dirty) await AsyncStorage.setItem("binge_state_dirty", "1");
      else await AsyncStorage.removeItem("binge_state_dirty");
    } catch (e) {}
  }
  async function pushStateRaw(state, sess) {
    if (!sess?.access_token || !sbKey) { await markDirty(true); return false; }
    // Snapshot antigo na fila não pode apagar mescla/marcação mais
    // nova: o que sobe é a mescla do snapshot com o estado atual
    // (tombstones e _ts decidem), e o aparelho fica com ela também.
    if (sessionRef.current?.user?.id === sess.user.id)
      state = mergeStates(myStateRef.current, state);
    if (sessionRef.current?.user?.id === sess.user.id &&
        JSON.stringify(state) !== JSON.stringify(myStateRef.current)) {
      myStateRef.current = state;
      setMyState(state);
      AsyncStorage.setItem("binge_my_state", JSON.stringify(state)).catch(() => {});
    }
    for (let attempt = 0; attempt < 3; attempt++) {
      try {
        const r = await fetch(`${sbUrl}/rest/v1/user_state`, { method: "POST",
          headers: { ...sbHeaders(sess), Prefer: "resolution=merge-duplicates" },
          body: JSON.stringify({ user_id: sess.user.id, state,
            updated_at: new Date().toISOString() }) });
        if (r.ok) { await markDirty(false); return true; }
        if (r.status === 401 || r.status === 403) break;
      } catch (err) {}
      await new Promise((res) => setTimeout(res, 600 * (attempt + 1)));
    }
    await markDirty(true);
    return false;
  }
  function pushState(state) {
    const sess = sessionRef.current;
    if (!sess?.access_token) { markDirty(true); return Promise.resolve(false); }
    return enqueueSync(() => pushStateRaw(state, sess));
  }
  async function pullStateRaw(sess) {
    const r = await fetch(
      `${sbUrl}/rest/v1/user_state?select=state&user_id=eq.${sess.user.id}`,
      { headers: sbHeaders(sess) });
    if (!r.ok) throw new Error("user_state " + r.status);
    const rows = await r.json();
    const cloud = Array.isArray(rows) && rows[0] ? rows[0].state : null;
    if (cloud && Object.keys(cloud).length) {
      // Mescla por _ts + tombstones: deleção/poda não ressuscita e o
      // resultado mesclado é REENVIADO (antes ficava só no aparelho e
      // a nuvem continuava inflada para sempre).
      const merged = mergeStates(myStateRef.current, cloud);
      myStateRef.current = merged; setMyState(merged);
      await AsyncStorage.setItem("binge_my_state", JSON.stringify(merged));
      if (JSON.stringify(merged) !== JSON.stringify(cloud))
        await pushStateRaw(merged, sess);
      return merged;
    }
    if (Object.keys(myStateRef.current).length)
      await pushStateRaw(myStateRef.current, sess);
    return myStateRef.current;
  }
  async function syncSavedRaw(sess) {
    const r = await fetch(
      `${sbUrl}/rest/v1/user_titles?select=tmdb_id,media_type,status,rating&user_id=eq.${sess.user.id}`,
      { headers: { apikey: sbKey, Authorization: `Bearer ${sess.access_token}` } });
    if (!r.ok) throw new Error("user_titles " + r.status);
    const rows = await r.json();
    if (!Array.isArray(rows)) throw new Error("resposta inesperada");
    const state0 = myStateRef.current;
    const rawStartedIds = new Set();
    for (const k of Object.keys(state0)) {
      const e = epParse(k);
      if (e && e.season > 0 && state0[k]?.watched) rawStartedIds.add(e.id);
    }
    const startedRaw = (type, id) =>
      !!state0[type + "-" + id]?.watched ||
      (type === "tv" && rawStartedIds.has(Number(id)));
    const wantMap = new Map();
    for (const x of savedRef.current) {
      if (typeof x === "string") continue;
      const k = x.media_type + "-" + x.id;
      if (!isTombstoned(state0, "saved:" + k)) wantMap.set(k, x);
    }
    const stateNext = { ...state0 };
    let stateChanged = false;
    for (const x of rows) {
      const k = x.media_type + "-" + x.tmdb_id;
      if (isTombstoned(state0, "saved:" + k) &&
          !(state0[k]?.watched || state0[k]?.liked || state0[k]?.favorite)) {
        // Removido do Quero ver neste aparelho: apaga a linha da nuvem
        // em vez de deixar ela voltar no próximo pull.
        await fetch(`${sbUrl}/rest/v1/user_titles?user_id=eq.${sess.user.id}&tmdb_id=eq.${x.tmdb_id}&media_type=eq.${x.media_type}`,
          { method: "DELETE", headers: sbHeaders(sess) }).catch(() => {});
        wantMap.delete(k);
        continue;
      }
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
        poster_path: poster, vote_average: vote,
        release_date: wantMap.get(k)?.release_date || null,
        first_air_date: wantMap.get(k)?.first_air_date || null };
      const epProgress = x.media_type === "tv" && rawStartedIds.has(Number(x.tmdb_id));
      if (x.status === "watched" || startedRaw(x.media_type, x.tmdb_id)) {
        // Começado NÃO é assistido inteiro: episódio marcado nunca
        // promove a série a "watched" (era isso que esvaziava o
        // Assistindo). watched do servidor só vira marcação inteira
        // sem progresso individual contradizendo.
        if (!stateNext[k]?.watched && x.status === "watched" && !epProgress) {
          stateNext[k] = { ...(stateNext[k] || {}), watched: true, meta,
            ...(x.rating ? { rating: x.rating } : {}) };
          stateChanged = true;
        } else if (epProgress && stateNext[k] && !stateNext[k].tracked) {
          stateNext[k] = { ...stateNext[k], tracked: true, meta };
          stateChanged = true;
        }
        if (!wantMap.has(k)) wantMap.set(k, meta);
      } else if (!wantMap.has(k)) {
        wantMap.set(k, meta);
      }
    }
    for (const x of wantMap.values()) {
      if (!rows.some((row) => row.tmdb_id === x.id && row.media_type === x.media_type)) {
        await fetch(`${sbUrl}/rest/v1/user_titles`, { method: "POST",
          headers: { ...sbHeaders(sess), Prefer: "resolution=merge-duplicates" },
          body: JSON.stringify({ user_id: sess.user.id, tmdb_id: x.id,
            media_type: x.media_type,
            status: (state0[x.media_type + "-" + x.id]?.watched &&
              !(x.media_type === "tv" && rawStartedIds.has(Number(x.id))))
              ? "watched" : "want" }) })
          .catch(() => {});
      }
    }
    const merged = [...wantMap.values()];
    savedRef.current = merged;
    setSaved(merged);
    await AsyncStorage.setItem("binge_saved", JSON.stringify(merged));
    if (stateChanged) {
      myStateRef.current = stateNext;
      setMyState(stateNext);
      await AsyncStorage.setItem("binge_my_state", JSON.stringify(stateNext));
    }
    const seenWant = new Set();
    const wantCount = merged.filter((x) => {
      if (typeof x === "string" || x.media_type === "person") return false;
      const k = x.media_type + "-" + x.id;
      if (seenWant.has(k)) return false;
      seenWant.add(k);
      return !hasStarted(x);
    }).length;
    setAuthMsg(`Sincronizado: ${wantCount} em Quero ver e sua biblioteca atualizada.`);
  }
  // Listas: só as MINHAS (user_id=eq.eu), identidade por id do servidor
  // (nome é só rótulo), tombstones para excluir/remover não ressuscitar.
  async function pushListsRaw(next, sess) {
    if (!sess?.access_token) return next;
    const r = await fetch(
      `${sbUrl}/rest/v1/lists?select=id,name,is_public&user_id=eq.${sess.user.id}`,
      { headers: sbHeaders(sess) });
    const cloud = r.ok ? await r.json() : [];
    const byId = {}, byName = {};
    if (Array.isArray(cloud)) cloud.forEach((l) => {
      byId[l.id] = l; byName[l.name.toLowerCase()] = l; });
    const out = [];
    for (const l of next) {
      if (isTombstoned(myStateRef.current, "list:" + (l.id || l.name)) ||
          isTombstoned(myStateRef.current, "list:" + l.name)) continue;
      let row = (l.id && byId[l.id]) || byName[l.name.toLowerCase()];
      const isPublic = l.is_public !== false;
      if (!row) {
        const cr = await fetch(`${sbUrl}/rest/v1/lists`, { method: "POST",
          headers: { ...sbHeaders(sess), Prefer: "return=representation" },
          body: JSON.stringify({ user_id: sess.user.id, name: l.name,
            is_public: isPublic }) });
        const created = cr.ok ? await cr.json().catch(() => null) : null;
        row = Array.isArray(created) && created[0] ? created[0] : null;
      } else if (row.is_public !== isPublic || row.name !== l.name) {
        const pr = await fetch(`${sbUrl}/rest/v1/lists?id=eq.${row.id}&user_id=eq.${sess.user.id}`,
          { method: "PATCH", headers: sbHeaders(sess),
            body: JSON.stringify({ name: l.name, is_public: isPublic }) })
          .catch(() => null);
        if (!pr?.ok) {
          showToast("Lista não sincronizou",
            "Não consegui confirmar a privacidade/nome da lista no servidor. Confira a conexão e tente de novo.");
          row = { ...row }; // mantém o estado real do servidor abaixo
        } else row = { ...row, name: l.name, is_public: isPublic };
      }
      const withId = { ...l, id: row?.id || l.id || null,
        is_public: row ? row.is_public !== false : isPublic };
      out.push(withId);
      if (!row?.id) continue;
      for (const it of (l.items || [])) {
        const itemKey = "listitem:" + l.name + "|" + it.media_type + "-" + it.id;
        if (isTombstoned(myStateRef.current, itemKey)) continue;
        await fetch(`${sbUrl}/rest/v1/list_items`, { method: "POST",
          headers: { ...sbHeaders(sess), Prefer: "resolution=ignore-duplicates" },
          body: JSON.stringify({ list_id: row.id, tmdb_id: it.id,
            media_type: it.media_type }) }).catch(() => {});
      }
    }
    return out;
  }
  function pushLists(next) {
    const sess = sessionRef.current;
    if (!sess?.access_token) return Promise.resolve(next);
    return enqueueSync(async () => {
      const out = await pushListsRaw(next, sess);
      setLists(out);
      await AsyncStorage.setItem("binge_lists", JSON.stringify(out)).catch(() => {});
      return out;
    });
  }
  async function deleteListServer(list) {
    const name = typeof list === "string" ? list : list.name;
    const id = typeof list === "string" ? null : list.id;
    let st = withTombstone(myStateRef.current, "list:" + name);
    if (id) st = withTombstone(st, "list:" + id);
    commitState(st, []);
    const sess = sessionRef.current;
    if (!sess?.access_token) return;
    await enqueueSync(async () => {
      const s2 = sess;
      const q = id ? `id=eq.${id}` : `name=eq.${encodeURIComponent(name)}`;
      const r = await fetch(
        `${sbUrl}/rest/v1/lists?select=id&${q}&user_id=eq.${s2.user.id}`,
        { headers: sbHeaders(s2) });
      const rows = r.ok ? await r.json().catch(() => []) : [];
      for (const row of (Array.isArray(rows) ? rows : [])) {
        await fetch(`${sbUrl}/rest/v1/list_items?list_id=eq.${row.id}`,
          { method: "DELETE", headers: sbHeaders(s2) }).catch(() => {});
        const rd = await fetch(
          `${sbUrl}/rest/v1/lists?id=eq.${row.id}&user_id=eq.${s2.user.id}`,
          { method: "DELETE",
            headers: { ...sbHeaders(s2), Prefer: "return=representation" } });
        if (!rd.ok) markDirty(true);
      }
    });
  }
  async function removeListItemServer(list, item) {
    const name = typeof list === "string" ? list : list.name;
    const id = typeof list === "string" ? null : list.id;
    commitState(withTombstone(myStateRef.current,
      "listitem:" + name + "|" + item.media_type + "-" + item.id), []);
    const sess = sessionRef.current;
    if (!sess?.access_token) return;
    await enqueueSync(async () => {
      const s2 = sess;
      const q = id ? `id=eq.${id}` : `name=eq.${encodeURIComponent(name)}`;
      const r = await fetch(
        `${sbUrl}/rest/v1/lists?select=id&${q}&user_id=eq.${s2.user.id}`,
        { headers: sbHeaders(s2) });
      const rows = r.ok ? await r.json().catch(() => []) : [];
      for (const row of (Array.isArray(rows) ? rows : [])) {
        await fetch(`${sbUrl}/rest/v1/list_items?list_id=eq.${row.id}&tmdb_id=eq.${item.id}&media_type=eq.${item.media_type}`,
          { method: "DELETE", headers: sbHeaders(s2) }).catch(() => {});
      }
    });
  }
  async function pullListsRaw(sess) {
    const r = await fetch(
      `${sbUrl}/rest/v1/lists?select=id,name,is_public,list_items(tmdb_id,media_type)&user_id=eq.${sess.user.id}`,
      { headers: sbHeaders(sess) });
    if (!r.ok) throw new Error("lists " + r.status);
    const rows = await r.json();
    let localLists = []; try { const v = JSON.parse(await AsyncStorage.getItem("binge_lists") || "[]"); if (Array.isArray(v)) localLists = v; } catch (e) {}
    if (!Array.isArray(rows) || !rows.length) {
      const alive = localLists.filter((l) =>
        !isTombstoned(myStateRef.current, "list:" + (l.id || l.name)));
      if (alive.length) {
        const pushed = await pushListsRaw(alive, sess);
        setLists(pushed);
        await AsyncStorage.setItem("binge_lists", JSON.stringify(pushed));
      }
      return;
    }
    const cloud = [];
    for (const l of rows) {
      if (isTombstoned(myStateRef.current, "list:" + l.id) ||
          isTombstoned(myStateRef.current, "list:" + l.name)) {
        // Excluída neste aparelho: apaga no servidor, não volta.
        await fetch(`${sbUrl}/rest/v1/lists?id=eq.${l.id}&user_id=eq.${sess.user.id}`,
          { method: "DELETE", headers: sbHeaders(sess) }).catch(() => {});
        continue;
      }
      const local = localLists.find((x) => x.id === l.id ||
        x.name.toLowerCase() === l.name.toLowerCase());
      const items = [];
      for (const it of (l.list_items || [])) {
        const itemKey = "listitem:" + l.name + "|" + it.media_type + "-" + it.tmdb_id;
        if (isTombstoned(myStateRef.current, itemKey)) continue;
        const localItem = (local?.items || []).find((x) =>
          x.id === it.tmdb_id && x.media_type === it.media_type);
        if (localItem) { items.push(localItem); continue; }
        let title = "Título " + it.tmdb_id, poster = null;
        try {
          const d = await tmdb(`/${it.media_type}/${it.tmdb_id}`);
          title = d.title || d.name || title; poster = d.poster_path;
        } catch (err) {}
        items.push({ id: it.tmdb_id, media_type: it.media_type, title,
          poster_path: poster });
      }
      // Itens só locais (ainda não subiram) entram sem duplicar.
      for (const it of (local?.items || [])) {
        if (!items.some((x) => x.id === it.id && x.media_type === it.media_type) &&
            !isTombstoned(myStateRef.current,
              "listitem:" + l.name + "|" + it.media_type + "-" + it.id))
          items.push(it);
      }
      cloud.push({ id: l.id, name: l.name, is_public: l.is_public !== false,
        items });
    }
    const cloudIds = new Set(cloud.map((l) => l.id));
    const cloudNames = new Set(cloud.map((l) => l.name.toLowerCase()));
    const localOnly = localLists.filter((l) =>
      !(l.id && cloudIds.has(l.id)) && !cloudNames.has(l.name.toLowerCase()) &&
      !isTombstoned(myStateRef.current, "list:" + (l.id || l.name)));
    let merged = [...cloud, ...localOnly];
    if (localOnly.length) merged = await pushListsRaw(merged, sess);
    setLists(merged);
    await AsyncStorage.setItem("binge_lists", JSON.stringify(merged));
  }
  // Perfil: upsert de verdade (conta nova sem linha em profiles ganhava
  // PATCH no vazio e ficava sem perfil/@). Username derivado do email,
  // editável depois em Editar perfil — nunca um @ falso de outra pessoa.
  function derivedUsername(sess) {
    const base = String(sess.user?.email || "cinefilo").split("@")[0]
      .normalize("NFD").replace(/[\u0300-\u036f]/g, "")
      .toLowerCase().replace(/[^a-z0-9_]/g, "_").replace(/^_+|_+$/g, "")
      .slice(0, 20) || "cinefilo";
    return base + "_" + String(sess.user.id).slice(0, 4);
  }
  async function ensureProfileRaw(sess) {
    try {
      const r = await fetch(
        `${sbUrl}/rest/v1/profiles?select=id,username&id=eq.${sess.user.id}`,
        { headers: sbHeaders(sess) });
      const rows = r.ok ? await r.json().catch(() => null) : null;
      const row = Array.isArray(rows) ? rows[0] : null;
      if (row?.username) return row.username;
      for (let attempt = 0; attempt < 3; attempt++) {
        const ig = String(profileRef.current?.instagram || "")
          .replace(/^@+/, "").toLowerCase().replace(/[^a-z0-9_]/g, "");
        const username = attempt === 0 && ig.length >= 3 ? ig
          : attempt === 0 ? derivedUsername(sess)
          : derivedUsername(sess) + Math.floor(Math.random() * 900 + 100);
        const body = { id: sess.user.id, username,
          display_name: profileRef.current?.name || null };
        const w = row
          ? await fetch(`${sbUrl}/rest/v1/profiles?id=eq.${sess.user.id}`,
              { method: "PATCH", headers: sbHeaders(sess),
                body: JSON.stringify({ username }) })
          : await fetch(`${sbUrl}/rest/v1/profiles`,
              { method: "POST",
                headers: { ...sbHeaders(sess), Prefer: "return=representation" },
                body: JSON.stringify(body) });
        if (w.ok) return username;
        if (w.status !== 409) break;
      }
    } catch (e) {}
    return null;
  }
  async function pushProfileRaw(p, sess) {
    if (!sess?.access_token || !p) return false;
    const base = { id: sess.user.id, display_name: p.name || null,
      bio: p.bio || null, instagram_handle: p.instagram || null,
      x_handle: p.x || null, bg_url: p.bg || null,
      avatar_emoji: p.avatar || null,
      ...((p.username && (usernameDirtyRef.current || p.__forceUsername))
        ? { username: p.username } : {}) };
    const withPhoto = { ...base,
      ...(p.photo && /^https?:/.test(p.photo) ? { avatar_url: p.photo } : {}),
      ...(p.photo === "" ? { avatar_url: null } : {}) };
    for (const body of [withPhoto, base]) {
      try {
        const r = await fetch(`${sbUrl}/rest/v1/profiles`, { method: "POST",
          headers: { ...sbHeaders(sess),
            Prefer: "resolution=merge-duplicates,return=representation" },
          body: JSON.stringify(body) });
        if (r.ok) { usernameDirtyRef.current = false; return true; }
        if (r.status === 409 && p.username) {
          showToast("@ já em uso",
            "Esse @ do Binge Theory já pertence a outra conta. Escolha outro em Editar perfil.");
          return false;
        }
      } catch (err) {}
    }
    return false;
  }
  function pushProfile(p) {
    const sess = sessionRef.current;
    if (!sess?.access_token) return Promise.resolve(false);
    profileSavingCount.current += 1; setProfileSaving(true);
    const run = enqueueSync(() => pushProfileRaw(p, sess));
    const unlock = () => {
      profileSavingCount.current = Math.max(0, profileSavingCount.current - 1);
      if (!profileSavingCount.current) setProfileSaving(false);
    };
    run.then(unlock, unlock);
    return run;
  }
  // Salvar perfil agora (sem esperar o debounce): usado pelo botão
  // "Salvar e fechar", que mostra o estado carregando de verdade.
  async function saveProfileNow() {
    if (profilePushTimer.current) {
      clearTimeout(profilePushTimer.current);
      profilePushTimer.current = null;
    }
    await pushProfile(profileRef.current);
  }
  async function pullProfileRaw(sess) {
    let row = null;
    for (const cols of ["display_name,bio,instagram_handle,x_handle,bg_url,avatar_emoji,username,avatar_url",
                        "display_name,bio,instagram_handle,x_handle,bg_url,avatar_emoji,username"]) {
      const r = await fetch(
        `${sbUrl}/rest/v1/profiles?select=${cols}&id=eq.${sess.user.id}`,
        { headers: sbHeaders(sess) });
      const rows = r.ok ? await r.json().catch(() => null) : null;
      if (Array.isArray(rows)) { row = rows[0] || null; break; }
    }
    const local = profileRef.current || profile;
    if (row) {
      // Reparo: @ inventado do prefixo do email (sem ele editar)
      // volta para o @ do Instagram salvo, se estiver livre.
      const emailBase = String(sess.user?.email || "").split("@")[0]
        .toLowerCase().replace(/[^a-z0-9_]/g, "");
      const igHandle = String(row.instagram_handle || local.instagram || "")
        .replace(/^@+/, "").toLowerCase().replace(/[^a-z0-9_]/g, "");
      if (igHandle.length >= 3 && row.username &&
          row.username !== igHandle &&
          (row.username === emailBase ||
           row.username.startsWith(emailBase.slice(0, 20) + "_"))) {
        try {
          const pr = await fetch(
            `${sbUrl}/rest/v1/profiles?id=eq.${sess.user.id}`,
            { method: "PATCH", headers: sbHeaders(sess),
              body: JSON.stringify({ username: igHandle }) });
          if (pr.ok) row = { ...row, username: igHandle };
        } catch (e) {}
      }
      const next = { ...local,
        name: row.display_name || local.name || "",
        username: row.username || local.username || "",
        bio: row.bio || local.bio || "",
        instagram: row.instagram_handle || local.instagram || "",
        x: row.x_handle || local.x || "",
        bg: row.bg_url || local.bg || null,
        avatar: row.avatar_emoji || local.avatar || "🎬",
        photo: row.avatar_url || local.photo || "" };
      profileRef.current = next;
      setProfile(next);
      await AsyncStorage.setItem("binge_profile", JSON.stringify(next));
      if (local.name || local.bio || local.instagram)
        await pushProfileRaw(next, sess);
    } else if (local.name || local.bio || local.instagram) {
      await pushProfileRaw(local, sess);
    }
  }
  // Dono dos dados locais: conta diferente da que gravou neste aparelho
  // começa limpa (sessão inválida não contamina a próxima conta);
  // dados de visitante (sem dono) são adotados no primeiro login.
  async function ensureDataOwner(sess) {
    const owner = await AsyncStorage.getItem("binge_data_owner").catch(() => null);
    if (owner && owner !== sess.user.id) {
      const keepSession = sess;
      await clearUserData();
      sessionRef.current = keepSession;
      setSession(keepSession);
      await AsyncStorage.setItem("binge_session", JSON.stringify(keepSession));
    }
    await AsyncStorage.setItem("binge_data_owner", sess.user.id).catch(() => {});
  }
  function syncAll(sess) {
    if (!sess?.access_token) return Promise.resolve(false);
    sessionRef.current = sess;
    syncBusyCount.current += 1; setSyncBusy(true);
    const run = enqueueSync(async () => {
      // Status real: cada texto é o passo que está rodando agora.
      try {
        setSyncStatus("Sincronizando: conferindo sua conta…");
        await ensureDataOwner(sess);
        sessionRef.current = sess;
        loadModeration(sess);
        setSyncStatus("Sincronizando: seu perfil…");
        await ensureProfileRaw(sess);
        setSyncStatus("Sincronizando: suas marcações e notas…");
        await pullStateRaw(sess);
        setSyncStatus("Sincronizando: sua lista Quero ver…");
        await syncSavedRaw(sess);
        setSyncStatus("Sincronizando: suas listas…");
        await pullListsRaw(sess);
        setSyncStatus("Sincronizando: foto e dados do perfil…");
        await pullProfileRaw(sess);
        if (stateDirtyRef.current) {
          setSyncStatus("Sincronizando: enviando o que mudou neste aparelho…");
          await pushStateRaw(myStateRef.current, sess);
        }
        initialPullDoneRef.current = true;
        setSyncStatus("Sincronização concluída ✓");
        loadCalendar(true);
        loadTitleMeta();
        setTimeout(() => setSyncStatus(""), 3000);
        return true;
      } catch (e) {
        setSyncStatus("");
        setAuthMsg("Login feito, mas a sincronização falhou: " + e.message);
        return false;
      }
    });
    // Botão de sincronizar destrava sempre, inclusive em erro.
    const unlock = () => {
      syncBusyCount.current = Math.max(0, syncBusyCount.current - 1);
      if (!syncBusyCount.current) setSyncBusy(false);
    };
    run.then(unlock, unlock);
    return run;
  }
  async function updateMy(item, patch) {
    const id = item.media_type + "-" + item.id;
    const base = myStateRef.current;
    const runtime = item.runtime || item.episode_run_time?.[0] || base[id]?.runtime;
    const meta = { id: item.id, media_type: item.media_type,
      title: item.title || item.name || base[id]?.meta?.title,
      poster_path: item.poster_path || base[id]?.meta?.poster_path || null,
      vote_average: item.vote_average || base[id]?.meta?.vote_average || 0 };
    const entry = { ...(base[id] || {}), ...patch, meta,
      ...(runtime ? { runtime } : {}) };
    if (item.media_type === "tv" && patch.watched === true) {
      const info = releasedInfoRef.current[item.id];
      if (info && typeof info.releasedCount === "number" && info.releasedKnown)
        entry.wholeCount = info.releasedCount;
    }
    if (patch.watched === false) delete entry.wholeCount;
    const next = commitState({ ...base, [id]: entry }, [id]);
    // Assistido/Começou/Pausar numa série nova: garante metadados de
    // lançados pra Hoje/Assistindo enxergar sem esperar o calendário.
    if (item.media_type === "tv" &&
        (patch.watched !== undefined || patch.tracked || patch.paused !== undefined))
      ensureSeriesReleasedInfo(item.id, item.seasons ? item : null);
    const sess = sessionRef.current;
    if (sess?.access_token && sbKey &&
        (patch.watched !== undefined || patch.rating !== undefined ||
         patch.liked !== undefined || patch.favorite !== undefined)) {
      try {
        const inSaved = savedRef.current.some((x) =>
          typeof x !== "string" && x.media_type + "-" + x.id === id);
        const status = next[id].watched ? "watched"
          : next[id].favorite ? "favorite"
          : inSaved ? "want" : null;
        if (status) {
          // "want" só se estiver mesmo no Quero ver — sem fantasma.
          await fetch(`${sbUrl}/rest/v1/user_titles`, { method: "POST",
            headers: { apikey: sbKey, Authorization: `Bearer ${sess.access_token}`,
              "Content-Type": "application/json", Prefer: "resolution=merge-duplicates" },
            body: JSON.stringify({ user_id: sess.user.id, tmdb_id: item.id,
              media_type: item.media_type, status,
              rating: next[id].rating
                ? Math.max(1, Math.min(5, Math.round(next[id].rating))) : null }) });
        } else {
          await fetch(`${sbUrl}/rest/v1/user_titles?user_id=eq.${sess.user.id}&tmdb_id=eq.${item.id}&media_type=eq.${item.media_type}`,
            { method: "DELETE",
              headers: { apikey: sbKey, Authorization: `Bearer ${sess.access_token}` } });
        }
      } catch (e) {}
    }
    if (patch.rating) postActivity("rated", item, { rating: patch.rating });
    else if (patch.watched) postActivity("watched", item);
    // Pico-Fim: filme marcado assistido (toque explícito, não via
    // nota nem reconstrução) e série encerrada marcada inteira
    // ganham celebração depois de salvar. Série em exibição marcada
    // inteira não é "terminada" — sem tela falsa.
    if (patch.watched === true && !base[id]?.watched &&
        !patch.rating && !patch.source) {
      if (item.media_type === "movie") {
        maybeCelebrate({ kind: "movie", item,
          minutes: item.runtime || entry.runtime || 0 });
      } else if (item.media_type === "tv" &&
          (item.status === "Ended" || item.status === "Canceled")) {
        const eps = releasedInfoRef.current[item.id]?.releasedCount ||
          item.number_of_episodes || 0;
        maybeCelebrate({ kind: "series", item, episodes: eps || null,
          minutes: watchedMinutes(next, item.id, null) ||
            (eps && item.episode_run_time?.[0]
              ? eps * item.episode_run_time[0] : 0) });
      }
    }
    if (patch.favorite && !patch.watched && !patch.rating)
      postActivity("liked", item);
    else if (patch.liked && !patch.watched && !patch.rating)
      postActivity("liked", item);
  }
  const sectionsSeqRef = useRef(0);
  async function loadSections(type) {
    if (type === "users") return;
    const seq = ++sectionsSeqRef.current;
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
      if (seq !== sectionsSeqRef.current) return;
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
        const today = todayLocal();
        const first = (d.results || []).find((x) =>
          (x.backdrop_path || x.poster_path) &&
          !((x.release_date || x.first_air_date || "") > today));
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
      if (items.length) curatedCacheRef.current["items-" + list.id] = items;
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
        .filter((c) => c.ageDays > -180 && c.ageDays < 180)
        .sort((a, b) => b.score - a.score)
        .slice(0, 12)
        .map((c) => c.x);
      const found = await Promise.all(candidates.map(async (x) => {
        try {
          const [vPt, vEn] = await Promise.all([
            tmdb(`/${type}/${x.id}/videos`).catch(() => ({ results: [] })),
            tmdb(`/${type}/${x.id}/videos`, "en-US").catch(() => ({ results: [] })),
          ]);
          const trailer = pickTrailerPure(vPt.results, vEn.results);
          return trailer ? { item: x, key: trailer.key,
            label: trailer._label } : null;
        } catch (e) { return null; }
      }));
      setTrailers(found.filter(Boolean).slice(0, 8));
    } catch (e) {}
  }
  // Qual é o próximo episódio lançado ainda não assistido da série
  // (T/E + nome), para o card do Assistindo mostrar sem abrir a série.
  // Cache em memória + aparelho, invalidado pelo nº de assistidos.
  async function resolveNextEpisode(seriesId, detailData, releasedCount) {
    const done = validEpisodeEntries(myStateRef.current)
      .filter(([k]) => epParse(k)?.id === Number(seriesId)).length;
    const wholeSt = myStateRef.current["tv-" + seriesId] || {};
    const skipOrdinal = wholeSt.watched && done === 0 &&
      typeof wholeSt.wholeCount === "number" ? wholeSt.wholeCount : 0;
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
          if (!episodeAirReleased(ep.air_date,
              d.networks || releasedInfoRef.current[seriesId]?.networks,
              today)) continue;
          const eid = `ep-${seriesId}-${ep.season_number}-${ep.episode_number}`;
          if (!myStateRef.current[eid]?.watched) {
            if (skipOrdinal > 0) {
              const counts0 = seasonCountsFor(seriesId) || {};
              let ord = ep.episode_number;
              Object.keys(counts0).forEach((n) => {
                if (Number(n) < ep.season_number) ord += counts0[n];
              });
              if (ord <= skipOrdinal) continue;
            }
            const value = { season: ep.season_number, episode: ep.episode_number,
              name: ep.name || "", done, air_date: ep.air_date };
            updateNextEpisode(seriesId, value);
            return value;
          }
        }
      }
    } catch (e) {}
    return cached || null;
  }
  // Metadados de lançados a partir do detalhe TMDB da série. Fonte
  // única: loadCalendar (lote) e ensureSeriesReleasedInfo (série nova
  // marcada fora da Hoje) calculam do mesmo jeito.
  function releasedInfoFromDetail(d) {
    const last = d.last_episode_to_air;
    const next = d.next_episode_to_air;
    const seasons = (d.seasons || []).filter((sn) => sn.season_number > 0)
      .map((sn) => ({ n: sn.season_number, count: sn.episode_count || 0,
        air: sn.air_date || "" }));
    const fullSeasonsBefore = (seasonNumber) => seasons
      .filter((sn) => sn.n < seasonNumber)
      .reduce((acc, sn) => acc + sn.count, 0);
    const today = todayLocal();
    let releasedCount = 0, releasedKnown = true;
    if (last && last.season_number > 0) {
      releasedCount = fullSeasonsBefore(last.season_number) +
        (last.episode_number || 0);
    } else if (next && next.season_number > 0) {
      releasedCount = fullSeasonsBefore(next.season_number) +
        Math.max(0, (next.episode_number || 1) - 1);
    } else if (d.status === "Ended" || d.status === "Canceled") {
      releasedCount = d.number_of_episodes || 0;
    } else if (d.first_air_date && d.first_air_date > today) {
      releasedCount = 0; // ainda não estreou: teto 0
    } else if (seasons.length &&
        seasons.every((sn) => sn.air && sn.air <= today)) {
      // Em exibição, sem last/next, todas as temporadas já
      // estrearam: tudo lançado (hiato entre temporadas).
      releasedCount = seasons.reduce((acc, sn) => acc + sn.count, 0);
    } else {
      releasedKnown = false; // não sei: contagem usa teto provisório
      releasedCount = 0;
    }
    // next com air_date de hoje já lançou (o TMDB só vira a chave
    // depois): normalize promove e o Em breve não o recebe de volta.
    return normalizeReleasedInfo({ released: releasedCount > 0,
      releasedCount, releasedKnown, freshAt: Date.now(),
      total: d.number_of_episodes || 0, last, next,
      networks: (d.networks || []).map((n) => n.name).filter(Boolean),
      status: d.status || "", seasons }, today);
  }
  function storeReleasedInfo(id, info) {
    if (!info) return null;
    releasedInfoRef.current = { ...releasedInfoRef.current, [id]: info };
    setReleasedInfo(releasedInfoRef.current);
    AsyncStorage.setItem("binge_released_info",
      JSON.stringify(releasedInfoRef.current)).catch(() => {});
    return info;
  }
  // Série nova marcada fora da Hoje (página da série, episódio,
  // temporada): sem metadados de lançados ela nunca entra no
  // Assistindo (hasPendingReleasedEpisode exige releasedInfo) e o
  // loadCalendar da Hoje é barrado pelo throttle de 5 min. Busca só
  // esta série na hora e resolve o próximo episódio, sem recarregar
  // a biblioteca inteira. Fire-and-forget: a marcação já foi gravada.
  async function ensureSeriesReleasedInfo(id, detailData) {
    try {
      let info = releasedInfoRef.current[id];
      if (!info || !info.freshAt ||
          Date.now() - info.freshAt > 5 * 60 * 1000) {
        const d = detailData && detailData.seasons
          ? detailData : await tmdb(`/tv/${id}`);
        info = storeReleasedInfo(id, releasedInfoFromDetail(d));
        await resolveNextEpisode(id, d, info.releasedCount).catch(() => {});
      } else {
        const norm = normalizeReleasedInfo(info, todayLocal());
        if (norm !== info) info = storeReleasedInfo(id, norm);
        await resolveNextEpisode(id, detailData || null,
          info.releasedCount).catch(() => {});
      }
      return info;
    } catch (e) { return null; }
  }
  async function loadCalendar(force) {
    // Metadados de TODAS as séries com chaves ep- (não só biblioteca):
    // série só com episódios marcados também valida/poda. Lotes de 24
    // em paralelo com timeout do tmdb(); cache persistido. A poda só
    // roda depois do pull inicial (senão a nuvem pré-poda voltaria) e
    // só nas séries recém-buscadas neste lote.
    if (calendarLoadingRef.current) {
      // Pedido durante um carregamento (importar/reconstruir/marcar):
      // enfileira uma rodada forçada ao terminar, senão a série nova
      // ficava fora da Hoje até o próximo gatilho.
      if (force) calendarQueuedRef.current = true;
      return;
    }
    if (sessionRef.current?.access_token && !initialPullDoneRef.current)
      return; // syncAll chama de novo ao terminar o pull
    if (!force && Date.now() - calendarAtRef.current < 5 * 60 * 1000 &&
        Object.keys(releasedInfoRef.current).length) {
      // Throttle não pode esconder série começada sem metadados de
      // lançados (ex.: Frisco King marcada na página da série):
      // sem releasedInfo ela não entra no Assistindo.
      const missingStarted = libraryTitles().some((x) => {
        if (x.media_type !== "tv" || releasedInfoRef.current[x.id])
          return false;
        const st = myStateRef.current["tv-" + x.id] || {};
        return st.tracked || st.watched ||
          epIndexRef.current.rawStarted.has(String(x.id));
      });
      // App aberto virando a meia-noite: episódio que era "amanhã"
      // venceu e o Em breve/Assistindo precisam da rodada nova,
      // mesmo dentro dos 5 min do throttle.
      const dueUnpromoted = Object.values(releasedInfoRef.current)
        .some((info) => info?.next?.air_date &&
          episodeAirReleased(info.next.air_date, info.networks,
            todayLocal()));
      if (!missingStarted && !dueUnpromoted) return;
    }
    const epIds = new Set();
    for (const k of Object.keys(myStateRef.current)) {
      const e = epParse(k);
      if (e && e.season > 0) epIds.add(e.id);
    }
    const libTvs = libraryTitles().filter((x) => x.media_type === "tv");
    const byId = new Map(libTvs.map((x) => [x.id, x]));
    epIds.forEach((id) => {
      if (!byId.has(id)) byId.set(id, { id, media_type: "tv",
        title: myStateRef.current["tv-" + id]?.meta?.title || "",
        poster_path: myStateRef.current["tv-" + id]?.meta?.poster_path || null });
    });
    const tvsAll = [...byId.values()];
    calendarLoadingRef.current = true;
    calendarAtRef.current = Date.now();
    const attempted = new Set();
    const succeeded = new Set();
    let failures = 0;
    try {
      const tvs = [...tvsAll].sort((a, b) =>
        (epIds.has(b.id) ? 1 : 0) - (epIds.has(a.id) ? 1 : 0));
      const out = [];
      let totalPruned = 0;
      for (let i = 0; i < tvs.length; i += 24) {
        const batchStartedAt = Date.now();
        const infoBatch = {};
        await Promise.all(tvs.slice(i, i + 24).map(async (x) => {
          attempted.add(x.id);
          try { const d = await tmdb(`/tv/${x.id}`);
            succeeded.add(x.id);
            const info = releasedInfoFromDetail(d);
            const next = info.next;
            const seasons = info.seasons;
            infoBatch[x.id] = info;
            if (next && next.air_date && next.air_date >= todayLocal() &&
                !myStateRef.current[`ep-${x.id}-${next.season_number}-${next.episode_number}`]?.watched &&
                byId.has(x.id) && libTvs.some((t) => t.id === x.id)) {
              const seasonInfo = seasons.find((sn) => sn.n === next.season_number);
              const isFinale = next.episode_type === "finale" ||
                (seasonInfo && seasonInfo.count > 0 &&
                 next.episode_number >= seasonInfo.count);
              out.push({ id: x.id, media_type: "tv", title: d.name,
                poster_path: d.poster_path,
                season_number: next.season_number,
                episode_number: next.episode_number,
                air_date: next.air_date, ep: next, ep_name: next.name || "",
                finale: !!isFinale });
            }
          } catch(e) { failures += 1; }
        }));
        if (Object.keys(infoBatch).length) {
          releasedInfoRef.current = { ...releasedInfoRef.current, ...infoBatch };
          setReleasedInfo(releasedInfoRef.current);
          AsyncStorage.setItem("binge_released_info",
            JSON.stringify(releasedInfoRef.current)).catch(() => {});
          totalPruned += await prunePhantomEpisodes(infoBatch, batchStartedAt, true);
        }
      }
      const candidates = libTvs.filter((x) => hasPendingReleasedEpisode(x))
        .slice(0, 40);
      for (let i = 0; i < candidates.length; i += 8) {
        await Promise.all(candidates.slice(i, i + 8).map((x) =>
          resolveNextEpisode(x.id, null,
            releasedInfoRef.current[x.id]?.releasedCount).catch(() => {})));
      }
      const today = todayLocal();
      const movies = libraryTitles().filter((x) => x.media_type === "movie" &&
        !(myStateRef.current["movie-" + x.id] || {}).watched);
      for (let i = 0; i < movies.length; i += 24) {
        await Promise.all(movies.slice(i, i + 24).map(async (x) => {
          try { const d = await tmdb(`/movie/${x.id}`);
            if (d.release_date && d.release_date >= today) {
              out.push({ id: x.id, media_type: "movie",
                title: d.title || x.title,
                poster_path: d.poster_path || x.poster_path,
                air_date: d.release_date, ep_name: "Estreia do filme",
                finale: false });
            }
          } catch(e) {}
        }));
      }
      const sortedCal = out.sort((a, b) =>
        String(a.air_date).localeCompare(String(b.air_date)));
      setCalendar((prev) => failures > 0 && !sortedCal.length && prev.length
        ? prev : sortedCal);
      // Validação completa: todas as séries com episódios foram
      // tentadas. Persiste o número validado para a próxima abertura
      // já mostrar o real, sem esperar lote nenhum.
      if (totalPruned > 0) {
        const ok = await pushState(myStateRef.current);
        if (ok) await reconcileAchievementsAfterCleanup();
      }
      const epOk = [...epIds].filter((id) => succeeded.has(id)).length;
      if (!epIds.size || epOk >= epIds.size) {
        validationReadyRef.current = true;
        setValidationReady(true);
        persistValidSnapshot();
      }
    } finally {
      calendarLoadingRef.current = false;
      if (calendarQueuedRef.current) {
        calendarQueuedRef.current = false;
        loadCalendar(true);
      }
    }
  }
  function persistValidSnapshot() {
    try {
      const st = achievementStatsRef.current();
      const snap = { v: 2, episodes: st.episodes, movies: st.movies,
        hours: st.hours, level: st.level, at: Date.now() };
      validSnapshotRef.current = snap;
      setValidSnapshot(snap);
      AsyncStorage.setItem("binge_valid_stats", JSON.stringify(snap))
        .catch(() => {});
    } catch (e) {}
  }
  async function resolveAwardItem(title, awardName) {
    const clean0 = title.replace(/🏆/g,"").trim();
    const clean = AWARD_ALIASES[clean0] || clean0;
    // Chave premiação+título com validade de 30 dias: sem colisão entre
    // premiações nem pôster errado preso para sempre no cache.
    const cacheKey = (awardName || "") + "|" + clean;
    const cached = awardMedia[cacheKey];
    if (cached && cached._at && Date.now() - cached._at < 30 * 864e5)
      return cached;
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
        const yr = Number(String(x.release_date || x.first_air_date || "").slice(0, 4)) || 0;
        if (yr >= 2023) sc += 120; else if (yr && yr < 1990) sc -= 80;
        return { x, sc };
      }).sort((a, b) => b.sc - a.sc);
      const best = scored[0];
      // Sem correspondência decente, melhor "sem página" que pôster
      // errado. Prefixo validado: título longo que começa com o nome
      // curto da obra (ex.: "Love Story: John F. Kennedy Jr. ...")
      // casa com a série "Love Story".
      if (best && best.sc >= 400) return best.x;
      const prefix = scored.find(({ x }) =>
        [x.title, x.name, x.original_title, x.original_name]
          .map(norm).some((t) => t && nw.startsWith(t) && t.length >= 8));
      return prefix ? prefix.x : null;
    };
    const saveHit = (hit) => {
      const stamped = { ...hit, _at: Date.now() };
      setAwardMedia((m) => {
        const next = { ...m, [cacheKey]: stamped };
        AsyncStorage.setItem("binge_award_media", JSON.stringify(next)).catch(() => {});
        return next;
      });
      return stamped;
    };
    try {
      if (clean.includes(" — ")) {
        const [person, work] = clean.split(" — ").map((t) => t.trim());
        const workClean = AWARD_ALIASES[work] || work;
        const [rp, rm, rt] = await Promise.all([
          tmdb(`/search/person?query=${encodeURIComponent(person)}`).catch(() => ({ results: [] })),
          tmdb(`/search/movie?query=${encodeURIComponent(workClean)}`).catch(() => ({ results: [] })),
          tmdb(`/search/tv?query=${encodeURIComponent(workClean)}`).catch(() => ({ results: [] })),
        ]);
        const hitP = pickBest(rp.results, person);
        // Obra pode ser série (categoria de TV): compara filme E série
        // e fica com o casamento mais forte — nada de filme errado.
        const hitMv = pickBest(rm.results, workClean);
        const hitTv = pickBest(rt.results, workClean);
        const hitM = hitTv && (!hitMv ||
            (hitTv.popularity || 0) >= (hitMv.popularity || 0))
          ? { ...hitTv, media_type: "tv" }
          : hitMv ? { ...hitMv, media_type: "movie" } : null;
        const hit = hitP
          ? { ...hitP, media_type: "person", img: hitP.profile_path || hitM?.poster_path }
          : hitM ? { ...hitM, img: hitM.poster_path } : null;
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
        const hit = pickBest(candidates, clean);
        if (hit) return saveHit({ ...hit, img: hit.poster_path });
      }
    } catch (e) {}
    return null;
  }
  // Marca o próximo episódio lançado ainda não assistido. Efeito curto
  // (~450ms, só transform/opacity no driver nativo), estado aplicado na
  // hora e sync em segundo plano — nada de tela travada esperando.
  async function markNextEpisode(series) {
    if (markingRef.current) return;
    markingRef.current = series.id;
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
    const finishFx = () => setTimeout(() => {
      markingRef.current = null; setMarking(null);
    }, prefs.animations ? 460 : 0);
    setTimeout(() => {
      markingRef.current = null;
      setMarking((m) => (m && m.id === series.id ? null : m));
    }, 3000);
    const applyMark = (ep, runtime) => {
      // Nunca marca futuro: sem air_date ou air_date futura, para aqui
      // (o 2º toque rápido não grava o próximo por aritmética cega).
      if (ep.air_date && !episodeAirReleased(ep.air_date,
          releasedInfoRef.current[series.id]?.networks, todayLocal())) {
        markingRef.current = null; setMarking(null);
        showToast("Ainda não lançou",
          `Este episódio estreia em ${ep.air_date.split("-").reverse().join("/")}.`);
        return false;
      }
      const eid = `ep-${series.id}-${ep.season_number}-${ep.episode_number}`;
      const base = myStateRef.current;
      if (base[eid]?.watched) { finishFx(); return false; }
      const sk = "tv-" + series.id;
      const next = commitState({ ...base,
        [eid]: { ...(base[eid] || {}), watched: true, runtime: runtime || 45 },
        [sk]: { ...(base[sk] || {}), tracked: true,
          meta: base[sk]?.meta || { id: series.id, media_type: "tv",
            title: series.title, poster_path: series.poster_path,
            vote_average: series.vote_average || 0 } } }, [eid, sk]);
      // O episódio acabou de ser confirmado lançado: atualiza o teto
      // local para a contagem não "voltar" até o próximo calendário.
      const info0 = releasedInfoRef.current[series.id];
      if (info0) {
        const counts = seasonCountsFor(series.id) || {};
        let ordinal = ep.episode_number;
        Object.keys(counts).forEach((n) => {
          if (Number(n) < ep.season_number) ordinal += counts[n];
        });
        const prevLast = info0.last;
        let prevOrdinal = 0;
        if (prevLast?.season_number > 0) {
          prevOrdinal = prevLast.episode_number || 0;
          Object.keys(counts).forEach((n) => {
            if (Number(n) < prevLast.season_number) prevOrdinal += counts[n];
          });
        }
        const info1 = { ...info0,
          releasedCount: Math.max(info0.releasedCount || 0, ordinal),
          releasedKnown: true,
          last: ordinal > prevOrdinal
            ? { season_number: ep.season_number,
                episode_number: ep.episode_number }
            : info0.last };
        releasedInfoRef.current = { ...releasedInfoRef.current,
          [series.id]: info1 };
        setReleasedInfo(releasedInfoRef.current);
      }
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
      // Pico-Fim: último episódio da temporada/série marcado no
      // Hoje celebra (individual, depois de salvo).
      const counts2 = seasonCountsFor(series.id) || {};
      maybeCelebrateEpisode({
        newlyMarked: 1, season: ep.season_number,
        seasonTotal: counts2[ep.season_number] || 0,
        seasonWatchedBefore: seasonWatchedCount(base, series.id,
          ep.season_number),
        seasonWatchedAfter: seasonWatchedCount(next, series.id,
          ep.season_number),
        releasedTotal: total, watchedBefore: doneBefore,
        watchedAfter: doneBefore + 1,
        status: info0?.status || series.status,
        item: { ...series, media_type: "tv" } });
      return true;
    };
    try {
      // Caminho rápido: o card já sabe qual é o próximo episódio.
      const known = nextEpRef.current[series.id];
      const knownOrdinal = (() => {
        if (!known) return 999999;
        const counts = seasonCountsFor(series.id) || {};
        let ord = known.episode || 0;
        Object.keys(counts).forEach((n) => {
          if (Number(n) < known.season) ord += counts[n];
        });
        return ord;
      })();
      if (known && known.name && known.done === doneBefore && doneBefore < total &&
          knownOrdinal <= total &&
          (!known.air_date || episodeAirReleased(known.air_date,
            releasedInfoRef.current[series.id]?.networks, todayLocal())) &&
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
          if (!episodeAirReleased(ep.air_date, d.networks, today))
            continue;
          const eid = `ep-${series.id}-${ep.season_number}-${ep.episode_number}`;
          if (!myStateRef.current[eid]?.watched) {
            applyMark(ep, ep.runtime || d.episode_run_time?.[0] || 45);
            return;
          }
        }
      }
      markingRef.current = null; setMarking(null);
      showToast("Tudo assistido 🎬",
        `Você já assistiu todos os episódios lançados de ${series.title || d.name}.`);
    } catch (e) {
      markingRef.current = null; setMarking(null);
      showToast("Não consegui marcar", "Confira sua conexão e tente de novo.");
    }
  }
  // Página da coleção: o proxy não libera /collection, então buscamos os
  // filmes pelo nome e confirmamos pelo belongs_to_collection de cada um.
  async function openCollection(col) {
    const seq = ++detailSeqRef.current;
    setLoading(false);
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
      if (seq === detailSeqRef.current)
        setCollectionDetail({ ...col, loading: false, parts });
    } catch (e) {
      if (seq === detailSeqRef.current)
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
      .catch(() => showToast("X", "Não consegui abrir o X neste aparelho."));
  }
  // Foto de perfil da galeria; tenta subir para a conta (bucket avatars) e,
  // se o storage ainda não existir, mantém no aparelho sem quebrar nada.
  async function pickProfilePhoto() {
    try {
      if (!ImagePicker) {
        showToast("Foto de perfil",
          "O seletor de fotos não carregou nesta versão. Atualize o app pelo TestFlight e tente de novo.");
        return;
      }
      const perm = await ImagePicker.requestMediaLibraryPermissionsAsync();
      if (!perm.granted) {
        showToast("Permissão negada",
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
      showToast("Foto de perfil atualizada 📷",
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
    const epKey = episodeDetail.series.id + "-" +
      episodeDetail.ep.season_number + "-" + episodeDetail.ep.episode_number;
    const { series, ep } = episodeDetail;
    fetch(`${sbUrl}/rest/v1/comments?tmdb_id=eq.${series.id}&media_type=eq.tv&season=eq.${ep.season_number}&episode=eq.${ep.episode_number}&select=id,user_id,body,spoiler,created_at&order=created_at.desc&limit=50`,
      { headers: { apikey: sbKey, Authorization: `Bearer ${session?.access_token || sbKey}` } })
      .then((r) => r.json()).then((d) => {
        const cur = episodeDetailRef.current;
        const curKey = cur ? cur.series.id + "-" + cur.ep.season_number +
          "-" + cur.ep.episode_number : "";
        if (Array.isArray(d) && curKey === epKey) setEpComments(d);
      }).catch(() => {});
    // Personagem favorito: elenco da série (o proxy não libera os
    // créditos do episódio; o elenco principal é a lista do voto).
    setEpCast([]);
    tmdb(`/tv/${series.id}/credits`).then((d) => {
      const cur = episodeDetailRef.current;
      const curKey = cur ? cur.series.id + "-" +
        cur.ep.season_number + "-" + cur.ep.episode_number : "";
      if (curKey !== epKey) return;
      const cast = (d.cast || []).slice(0, 14).map((c) => ({
        id: c.id, name: c.name, character: c.character || "",
        profile_path: c.profile_path || null }));
      setEpCast(cast);
    }).catch(() => {});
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
      showToast("Notificações", "Push de verdade só no app instalável. No Expo Go os avisos ficam dentro do Perfil.");
      return false;
    }
    const { status } = await Notifications.requestPermissionsAsync();
    if (status !== "granted") {
      showToast("Notificações", "Permissão negada. Ative nas definições do iPhone para receber avisos de episódios.");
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
    showToast("Notificações ativadas", n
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
      for (let i = 0; i < missing.length; i += 16) {
        const batch = missing.slice(i, i + 16);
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
    } finally { metaLoadingRef.current = false; metaReadyRef.current = true; }
  }
  // Números reais que alimentam as Conquistas.
  listsRef.current = lists;
  function computeAchievementStats() {
    const state = myStateRef.current;
    const entries = Object.entries(state);
    const epWatched = validEpisodeEntriesPure(state,
      releasedInfoRef.current, titleMetaRef.current, todayLocal());
    const titleEntries = entries.filter(([k]) => /^(movie|tv)-\d+$/.test(k));
    const movieWatched = titleEntries.filter(([k, v]) =>
      k.startsWith("movie-") && v.watched);
    const epSeries = new Set(epWatched.map(([k]) => k.split("-")[1]));
    const epCountBySeries = {};
    epWatched.forEach(([k]) => {
      const id = k.split("-")[1];
      epCountBySeries[id] = (epCountBySeries[id] || 0) + 1;
    });
    const seriesWhole = titleEntries.filter(([k, v]) =>
      k.startsWith("tv-") && v.watched && !epSeries.has(k.slice(3)));
    let xp = epWatched.length * 10 + movieWatched.length * 25 +
      seriesWhole.length * 100;
    const wholeMinutes = seriesWhole.reduce((n, [k]) => {
      const meta = titleMetaRef.current[k];
      return n + (meta?.totalEps ? meta.totalEps * (meta.runtime || 45) : 0);
    }, 0);
    let minutes = movieWatched.reduce((n, [, v]) => n + (v.runtime || 110), 0) +
      epWatched.reduce((n, [, v]) => n + (v.runtime || 45), 0) + wholeMinutes;
    const watchedKeys = new Set([
      ...movieWatched.map(([k]) => k),
      ...[...epSeries].map((id) => "tv-" + id),
      ...seriesWhole.map(([k]) => k)]);
    const genres = new Set(), decades = new Set(), countries = new Set();
    let animation = 0, oldFilms = 0;
    watchedKeys.forEach((k) => {
      const meta = titleMetaRef.current[k];
      if (!meta) return;
      (meta.genres || []).forEach((g) => genres.add(g));
      if (meta.year) decades.add(Math.floor(meta.year / 10) * 10);
      (meta.countries || []).forEach((c) => countries.add(c));
      if ((meta.genres || []).some((g) => /anima/i.test(g))) animation += 1;
      if (k.startsWith("movie-") && meta.year && meta.year < 1970) oldFilms += 1;
    });
    const epBySeason = {};
    epWatched.forEach(([k]) => {
      const e = epParse(k);
      if (!e || e.season === 0) return;
      const key = e.id + "-" + e.season;
      epBySeason[key] = (epBySeason[key] || 0) + 1;
    });
    const today = todayLocal();
    let seasons = 0, seriesDone = 0;
    watchedKeys.forEach((k) => {
      if (!k.startsWith("tv-")) return;
      const id = k.slice(3);
      const meta = titleMetaRef.current[k];
      const info = releasedInfoRef.current[id];
      const seasonList = info?.seasons || meta?.seasons || [];
      seasonList.forEach((sn) => {
        if (sn.count > 0 && (!sn.air || sn.air <= today) &&
            ((epBySeason[id + "-" + sn.n] || 0) >= sn.count ||
             state[k]?.watched)) seasons += 1;
      });
      const status = info?.status || meta?.status || "";
      const totalEps = info?.total || meta?.totalEps || 0;
      const doneEps = epCountBySeries[id] || 0;
      if ((status === "Ended" || status === "Canceled") &&
          ((totalEps > 0 && doneEps >= totalEps) || state[k]?.watched))
        seriesDone += 1;
    });
    // Avaliação de episódio (corações 1-10) NÃO é avaliação de título:
    // só movie-/tv- contam para avaliações/Mão generosa/Framboesa.
    const ratings = titleEntries.filter(([, v]) => v.rating);
    let episodes = epWatched.length;
    let hours = Math.floor(minutes / 60);
    let level = levelFromXp(xp).level;
    // Antes da validação terminar, mostra o último número validado
    // (persistido) em vez de número parcial/inflado.
    const snap = validSnapshotRef.current;
    if (!validationReadyRef.current && snap && snap.v === 2) {
      episodes = Math.max(episodes, snap.episodes || 0);
      hours = Math.max(hours, snap.hours || 0);
      level = Math.max(level, snap.level || 0);
    }
    const startedIds = new Set([...epSeries,
      ...titleEntries.filter(([, v]) => v.watched)
        .map(([k]) => k.split("-")[1])]);
    const want = savedRef.current.filter((x) =>
      typeof x !== "string" && !startedIds.has(String(x.id)) &&
      !state[x.media_type + "-" + x.id]?.watched).length;
    const prof = profileRef.current || {};
    return {
      episodes, movies: movieWatched.length, hours, seasons, seriesDone,
      ratings: ratings.length,
      comments: Math.max(serverComments,
        titleEntries.reduce((n, [, v]) => n + ((v.comments || []).length), 0)),
      lists: listsRef.current.length, followers: followCounts.seguidores,
      following: followCounts.seguindo, genres: genres.size,
      decades: decades.size, countries: countries.size, level,
      favorites: titleEntries.filter(([, v]) => isFavorite(v)).length,
      liked: titleEntries.filter(([, v]) => v.liked).length,
      want,
      listItems: listsRef.current.reduce((n, l) => n + (l.items || []).length, 0),
      combo: genres.size + decades.size + countries.size,
      librarySize: libraryRef.current.length,
      fiveStars: ratings.filter(([, v]) => v.rating >= 5).length,
      // Framboesa pessoal: nota mínima de verdade na escala 5 é 1
      // (antes pedia <=0,5, inalcançável fora da escala 10).
      oneStars: ratings.filter(([, v]) => v.rating > 0 && v.rating <= 1).length,
      oldFilms, animation,
      profileComplete: prof.photo && prof.bio && prof.instagram ? 1 : 0,
    };
  }
  const achStatsMemo = useMemo(computeAchievementStats,
    [myState, epIndex, titleMeta, releasedInfo, lists, followCounts,
     serverComments, profile, saved, validSnapshot, validationReady]);
  function achievementStats() { return achStatsMemo; }
  achievementStatsRef.current = computeAchievementStats;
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
            series: row.series || 0, exact: false };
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
    if (followBusyRef.current.has(u.id)) return;
    followBusyRef.current.add(u.id);
    const wasFollowing = following.includes(u.id);
    const applyDelta = (followingNow) => {
      setFollowing((prev) => {
        const next = followingNow
          ? [...new Set([...prev, u.id])]
          : prev.filter((x) => x !== u.id);
        AsyncStorage.setItem("binge_following", JSON.stringify(next)).catch(() => {});
        return next;
      });
      setVisitProfile((prev) => prev && prev.id === u.id
        ? { ...prev, seguidores: Math.max(0, (prev.seguidores || 0) +
            (followingNow ? 1 : -1)) } : prev);
    };
    applyDelta(!wasFollowing);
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
      applyDelta(wasFollowing); // reverte sobre o estado atual, sem snapshot velho
      showToast("Não consegui atualizar",
        "O seguir/deixar de seguir não foi confirmado no servidor. Confira a conexão e tente de novo.");
    } finally { followBusyRef.current.delete(u.id); }
  }
  async function postActivity(kind, item, extra={}) {
    const sess = sessionRef.current || session;
    if (!sess?.access_token || !sbKey) return;
    // Sem spam/duplicado: mesma atividade em 10 min não repete.
    const dedupeKey = [kind, item.media_type, item.id,
      extra.season || "", extra.episode || "", extra.rating || ""].join("|");
    const now = Date.now();
    if (now - (activitySeenRef.current[dedupeKey] || 0) < 10 * 60 * 1000)
      return;
    activitySeenRef.current[dedupeKey] = now;
    try { await fetch(`${sbUrl}/rest/v1/activity`, { method: "POST",
      headers: { apikey: sbKey, Authorization: `Bearer ${sess.access_token}`,
        "Content-Type": "application/json" },
      body: JSON.stringify({ user_id: sess.user.id, kind,
        tmdb_id: item.id, media_type: item.media_type,
        payload: { title: item.title || item.name, poster_path: item.poster_path, ...extra } }) });
    } catch(e) {}
  }
  async function loadFeed() {
    if (!session?.access_token) {
      setFeed([]);
      setFeedMsg("Entre na sua conta e siga pessoas para ver a atividade delas aqui.");
      return;
    }
    const ids = [...followingRef.current, session?.user?.id].filter(Boolean);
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
      const seenAct = new Set();
      const deduped = data.filter((a) => {
        const k = [a.user_id, a.kind, a.media_type, a.tmdb_id,
          a.payload?.season || "", a.payload?.episode || "",
          a.payload?.rating || ""].join("|");
        if (seenAct.has(k)) return false;
        seenAct.add(k);
        return true;
      });
      const withAuthors = deduped.map((a) => ({ ...a, author: authors[a.user_id] || null }));
      setFeed(withAuthors);
      setFeedMsg(withAuthors.length
        ? `Feed atualizado · ${withAuthors.length} atividades`
        : "Feed vazio por enquanto — marque um título como assistido logado.");
    } catch(e) {
      setFeedMsg("Não consegui carregar o feed. Confira a conexão e toque em Atualizar.");
    }
  }
  async function createList() {
    if (!newList.trim()) { showToast("Nome da lista", "Escreva um nome para a lista primeiro."); return; }
    if (lists.some((l) => l.name.toLowerCase() === newList.trim().toLowerCase())) {
      showToast("Lista já existe", "Você já tem uma lista com esse nome."); return;
    }
    const next = [...lists, { name: newList.trim(), items: [], is_public: true }];
    commitState(withAlive(myStateRef.current, "list:" + newList.trim()), []);
    setLists(next); setNewList("");
    postActivity("list", { id: null, media_type: null, title: newList.trim() },
      { list_name: newList.trim() });
    await AsyncStorage.setItem("binge_lists", JSON.stringify(next));
    pushLists(next);
  }
  async function saveProfile(patch) {
    if (patch && Object.prototype.hasOwnProperty.call(patch, "username"))
      usernameDirtyRef.current = true;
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
    const have = episodesSeriesRef.current === Number(seriesId)
      ? episodes.filter((ep) => ep.season_number === seasonNumber) : [];
    if (have.length) return have;
    setSeasonLoading(seasonNumber);
    try {
      const sd = await tmdb(`/tv/${seriesId}/season/${seasonNumber}`);
      const eps = sd.episodes || [];
      seasonCacheRef.current[cacheKey] = eps;
      if (episodesSeriesRef.current === Number(seriesId)) {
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
    const released = eps.filter((ep) =>
      episodeAirReleased(ep.air_date, detail.networks, today));
    if (!released.length) {
      showToast("Nada para marcar",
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
      commitState(next, [...released.map((ep) =>
        `ep-${detail.id}-${ep.season_number}-${ep.episode_number}`), sk]);
      updateNextEpisode(detail.id, null);
      ensureSeriesReleasedInfo(detail.id, detail);
      // Pico-Fim: temporada que faltava 1 episódio e fechou agora
      // celebra; marcar a temporada inteira de uma vez é massa
      // antiga e não celebra (newlyMarked !== 1 barra no gatilho).
      if (!complete) {
        const infoS = normalizeReleasedInfo(
          releasedInfoRef.current[detail.id], todayLocal());
        maybeCelebrateEpisode({
          newlyMarked: released.filter((ep) =>
            !base[`ep-${detail.id}-${ep.season_number}-${ep.episode_number}`]
              ?.watched).length,
          season: season.season_number,
          seasonTotal: released.length,
          seasonWatchedBefore: seasonWatchedCount(base, detail.id,
            season.season_number),
          seasonWatchedAfter: seasonWatchedCount(next, detail.id,
            season.season_number),
          releasedTotal: infoS?.releasedCount || 0,
          watchedBefore: watchedEpisodeCount(detail.id),
          watchedAfter: watchedEpisodeCount(detail.id) + 1,
          status: detail.status,
          item: { id: detail.id, media_type: "tv",
            title: detail.name || detail.title,
            poster_path: detail.poster_path,
            backdrop_path: detail.backdrop_path,
            vote_average: detail.vote_average || 0 } });
      }
      if (!complete) postActivity("watched",
        { id: detail.id, media_type: "tv", title: detail.name || detail.title,
          poster_path: detail.poster_path },
        { season: season.season_number });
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
      frame.visitProfile || frame.openList || frame.collectionDetail ||
      frame.seriesPageOpen || frame.filmsPageOpen || frame.achievementsOpen || frame.settingsPage ||
      frame.filterResults;
    const commit = (newDetail) => {
      if (seq !== detailSeqRef.current) return;
      if (hasOverlay) { navStackRef.current.push(frame); clearOverlays(); }
      setEpisodes([]);
      episodesSeriesRef.current = newDetail.media_type === "tv"
        ? Number(newDetail.id) : null;
      setComment(""); setEpComment("");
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
      const jobScore = (c) => ["Director", "Creator", "Writer"].includes(c.job)
        ? 3 : c.job ? 1 : 2;
      const sorted = [...seen.values()].sort((a, b) =>
        jobScore(b) - jobScore(a) ||
        (b.popularity || 0) - (a.popularity || 0) ||
        String(b.release_date || b.first_air_date || "").localeCompare(
          String(a.release_date || a.first_air_date || "")));
      // 100 créditos: clássicos de diretor (Dark Knight, Inception,
      // Memento) não somem atrás dos 30 mais recentes.
      commit({ person: true, ...d, credits: sorted.slice(0, 100) });
      return;
    }
    const type = item.media_type;
    const otherType = type === "tv" ? "movie" : "tv";
    const [d, credits, providers, videos, videosEn, similar, recommended, images] = await Promise.all([
      tmdb(`/${type}/${item.id}?append_to_response=keywords,release_dates`),
      tmdb(`/${type}/${item.id}/credits`).catch(() => ({ cast: [], crew: [] })),
      tmdb(`/${type}/${item.id}/watch/providers`).catch(() => ({ results: {} })),
      tmdb(`/${type}/${item.id}/videos`).catch(() => ({ results: [] })),
      tmdb(`/${type}/${item.id}/videos`, "en-US").catch(() => ({ results: [] })),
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
    const trailer = pickTrailerPure(videos.results, videosEn.results);
    // Onde assistir com logo do streaming; link do TMDB/JustWatch guardado
    // como reserva quando não há busca conhecida do provedor.
    const pt = (providers.results || {})[prefs.region] || {};
    const watchSeen = new Set();
    const watch = [];
    [["flatrate", "assinatura"], ["free", "grátis"], ["ads", "com anúncios"],
     ["rent", "alugar"], ["buy", "comprar"]]
      .forEach(([kind, label]) => {
        (pt[kind] || []).forEach((pr) => {
          if (watchSeen.has(pr.provider_id)) return;
          watchSeen.add(pr.provider_id);
          watch.push({ id: pr.provider_id, name: pr.provider_name,
            logo: pr.logo_path, kind: label, link: pt.link || null });
        });
      });
    commit({ ...d, media_type: type, cast: (credits.cast || []).slice(0, 12), watch, trailer, similar: similarRanked,
images: [...(images.backdrops||[]), ...(images.posters||[])].slice(0,24),
crew: (credits.crew||[]).filter(c=>["Director","Writer","Producer","Creator"].includes(c.job)).slice(0,12) });
    // Série aberta já semeia os metadados de lançados: marcar o T1E1
    // aqui e voltar pra Hoje mostra o T1E2 no Assistindo na hora,
    // sem depender do loadCalendar (throttle de 5 min).
    if (type === "tv" && d.seasons?.length)
      ensureSeriesReleasedInfo(item.id, d);
    if (seq === detailSeqRef.current) { setShowAllImages(false); setCommunity([]); }
    if (sbKey && type !== "person") {
      fetch(`${sbUrl}/rest/v1/comments?tmdb_id=eq.${item.id}&media_type=eq.${type}&season=is.null&select=id,user_id,body,spoiler,created_at&order=created_at.desc&limit=50`,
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
        showToast("Não consegui abrir",
          "O catálogo não respondeu agora. Confira sua conexão e toque de novo.");
    } finally { if (seq === detailSeqRef.current) setLoading(false); }
  }


  // ---- Filtro do Buscar ----
  function activeFilterCount(f) {
    const x = f || filters;
    return x.genres.length + x.providers.length +
      (x.country ? 1 : 0) + (x.status !== null ? 1 : 0) +
      (x.yearFrom || x.yearTo ? 1 : 0) + (x.minRating ? 1 : 0) +
      (x.hideWatched ? 1 : 0) + (x.hideSaved ? 1 : 0) + (x.anime ? 1 : 0) +
      (x.sort !== "popularity.desc" ? 1 : 0);
  }
  function filterSummary(f) {
    const parts = [f.type === "tv" ? "Séries" : "Filmes"];
    if (f.anime) parts.push("Anime");
    f.genres.forEach((g) => { if (GENRE_NAMES[g]) parts.push(GENRE_NAMES[g]); });
    if (f.country) parts.push(COUNTRY_NAMES[f.country] || f.country);
    if (f.status !== null)
      parts.push({ 0: "Em exibição", 3: "Concluídas", 4: "Canceladas" }[f.status]);
    if (f.yearFrom || f.yearTo)
      parts.push(`${parseYearInput(f.yearFrom) || "…"}–${parseYearInput(f.yearTo) || "hoje"}`);
    if (f.minRating) parts.push(`★ ${f.minRating}+`);
    f.providers.forEach((id) => {
      const pr = FILTER_PROVIDERS.find((x) => x.id === id);
      if (pr) parts.push(pr.name);
    });
    if (f.hideWatched) parts.push("sem assistidos");
    if (f.hideSaved) parts.push("sem monitorados");
    return parts.join(" · ");
  }
  function isWatchedTitle(x) {
    return !!((myStateRef.current[x.media_type + "-" + x.id] || {}).watched) ||
      (x.media_type === "tv" && watchedEpisodeCount(x.id) > 0);
  }
  async function applyFilters(page) {
    const f = filters;
    const pg = page || 1;
    const dateField = f.type === "tv" ? "first_air_date" : "primary_release_date";
    const params = new URLSearchParams();
    const genres = f.anime && !f.genres.includes(16)
      ? [...f.genres, 16] : f.genres;
    if (genres.length) params.set("with_genres", genres.join(","));
    const country = f.anime ? (f.country || "JP") : f.country;
    if (country) params.set("with_origin_country", country);
    if (f.type === "tv" && f.status !== null)
      params.set("with_status", String(f.status));
    const yFrom = parseYearInput(f.yearFrom), yTo = parseYearInput(f.yearTo);
    if (yFrom >= 1900 && yFrom <= 2100)
      params.set(dateField + ".gte", `${yFrom}-01-01`);
    if (yTo >= 1900 && yTo <= 2100)
      params.set(dateField + ".lte", `${yTo}-12-31`);
    if (f.minRating) {
      params.set("vote_average.gte", String(f.minRating));
      params.set("vote_count.gte", "50");
    }
    if (f.providers.length) {
      params.set("with_watch_providers", f.providers.join("|"));
      params.set("watch_region", prefs.region || "PT");
    }
    let sort = f.sort;
    if (sort === "date.desc") sort = dateField + ".desc";
    else if (sort === "date.asc") {
      sort = dateField + ".asc";
      if (!params.has("vote_count.gte")) params.set("vote_count.gte", "100");
    } else if (sort === "title.asc")
      sort = f.type === "tv" ? "name.asc" : "title.asc";
    else if (sort === "vote_average.desc" && !params.has("vote_count.gte"))
      params.set("vote_count.gte", "200");
    params.set("sort_by", sort);
    params.set("page", String(pg));
    setFilterOpen(false);
    setFilterResults((prev) => pg > 1 && prev
      ? { ...prev, loading: true }
      : { items: [], total: null, page: pg, loading: true,
          summary: filterSummary(f), type: f.type });
    try {
      const r = await tmdb(`/discover/${f.type}?${params.toString()}`);
      let items = (r.results || []).map((x) => ({ ...x, media_type: f.type }));
      // Ocultar assistidos/monitorados é no cliente, com a biblioteca dele.
      if (f.hideWatched) items = items.filter((x) => !isWatchedTitle(x));
      if (f.hideSaved) {
        const lib = new Set(libraryTitles().map((x) => x.media_type + "-" + x.id));
        items = items.filter((x) => !lib.has(x.media_type + "-" + x.id));
      }
      setFilterResults((prev) => ({
        items: pg > 1 && prev
          ? [...prev.items, ...items.filter((x) => !prev.items.some(
              (y) => y.media_type === x.media_type && y.id === x.id))]
          : items,
        total: r.total_results ?? null, page: pg,
        hasMore: pg < (r.total_pages || 1), loading: false,
        summary: filterSummary(f), type: f.type }));
    } catch (e) {
      setFilterResults((prev) => prev && pg > 1
        ? { ...prev, loading: false }
        : { items: [], total: 0, page: pg, loading: false,
            summary: filterSummary(f), type: f.type, error: true });
      showToast("Sem conexão", "Não consegui aplicar o filtro agora. Tente de novo.");
    }
  }
  function renderFilterSheet() {
    if (!filterOpen) return null;
    const f = filters;
    const set = (patch) => setFilters({ ...f, ...patch });
    const toggleIn = (key, v) => set({ [key]: f[key].includes(v)
      ? f[key].filter((x) => x !== v) : [...f[key], v] });
    const Chip = ({ on, label, onPress }) => (
      <Tap style={[s.genreChip, { marginRight: 0 }, on && s.pillOn]} onPress={onPress}>
        <Text style={s.chipText}>{on ? "✓ " : ""}{label}</Text>
      </Tap>);
    const Section = ({ title, children }) => (<>
      <Text style={[s.h2, { textAlign: "left", marginTop: 22, marginBottom: 10 }]}>{title}</Text>
      <View style={s.row}>{children}</View>
    </>);
    // Ano com stepper −/+ (segurar pula 10) e campo editável no
    // meio: vazio continua sendo "sem limite" e digitar continua
    // valendo; o stepper respeita 1900 até ano atual + 2.
    const yearNow = new Date().getFullYear();
    const yearStepper = (key, label, ph) => {
      const raw = f[key];
      const num = parseYearInput(raw);
      return (
        <View style={[s.row, { alignItems: "center", flexWrap: "nowrap",
            marginVertical: SPACE.xs }]}>
          <Text style={[s.amber, { width: 40 }]}>{label}</Text>
          <Stepper style={{ flex: 1 }} value={num} emptyValue={yearNow}
            min={1900} max={yearNow + 2} step={1} longStep={10}
            accessibilityLabel={`Ano ${label.toLowerCase()}`}
            onChange={(v) => set({ [key]: String(v) })}
            display={(
              <TextInput style={{ flex: 1, minHeight: 48,
                  borderColor: C.border, borderWidth: 1,
                  borderRadius: 999, backgroundColor: C.card,
                  paddingHorizontal: SPACE.s, textAlign: "center",
                  color: C.bone, fontSize: TYPE.m, fontWeight: "800" }}
                placeholder={ph} placeholderTextColor={C.muted}
                value={raw} keyboardType="numbers-and-punctuation" maxLength={7}
                onChangeText={(t) => {
                  // Postel: "2.024"/" 2024 " viram 2024 sozinhos.
                  const digits = t.replace(/[^0-9]/g, "");
                  set({ [key]: digits.length >= 4 ? digits.slice(0, 4) : digits });
                }} />)} />
        </View>);
    };
    return (
      <View style={s.episodeOverlay} {...swipeBack(() => setFilterOpen(false)).panHandlers}>
        <ThemeBackground />
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 104, paddingBottom: 130 }}
          showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={s.sectionHead}>
            <Tap accessibilityLabel="Voltar" onPress={() => setFilterOpen(false)}>
              <Glass style={s.glassRound} pointerEvents="none"><Text style={s.roundText}>‹</Text></Glass>
            </Tap>
            <Text style={[s.h1, { flex: 1 }]}>Filtrar</Text>
            <Tap accessibilityLabel="Fechar" onPress={() => setFilterOpen(false)}>
              <Glass style={s.glassRound} pointerEvents="none"><Text style={s.roundText}>✕</Text></Glass>
            </Tap>
          </View>
          <Text style={[s.sub, { textAlign: "center" }]}>
            Monte o filtro e toque em Filtrar — o catálogo responde na hora.
          </Text>
          <Text style={[s.h2, { textAlign: "left", marginTop: 22, marginBottom: 10 }]}>Tipo</Text>
          <Segmented options={[["tv","Séries"],["movie","Filmes"]]}
            value={f.type}
            onChange={(v) => v === "tv"
              ? set({ type: "tv", genres: [] })
              : set({ type: "movie", genres: [], status: null })} />
          <Section title="Gêneros">
            {FILTER_GENRES[f.type].map(([id, label]) => (
              <Chip key={id} on={f.genres.includes(id)} label={label}
                onPress={() => toggleIn("genres", id)} />))}
          </Section>
          <Section title="País de origem">
            <Chip on={!f.country} label="Todos" onPress={() => set({ country: null })} />
            {FILTER_COUNTRIES.map(([code, label]) => (
              <Chip key={code} on={f.country === code} label={label}
                onPress={() => set({ country: f.country === code ? null : code })} />))}
          </Section>
          {f.type === "tv" ? (
            <Section title="Estado da série">
              <Chip on={f.status === null} label="Qualquer"
                onPress={() => set({ status: null })} />
              {[[0, "Em exibição"], [3, "Concluída"], [4, "Cancelada"]].map(([v, label]) => (
                <Chip key={v} on={f.status === v} label={label}
                  onPress={() => set({ status: f.status === v ? null : v })} />))}
            </Section>) : null}
          <Text style={[s.h2, { textAlign: "left", marginTop: 22, marginBottom: 10 }]}>
            Ano de lançamento</Text>
          {yearStepper("yearFrom", "De", "ex.: 2020")}
          {yearStepper("yearTo", "Até", "ex.: 2026")}
          <Text style={s.sub}>
            Toque em −/+ para ajustar o ano (segurar pula 10) ou digite.
            Vazio = sem limite.
          </Text>
          <Section title="Avaliação mínima">
            <Chip on={!f.minRating} label="Qualquer" onPress={() => set({ minRating: 0 })} />
            {[6, 7, 7.5, 8, 8.5, 9].map((v) => (
              <Chip key={v} on={f.minRating === v} label={`★ ${v}+`}
                onPress={() => set({ minRating: f.minRating === v ? 0 : v })} />))}
          </Section>
          <Section title={`Streaming em ${prefs.region || "PT"}`}>
            {FILTER_PROVIDERS.map((pr) => (
              <Chip key={pr.id} on={f.providers.includes(pr.id)} label={pr.name}
                onPress={() => toggleIn("providers", pr.id)} />))}
            <Chip on={f.providers.length === FILTER_PROVIDERS.length}
              label="Todos os meus"
              onPress={() => set({ providers:
                f.providers.length === FILTER_PROVIDERS.length
                  ? [] : FILTER_PROVIDERS.map((x) => x.id) })} />
          </Section>
          <Section title="Avançado">
            <Chip on={f.anime} label="Só anime (animação do Japão)"
              onPress={() => set({ anime: !f.anime })} />
            <Chip on={f.hideWatched} label="Ocultar assistidos"
              onPress={() => set({ hideWatched: !f.hideWatched })} />
            <Chip on={f.hideSaved} label="Ocultar monitorados"
              onPress={() => set({ hideSaved: !f.hideSaved })} />
          </Section>
          <Section title="Classificar por">
            {FILTER_SORTS.map(([v, label]) => (
              <Chip key={v} on={f.sort === v} label={label}
                onPress={() => set({ sort: v })} />))}
          </Section>
          <View style={[s.row, { marginTop: 28 }]}>
            <Tap style={[s.bigGhost, { flex: 1 }]}
              onPress={() => setFilters({ ...EMPTY_FILTERS, type: f.type })}>
              <Text style={s.bigGhostText}>Remover filtros</Text>
            </Tap>
            <Tap style={[s.bigPrimary, { flex: 1.4, marginVertical: 0 }]}
              onPress={() => applyFilters(1)}>
              <Text style={s.bigPrimaryText}>
                Filtrar {f.type === "tv" ? "séries" : "filmes"}
                {activeFilterCount(f) ? ` (${activeFilterCount(f)})` : ""}
              </Text>
            </Tap>
          </View>
        </ScrollView>
      </View>
    );
  }
  function renderFilterResults() {
    if (!filterResults) return null;
    const fr = filterResults;
    return (
      <View style={s.episodeOverlay} {...swipeBack(goBack).panHandlers}>
        <ThemeBackground />
        <ScrollView contentContainerStyle={{ padding: 20, paddingTop: 104, paddingBottom: 130 }}
          showsVerticalScrollIndicator={false}>
          <View style={s.sectionHead}>
            <Tap accessibilityLabel="Voltar" onPress={goBack}>
              <Glass style={s.glassRound} pointerEvents="none"><Text style={s.roundText}>‹</Text></Glass>
            </Tap>
            <Text style={[s.h1, { flex: 1 }]}>Filtro</Text>
            <Tap accessibilityLabel="Ajustar filtro" onPress={() => setFilterOpen(true)}>
              <Glass style={s.glassRound} pointerEvents="none">
                <Text style={[s.roundText, { fontSize: 16 }]}>⧩</Text></Glass>
            </Tap>
          </View>
          <Text style={[s.sub, { textAlign: "center" }]}>
            {fr.summary}
            {fr.total !== null && !fr.loading
              ? ` · ${fr.total.toLocaleString("pt-BR")} no catálogo` : ""}
          </Text>
          {fr.loading && !fr.items.length
            ? <SkeletonPosters count={9} />
            : fr.items.length === 0
              ? <Text style={[s.body, { textAlign: "center" }]}>
                  {fr.error ? "Não consegui carregar agora. Volte e tente de novo."
                    : "Nada com esse filtro. Afrouxe um critério — nota, ano ou streaming — e tente de novo."}
                </Text>
              : (<>
                  <View style={s.resultsGrid}>
                    {fr.items.map((x) => (
                      <Tap key={"flt" + x.media_type + x.id} style={s.tile}
                        onPress={() => openDetail(x)}>
                        {x.poster_path
                          ? <Image source={{ uri: `https://image.tmdb.org/t/p/w342${x.poster_path}` }}
                              style={s.poster} />
                          : <View style={[s.poster, s.posterFallback]}>
                              <Text style={s.posterText}>{displayTitle(x)}</Text></View>}
                        <Text style={s.tileTitle} numberOfLines={2}>{displayTitle(x)}</Text>
                        <Text style={s.amber}>
                          {(x.release_date || x.first_air_date || "").slice(0, 4)}
                          {" · ★ "}{(x.vote_average || 0).toFixed(1)}
                          {isWatchedTitle(x) ? " · ✓" : ""}
                        </Text>
                      </Tap>))}
                  </View>
                  {fr.hasMore ? (
                    <Tap style={s.bigGhost} onPress={() => !fr.loading && applyFilters(fr.page + 1)}>
                      <Text style={[s.bigGhostText, { textAlign: "center" }]}>
                        {fr.loading ? "Carregando…" : "Carregar mais"}</Text>
                    </Tap>) : null}
                </>)}
        </ScrollView>
      </View>
    );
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
              ? <SkeletonRows count={5} /> : null}
            {(sectionPage.allItems || []).map((x) => {
              const d = x.release_date || x.first_air_date || "";
              const mmYyyy = d ? d.slice(5,7) + "/" + d.slice(0,4) : "";
              const genre = GENRE_NAMES[(x.genre_ids || [])[0]] || "";
              const countryCode = (x.origin_country || [])[0] || x.original_language || "";
              const country = COUNTRY_NAMES[countryCode] || countryCode.toUpperCase();
              const watched = !!(myState[x.media_type + "-" + x.id] || {}).watched ||
                (x.media_type === "tv" && watchedEpisodeCount(x.id) > 0);
              return (
                <Tap key={"all"+x.media_type+x.id} style={s.calRow}
                  onPress={() => openDetail(x)}>
                  <PosterImage
                    uri={x.poster_path ? `https://image.tmdb.org/t/p/w185${x.poster_path}` : null}
                    title={displayTitle(x)} textStyle={s.posterText}
                    style={{width:76,height:114,borderRadius:concentric(C.layout.radius,SPACE.s),backgroundColor:C.petrol,
                      borderColor:C.border,borderWidth:1}} />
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
        justifyContent: "center", padding: 24 }]}
        {...swipeBack(() => setSealAch(null)).panHandlers}>
        <ThemeBackground />
        <View pointerEvents="none" style={s.sheetBackdrop} />
        <View ref={sealRef} collapsable={false}
          style={{ width: "100%", maxWidth: 360, alignItems: "center",
            backgroundColor: "#0a0705", borderColor: "#c9974f", borderWidth: 2,
            borderRadius: 28, paddingVertical: 30, paddingHorizontal: 24 }}>
          <Text style={{ color: "#c9974f", fontWeight: "900", letterSpacing: 2,
            fontSize: 13 }}>● BINGE THEORY</Text>
          <View style={{ width: 132, height: 132, borderRadius: 66, marginVertical: 20,
            alignItems: "center", justifyContent: "center",
            backgroundColor: "#241708", borderColor: "#e8c07a", borderWidth: 3 }}>
            <View style={{ width: 108, height: 108, borderRadius: 54,
              alignItems: "center", justifyContent: "center",
              borderColor: "rgba(232,192,122,0.55)", borderWidth: 1.5 }}>
              <Text style={{ fontSize: 72 }}>{a.icon}</Text>
            </View>
          </View>
          <Text style={{ color: "#f5ead2", fontSize: 28, fontWeight: "900",
            textAlign: "center" }}>{a.name}</Text>
          <Text style={{ color: "#cbb28a", fontSize: 13, textAlign: "center",
            marginTop: 8 }}>{a.desc}</Text>
          <Text style={{ color: "#c9974f", fontWeight: "800", marginTop: 16 }}>
            Conquista {a.num} de 100 · {sealDateText(a)}</Text>
          <Text style={{ color: "#8a7a5c", fontSize: 13, marginTop: 8 }}>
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
  // Tela de celebração Pico-Fim: backdrop full-bleed + véu + glow
  // ambiente, cartão de vidro embaixo, grade de 8, 13/16/28,
  // cantos concêntricos. Fechar volta pra onde estava (overlay,
  // nada de navegação). Avaliar com corações só depois do momento.
  function renderCelebration() {
    if (!celebration) return null;
    const c = celebration;
    const item = c.item || {};
    const title = displayTitle(item) || item.title || item.name || "";
    const img = item.backdrop_path || item.poster_path;
    const amb = ambientLight();
    const eyebrow = c.kind === "series" ? "● Série terminada"
      : c.kind === "season" ? `● Temporada ${c.season} terminada`
      : "● Filme terminado";
    const marathon = fmtMarathonPure(c.minutes);
    const doneLine = c.kind === "movie"
      ? (marathon ? `${marathon} de filme, créditos e tudo.` : "Créditos e tudo.")
      : [c.episodes ? `${c.episodes} episódio(s)` : null,
         marathon ? `${marathon} de maratona` : null]
          .filter(Boolean).join(" · ") || "Maratona concluída.";
    const mine = myState[(item.media_type || "movie") + "-" + item.id] || {};
    const rated = mine.rating > 0;
    return (
      <Animated.View style={[s.celebrationWrap, {
        opacity: celebrationAnim,
        transform: [{ translateY: celebrationAnim.interpolate(
          { inputRange: [0, 1], outputRange: [SPACE.m, 0] }) }] }]}
        {...swipeBack(closeCelebration).panHandlers}>
        <ThemeBackground />
        {img ? <CurtainImage
          uri={`https://image.tmdb.org/t/p/w1280${img}`}
          style={s.loginBackdrop} /> : null}
        <View pointerEvents="none" style={s.loginVeil} />
        <View pointerEvents="none" style={[s.loginAmbient,
          { backgroundColor: amb.glow }]} />
        <View style={s.celebrationBody}>
          <Glass style={s.celebrationCard} intensity={65}>
            <Text style={s.celebrationEyebrow}>{eyebrow}</Text>
            <Text style={s.celebrationTitle}>{title}</Text>
            <Text style={s.celebrationLine}>{doneLine}</Text>
            <Text style={s.celebrationAsk}>
              {rated ? "Sua nota ficou registrada. Boa maratona."
                : "E aí, quantos corações essa história merece?"}
            </Text>
            <View style={s.celebrationHearts}>
              {Array.from({ length: prefs.ratingScale }, (_, i) => i + 1)
                .map((n) => {
                  const filled = prefs.ratingScale === 10
                    ? (mine.rating || 0) * 2 >= n
                    : (mine.rating || 0) >= n;
                  const value = prefs.ratingScale === 10 ? n / 2 : n;
                  return (
                    <Tap key={n} style={s.celebrationHeartBtn}
                      accessibilityLabel={`Avaliar com ${n} de ${prefs.ratingScale} corações`}
                      onPress={() => updateMy(
                        { ...item, media_type: item.media_type || "movie" },
                        { rating: value, watched: true })}>
                      <Text style={[s.celebrationHeart,
                        { color: filled ? C.amber : C.muted }]}>
                        {filled ? "♥" : "♡"}</Text>
                    </Tap>);
                })}
            </View>
            <Tap style={s.bigGhost}
              accessibilityLabel="Compartilhar cartão"
              onPress={() => {
                closeCelebration();
                setShareCard({ ...item,
                  media_type: item.media_type || "movie" });
              }}>
              <Text style={s.bigGhostText}>Compartilhar cartão</Text>
              <Text style={s.amber}>↗</Text>
            </Tap>
            <Tap style={[s.bigPrimary, { marginTop: SPACE.xs }]}
              accessibilityLabel="Continuar"
              onPress={closeCelebration}>
              <Text style={s.bigPrimaryText}>Continuar</Text>
            </Tap>
          </Glass>
        </View>
      </Animated.View>);
  }
  function renderAchBanner() {
    // Prioridade Pico-Fim: celebração aberta manda; o banner da
    // conquista espera oculto e aparece ao fechar, sem empilhar.
    if (!achBanner || celebration) return null;
    const a = achBanner;
    return (
      <View style={{ position: "absolute", top: 54, left: 16, right: 16, zIndex: 99 }}>
        <Glass style={{ borderRadius: 28, padding: 14 }}>
          <View style={{ flexDirection: "row", alignItems: "center", gap: 12 }}>
            <View style={{ width: 54, height: 54, borderRadius: 27,
              alignItems: "center", justifyContent: "center",
              backgroundColor: C.actionOn, borderColor: C.amber, borderWidth: 2 }}>
              <Text style={{ fontSize: 28 }}>{a.icon}</Text>
            </View>
            <Tap style={{ flex: 1 }} onPress={() => { dismissAchBanner(); setSealAch(a); }}>
              <Text style={{ color: C.amberLight, fontWeight: "900", fontSize: 13 }}>
                🏆 NOVA CONQUISTA · {a.num}/100</Text>
              <Text style={[s.body, { fontWeight: "800", marginVertical: 2 }]}>{a.name}</Text>
              <Text style={[s.sub, { marginBottom: 0 }]}>Toque para ver e compartilhar o selo</Text>
            </Tap>
            <Tap onPress={dismissAchBanner}
              accessibilityLabel="Fechar aviso de conquista">
              <Text style={{ color: C.muted, fontSize: 16, padding: 8 }}>✕</Text>
            </Tap>
          </View>
        </Glass>
      </View>);
  }
  // Detecta conquistas novas: fila de banners (todas avisadas, uma de
  // cada vez), base silenciosa só depois de sync + validação de
  // episódios + metadados (senão a base nasce inflada/errada), e
  // notificação local só se o usuário ligou avisos nas preferências.
  function dismissAchBanner() {
    const next = achQueueRef.current.shift();
    setAchBanner(next || null);
  }
  useEffect(() => {
    if (!authReady || !validationReady) return;
    if (session && !initialPullDoneRef.current) return;
    const timer = setTimeout(async () => {
      try {
        if (!metaReadyRef.current) await loadTitleMeta();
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
        // Selos fantasmas (conhecidos mas não mais desbloqueados após
        // a limpeza) saem da base e das datas.
        const unlockedIds = unlocked.map((a) => a.id);
        const ghosts = [...known].filter((id) => !unlockedIds.includes(id));
        if (ghosts.length) {
          await AsyncStorage.setItem("binge_ach_unlocked",
            JSON.stringify(unlockedIds));
          setAchDates((prev) => {
            const dates = { ...prev };
            ghosts.forEach((id) => delete dates[id]);
            AsyncStorage.setItem("binge_ach_dates", JSON.stringify(dates))
              .catch(() => {});
            return dates;
          });
        }
        if (!fresh.length) { achBaselineRef.current = true; return; }
        const today = todayLocal();
        const dates = { ...achDates };
        fresh.forEach((a) => { if (!dates[a.id]) dates[a.id] = today; });
        setAchDates(dates);
        await AsyncStorage.setItem("binge_ach_dates", JSON.stringify(dates));
        await AsyncStorage.setItem("binge_ach_unlocked",
          JSON.stringify(unlockedIds));
        achQueueRef.current = [...achQueueRef.current, ...fresh];
        if (!achBanner) dismissAchBanner();
        if (Notifications && prefs.notifications) {
          try {
            const perm = await Notifications.getPermissionsAsync();
            if (perm.status === "granted") {
              await Notifications.scheduleNotificationAsync({
                content: { title: "🏆 Nova conquista no Binge Theory!",
                  body: fresh.length > 1
                    ? `${fresh.length} conquistas novas — a primeira: ${fresh[0].icon} ${fresh[0].name}.`
                    : `${fresh[0].icon} ${fresh[0].name} — conquista ${fresh[0].num} de 100.` },
                trigger: null });
            }
          } catch (e) {}
        }
      } catch (e) {}
    }, achBaselineRef.current ? 1200 : 2500);
    return () => clearTimeout(timer);
  }, [authReady, validationReady, myState, lists, followCounts,
      titleMeta, releasedInfo, serverComments, profile, saved]);
// Linha detalhada do Ver tudo (séries e filmes): só dado real —
  // nota/ano/status/gênero/país quando o catálogo ou o cache têm,
  // data do último visto só quando há rastro (_ts ou atividade).
  function libraryDetailRow(x, lastTs) {
    const st = myState[x.media_type + "-" + x.id] || {};
    const meta = titleMeta[x.media_type + "-" + x.id] || {};
    const info = x.media_type === "tv"
      ? normalizeReleasedInfo(releasedInfo[x.id], todayLocal()) : null;
    const done = x.media_type === "tv" ? watchedEpisodeCount(x.id) : 0;
    const released = info?.releasedCount || 0;
    const totalEps = meta.totalEps || info?.total || 0;
    const pct = x.media_type === "movie"
      ? (st.watched ? 100 : 0)
      : st.watched && done === 0 ? 100
      : released ? Math.min(100, Math.round(done / released * 100)) : 0;
    const year = meta.year ||
      Number(String(x.release_date || x.first_air_date || "").slice(0, 4)) || 0;
    const genre = (meta.genres || [])[0] ||
      GENRE_NAMES[(x.genre_ids || [])[0]] || "";
    const country = COUNTRY_NAMES[(meta.countries || [])[0]] ||
      (meta.countries || [])[0] || "";
    const runtime = meta.runtime || st.runtime || x.runtime || 0;
    const status = statusLabelPT(info?.status || meta.status || "");
    const network = (info?.networks || [])[0] || "";
    const original = x.original_name || x.original_title || "";
    lastTs = lastTs || 0;
    const facts = [
      x.vote_average > 0 ? "★ " + Number(x.vote_average).toFixed(1) : "",
      year || "", status,
      runtime ? runtime + " min" + (x.media_type === "tv" ? "/ep" : "") : "",
      x.media_type === "tv"
        ? (released ? done + "/" + released + " eps lançados"
          : totalEps ? totalEps + " eps" : "")
        : "",
      genre, country, network,
    ].filter(Boolean).join(" · ");
    return (
      <Tap key={"librow" + x.media_type + x.id} style={s.libraryDetailRow}
        onPress={() => openDetail(x)}
        accessibilityLabel={x.title}>
        {x.poster_path
          ? <Image source={{ uri: `https://image.tmdb.org/t/p/w185${x.poster_path}` }}
              style={s.libraryDetailPoster} />
          : <View style={[s.libraryDetailPoster, s.posterFallback]}>
              <Text style={s.posterText} numberOfLines={3}>{x.title}</Text></View>}
        <View style={{ flex: 1 }}>
          <Text style={[s.body, { fontWeight: "800", marginVertical: 0 }]}
            numberOfLines={1}>{x.title}</Text>
          {original && original !== x.title
            ? <Text style={[s.sub, { marginBottom: 2 }]} numberOfLines={1}>
                {original}</Text> : null}
          {facts ? <Text style={[s.sub, { marginBottom: 2 }]} numberOfLines={2}>
            {facts}</Text> : null}
          <View style={s.progressTrack}><View style={[s.progressFill,
            { width: pct + "%" }]} /></View>
          <Text style={[s.sub, { marginTop: 4, marginBottom: 0 }]}>
            {pct > 0 ? pct + "%" : "Ainda não começou"}
            {lastTs ? " · ✓ visto em " + fmtDateBR(lastTs) : ""}
            {st.rating ? " · sua nota ★ " + (st.rating * 2).toFixed(1) : ""}
            {st.favorite ? " · ★ favorito" : ""}
          </Text>
        </View>
        <Text style={s.amber}>›</Text>
      </Tap>);
  }
  function librarySearchMatch(x, query) {
    const q = foldText(cleanSearchQuery(query));
    if (!q) return true;
    const meta = titleMeta[x.media_type + "-" + x.id] || {};
    const hay = [x.title, x.original_name, x.original_title,
      meta.year, (meta.genres || []).join(" "),
      (meta.countries || []).join(" "),
      ((releasedInfo[x.id] || {}).networks || []).join(" "),
      statusLabelPT(meta.status || "")]
      .join(" ");
    const hayFolded = foldText(hay);
    return q.split(/\s+/).every((w) => hayFolded.includes(w));
  }
  function renderSeriesPage() {
    if (!seriesPageOpen) return null;
    const series = sortByLastWatchedPure(
      libraryTitles().filter((x) => x.media_type === "tv"),
      myState, activityAt);
    const groups = { assistindo: [], atualizadas: [], pausadas: [],
      concluidas: [], canceladas: [], comecar: [] };
    series.forEach((x) => {
      if (!librarySearchMatch(x, seriesQuery)) return;
      const meta = titleMeta["tv-" + x.id];
      const info = releasedInfo[x.id] || (meta
        ? { status: meta.status,
            releasedCount: (meta.status === "Ended" || meta.status === "Canceled")
              ? (meta.totalEps || 0) : 0, seasons: meta.seasons }
        : null);
      groups[classifySeriesState(info, watchedEpisodeCount(x.id),
        !!(myState["tv-" + x.id] || {}).watched,
        (myState["tv-" + x.id] || {}).wholeCount,
        !!(myState["tv-" + x.id] || {}).paused)].push(x);
    });
    const labels = [["assistindo", "▶ Ainda assistindo"],
      ["atualizadas", "⏳ Atualizadas"], ["pausadas", "⏸ Pausadas"],
      ["concluidas", "🏁 Concluídas"], ["canceladas", "🚫 Canceladas"],
      ["comecar", "🌱 Ainda vai começar"]];
    const tsMap = lastWatchedMapPure(myState, activityAt);
    const sections = labels
      .map(([k, label]) => ({ key: k, title: label, data: groups[k] }))
      .filter((sec) => sec.data.length);
    return (
      <View style={s.episodeOverlay}
        {...swipeBack(() => setSeriesPageOpen(false)).panHandlers}>
        <ThemeBackground />
        <SectionList
          sections={sections}
          keyExtractor={(x) => "sp" + x.id}
          showsVerticalScrollIndicator={false}
          initialNumToRender={14} maxToRenderPerBatch={14} windowSize={7}
          removeClippedSubviews
          contentContainerStyle={{ padding: 20, paddingTop: 96, paddingBottom: 130 }}
          ListHeaderComponent={(<>
            <Tap style={[s.genreChip, { alignSelf: "flex-start" }]}
              onPress={() => setSeriesPageOpen(false)}>
              <Text style={s.actionText}>‹ Voltar</Text></Tap>
            <Text style={[s.h1, { textAlign: "center" }]}>
              Minhas Séries ({series.length})</Text>
            <TextInput style={s.search} placeholder="Buscar título, gênero, ano, serviço…"
              placeholderTextColor={C.muted} value={seriesQuery}
              onChangeText={setSeriesQuery} autoCorrect={false} />
            <Text style={[s.sub, { textAlign: "center" }]}>
              Visto por último ↓ · agrupadas por estado</Text>
          </>)}
          ListEmptyComponent={
            <Text style={[s.body, { textAlign: "center" }]}>
              Nenhuma série encontrada nesta busca.</Text>}
          renderSectionHeader={({ section }) => (
            <Text style={[s.h2, { textAlign: "left" }]}>
              {section.title} ({section.data.length})</Text>)}
          renderItem={({ item }) => libraryDetailRow(item, tsMap[item.media_type + "-" + item.id])}
        />
      </View>);
  }
  function renderFilmsPage() {
    if (!filmsPageOpen) return null;
    const films = sortByLastWatchedPure(
      libraryTitles().filter((x) => x.media_type === "movie"),
      myState, activityAt);
    const seen = [], unseen = [];
    films.forEach((x) => {
      if (!librarySearchMatch(x, filmsQuery)) return;
      ((myState["movie-" + x.id] || {}).watched ? seen : unseen).push(x);
    });
    const tsMap = lastWatchedMapPure(myState, activityAt);
    const sections = [
      { key: "vistos", title: "✓ Assistidos", data: seen },
      { key: "paraver", title: "🔖 Para assistir", data: unseen },
    ].filter((sec) => sec.data.length);
    return (
      <View style={s.episodeOverlay}
        {...swipeBack(() => setFilmsPageOpen(false)).panHandlers}>
        <ThemeBackground />
        <SectionList
          sections={sections}
          keyExtractor={(x) => "fp" + x.id}
          showsVerticalScrollIndicator={false}
          initialNumToRender={14} maxToRenderPerBatch={14} windowSize={7}
          removeClippedSubviews
          contentContainerStyle={{ padding: 20, paddingTop: 96, paddingBottom: 130 }}
          ListHeaderComponent={(<>
            <Tap style={[s.genreChip, { alignSelf: "flex-start" }]}
              onPress={() => setFilmsPageOpen(false)}>
              <Text style={s.actionText}>‹ Voltar</Text></Tap>
            <Text style={[s.h1, { textAlign: "center" }]}>
              Meus Filmes ({films.length})</Text>
            <TextInput style={s.search} placeholder="Buscar título, gênero, ano…"
              placeholderTextColor={C.muted} value={filmsQuery}
              onChangeText={setFilmsQuery} autoCorrect={false} />
            <Text style={[s.sub, { textAlign: "center" }]}>
              Visto por último ↓</Text>
          </>)}
          ListEmptyComponent={
            <Text style={[s.body, { textAlign: "center" }]}>
              Nenhum filme encontrado nesta busca.</Text>}
          renderSectionHeader={({ section }) => (
            <Text style={[s.h2, { textAlign: "left" }]}>
              {section.title} ({section.data.length})</Text>)}
          renderItem={({ item }) => libraryDetailRow(item, tsMap[item.media_type + "-" + item.id])}
        />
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
        showToast("Conquista secreta 🤫",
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
          <Segmented
            options={[["todas","Todas"],["desbloqueadas","Desbloqueadas"],
              ["progresso","Em progresso"]]}
            value={achFilter} onChange={setAchFilter} />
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
                        borderWidth: a.unlocked ? 1.5 : 1, borderRadius: 24,
                        paddingVertical: 14, paddingHorizontal: 6 }}>
                      <View style={{ width: 64, height: 64, borderRadius: 32,
                        alignItems: "center", justifyContent: "center",
                        backgroundColor: a.unlocked ? C.actionOn : C.petrol,
                        borderColor: a.unlocked ? C.amber : C.border, borderWidth: 1.5,
                        opacity: a.unlocked ? 1 : 0.45 }}>
                        <Text style={{ fontSize: 28 }}>{hidden ? "?" : a.icon}</Text>
                      </View>
                      <Text style={[s.body, { textAlign: "center", fontWeight: "700",
                        fontSize: 13, marginVertical: 8,
                        opacity: a.unlocked ? 1 : 0.65 }]} numberOfLines={3}>
                        {hidden ? "Conquista secreta" : a.name}</Text>
                      {a.unlocked
                        ? <Text style={[s.amber, { fontSize: 13 }]}>Desbloqueada ✓</Text>
                        : hidden
                          ? <Text style={[s.sub, { fontSize: 13 }]}>🤫 segredo</Text>
                          : (<View style={{ alignSelf: "stretch", paddingHorizontal: 4 }}>
                              <View style={s.progressTrack}><View style={[s.progressFill,
                                { width: Math.round(a.value / a.goal * 100) + "%" }]} /></View>
                              <Text style={[s.sub, { textAlign: "center", fontSize: 13 }]}>
                                {a.value.toLocaleString("pt-PT")} / {a.goal.toLocaleString("pt-PT")}</Text>
                            </View>)}
                    </Tap>);
                })}
              </View>}
        </ScrollView>
      </View>
    );
  }
  // ===== Dados: reparo da contagem, importador e reconstrução =====
  const [dataTool, setDataTool] = useState(null);
  const [repairDiag, setRepairDiag] = useState(null);
  const [repairSel, setRepairSel] = useState({});
  const [repairShowAll, setRepairShowAll] = useState(false);
  const [dataBusy, setDataBusy] = useState("");
  const [dataMsg, setDataMsg] = useState("");
  const [importPaste, setImportPaste] = useState("");
  const [importPreview, setImportPreview] = useState(null);
  const [rebuildQuery, setRebuildQuery] = useState("");
  const [rebuildType, setRebuildType] = useState("tv");
  const [rebuildResults, setRebuildResults] = useState([]);
  const [rebuildPick, setRebuildPick] = useState(null);
  async function loadOwnActivity() {
    const sess = sessionRef.current;
    const epKeys = new Set(), seriesIds = new Set();
    if (!sess?.access_token) return { epKeys, seriesIds, ok: true, guest: true };
    try {
      // Pagina até esgotar: atividade antiga também protege série zerada.
      for (let offset = 0; offset < 20000; offset += 1000) {
        const ctrl = new AbortController();
        const timer = setTimeout(() => ctrl.abort(), 15000);
        let r;
        try {
          r = await fetch(
            `${sbUrl}/rest/v1/activity?select=tmdb_id,media_type,payload&user_id=eq.${sess.user.id}&order=created_at.desc&limit=1000&offset=${offset}`,
            { headers: sbHeaders(sess), signal: ctrl.signal });
        } finally { clearTimeout(timer); }
        if (!r.ok) return { epKeys, seriesIds, ok: false };
        const rows = await r.json().catch(() => null);
        if (!Array.isArray(rows)) return { epKeys, seriesIds, ok: false };
        rows.forEach((a) => {
          if (a.media_type && a.media_type !== "tv") return;
          seriesIds.add(Number(a.tmdb_id));
          const pl = a.payload || {};
          if (pl.season && pl.episode)
            epKeys.add(a.tmdb_id + "-" + pl.season + "-" + pl.episode);
        });
        if (rows.length < 1000) break;
      }
      return { epKeys, seriesIds, ok: true };
    } catch (e) { return { epKeys, seriesIds, ok: false }; }
  }
  // Datas da atividade real no servidor (assistido/avaliado), para
  // ordenar Minhas Séries/Meus Filmes por "visto por último" também
  // nas marcações antigas sem _ts local. Uma leitura por conta.
  async function loadActivityTimes() {
    const sess = sessionRef.current;
    if (!sess?.access_token || !sess.user?.id) return;
    if (activityAtForRef.current === sess.user.id) return;
    activityAtForRef.current = sess.user.id;
    try {
      const r = await fetch(
        `${sbUrl}/rest/v1/activity?select=tmdb_id,media_type,kind,created_at&user_id=eq.${sess.user.id}&order=created_at.desc&limit=1000`,
        { headers: sbHeaders(sess) });
      const rows = r.ok ? await r.json().catch(() => []) : [];
      const map = {};
      (Array.isArray(rows) ? rows : []).forEach((a) => {
        if (!a.tmdb_id || !a.media_type) return;
        if (a.kind && a.kind !== "watched" && a.kind !== "rated") return;
        const k = a.media_type + "-" + a.tmdb_id;
        const ts = new Date(a.created_at).getTime();
        if (Number.isFinite(ts) && ts > (map[k] || 0)) map[k] = ts;
      });
      setActivityAt(map);
    } catch (e) { activityAtForRef.current = null; }
  }
  useEffect(() => {
    if (tab === "Perfil" || seriesPageOpen || filmsPageOpen)
      loadActivityTimes();
  }, [tab, seriesPageOpen, filmsPageOpen, session]);
  async function runCountDiagnosis() {
    setDataBusy("Lendo seu histórico de atividade…"); setDataMsg("");
    try {
      const activity = await loadOwnActivity();
      if (!activity.ok) {
        setDataMsg("Não consegui conferir seu histórico de atividade no servidor " +
          "(conexão ou sessão). Reparo pausado por segurança: sem essa conferência, " +
          "série que você zerou de verdade poderia entrar como suspeita. " +
          "Confira a conexão, sincronize e analise de novo.");
        return;
      }
      // "Zerada" exige metadados de lançados; sem eles a série cai em
      // "outras" e a assinatura some. Calendário carrega/valida antes.
      if (Object.keys(releasedInfoRef.current).length < 20) {
        setDataBusy("Carregando as datas de lançamento das suas séries…");
        await loadCalendar(true);
      }
      const seriesCount = libraryTitles()
        .filter((x) => x.media_type === "tv").length;
      setDataBusy(`Analisando suas marcações em ${seriesCount} séries…`);
      const diag = diagnoseSeriesRepair(myStateRef.current, activity,
        releasedInfoRef.current, titleMetaRef.current, libraryTitles());
      setRepairDiag(diag);
      setRepairSel({}); // nada pré-marcado: quem decide é você
      setRepairShowAll(false);
      if (!diag.suspiciousSeries.length)
        setDataMsg("Nenhuma série zerada sem rastro encontrada. Confira a " +
          "lista abaixo e marque manualmente o que reconhecer como gerado.");
    } catch (e) {
      setDataMsg("Não consegui analisar agora. Confira a conexão e tente de novo.");
    } finally { setDataBusy(""); }
  }
  function selectedRepairSeries() {
    if (!repairDiag) return [];
    return repairDiag.series.filter((x) => repairSel[x.id] &&
      x.removableCount > 0);
  }
  async function confirmCountRepair() {
    const chosen = selectedRepairSeries();
    const keys = chosen.flatMap((x) => x.removableKeys);
    if (!keys.length) return;
    const remaining = repairDiag.total - keys.length;
    Alert.alert("Remover marcações das séries escolhidas?",
      `${chosen.length} série(s) escolhida(s) por você: ` +
      `${keys.length.toLocaleString("pt-BR")} episódios serão removidos ` +
      `(tombstone + sincronização confirmada). Ficam ` +
      `${remaining.toLocaleString("pt-BR")} episódios marcados. Episódio com ` +
      `nota, sentimento, voto, atividade, importação/reconstrução ou marcação ` +
      `recente nunca é removido. As séries continuam na sua biblioteca, ` +
      `notas e favoritos ficam.`,
      [{ text: "Cancelar", style: "cancel" },
       { text: "Remover e sincronizar", style: "destructive",
         onPress: async () => {
           setDataBusy(`Removendo ${keys.length.toLocaleString("pt-BR")} marcações de ${chosen.length} séries…`);
           try {
             // Rechecagem final: série que ganhou rastro desde a análise sai.
             const fresh = await loadOwnActivity();
             if (!fresh.ok) {
               setDataMsg("Não consegui reconferir seu histórico agora. Nada foi removido; tente de novo online.");
               return;
             }
             const safeKeys = chosen
               .filter((x) => !(x.suspicious && fresh.seriesIds.has(Number(x.id))))
               .flatMap((x) => x.removableKeys);
             if (!safeKeys.length) {
               setDataMsg("Nada removido: as séries escolhidas têm rastro seu no histórico.");
               setRepairDiag(null); setRepairSel({});
               return;
             }
             const res = applyCountRepair(myStateRef.current, safeKeys);
             myStateRef.current = res.state;
             setMyState(res.state);
             setDataBusy("Salvando neste aparelho…");
             await AsyncStorage.setItem("binge_my_state",
               JSON.stringify(res.state));
             setDataBusy("Sincronizando a remoção com o servidor…");
             const ok = await pushState(res.state);
             // Snapshot antigo segurava o número inflado no Perfil: invalida.
             validSnapshotRef.current = null; setValidSnapshot(null);
             validationReadyRef.current = false; setValidationReady(false);
             AsyncStorage.removeItem("binge_valid_stats").catch(() => {});
             if (ok) {
               setDataBusy("Conferindo conquistas e nível…");
               await reconcileAchievementsAfterCleanup();
             }
             setRepairDiag(null); setRepairSel({});
             setDataMsg(ok
               ? `Pronto: ${res.removed.toLocaleString("pt-BR")} marcações removidas ` +
                 `de ${res.seriesAffected} séries e sincronização confirmada no servidor. ` +
                 `Confira o Perfil e Minhas Séries — o que ficou é o que você reconheceu como seu. ` +
                 `Série que você zerou de verdade e saiu na limpeza volta em segundos pela ` +
                 `Reconstrução rápida.`
               : `Removido neste aparelho (${res.removed.toLocaleString("pt-BR")}), mas o servidor ` +
                 `não confirmou ainda. As deleções ficaram registradas e sobem no próximo sync — ` +
                 `não voltam atrás — mas não saia da conta nem apague o app até sincronizar.`);
             loadCalendar(true);
           } catch (e) {
             setDataMsg("O reparo falhou no meio. Nada foi apagado sem registro; tente de novo.");
           } finally { setDataBusy(""); }
         } }]);
  }
  function base64ToBytes(b64) {
    const chars = "ABCDEFGHIJKLMNOPQRSTUVWXYZabcdefghijklmnopqrstuvwxyz0123456789+/";
    const clean = String(b64 || "").replace(/[^A-Za-z0-9+/=]/g, "");
    const bytes = [];
    for (let i = 0; i < clean.length; i += 4) {
      const a = chars.indexOf(clean[i]), b = chars.indexOf(clean[i + 1]);
      const c = clean[i + 2] === "=" ? 0 : chars.indexOf(clean[i + 2]);
      const d = clean[i + 3] === "=" ? 0 : chars.indexOf(clean[i + 3]);
      bytes.push((a << 2) | (b >> 4));
      if (clean[i + 2] !== "=") bytes.push(((b & 15) << 4) | (c >> 2));
      if (clean[i + 3] !== "=") bytes.push(((c & 3) << 6) | d);
    }
    return new Uint8Array(bytes);
  }
  async function readImportFiles(assets) {
    const files = [];
    for (const asset of assets || []) {
      const name = asset.name || "arquivo";
      if (/\.zip$/i.test(name)) {
        if (!fflate?.unzipSync || !FileSystem?.readAsStringAsync)
          throw new Error("ZIP não suportado neste aparelho — descompacte e escolha os CSVs.");
        const b64 = await FileSystem.readAsStringAsync(asset.uri,
          { encoding: FileSystem.EncodingType?.Base64 || "base64" });
        const unzipped = fflate.unzipSync(base64ToBytes(b64));
        for (const [path, data] of Object.entries(unzipped)) {
          const base = path.split("/").pop().toLowerCase();
          if (!/\.(csv|json)$/i.test(base) || IMPORT_SENSITIVE.test(base))
            continue; // só allowlist; token/IP/sessão nunca são lidos
          files.push({ name: base, text: fflate.strFromU8(data) });
        }
      } else if (/\.(csv|json|txt)$/i.test(name)) {
        const text = await FileSystem.readAsStringAsync(asset.uri,
          { encoding: FileSystem.EncodingType?.UTF8 || "utf8" });
        files.push({ name, text });
      }
    }
    return files;
  }
  async function pickImportFiles() {
    if (!DocumentPicker?.getDocumentAsync) {
      setDataMsg("Seletor de arquivos indisponível aqui — cole o conteúdo do CSV abaixo.");
      return;
    }
    try {
      const res = await DocumentPicker.getDocumentAsync({
        multiple: true, copyToCacheDirectory: true,
        type: ["application/zip", "text/csv", "application/json", "text/plain", "*/*"] });
      if (res.canceled || !res.assets?.length) return;
      setDataBusy(`Lendo ${res.assets.length} arquivo(s)…`); setDataMsg("");
      const files = await readImportFiles(res.assets);
      if (!files.length) {
        setDataMsg("Não achei CSV/JSON conhecido nesse arquivo. Se for o ZIP do " +
          "export, confira se é o gdpr-data.zip sem senha (o de e-mail tem senha: " +
          "descompacte no Arquivos e escolha os CSVs tracking-*).");
        return;
      }
      await prepareImportPreview(files);
    } catch (e) {
      setDataMsg("Não consegui ler o arquivo: " + (e.message || e));
    } finally { setDataBusy(""); }
  }
  async function resolveImportTitle(title, type, year, tmdbId) {
    if (tmdbId) {
      try {
        const d = await tmdb(`/${type}/${tmdbId}`);
        return { id: d.id, media_type: type, title: d.title || d.name || title,
          poster_path: d.poster_path || null,
          vote_average: d.vote_average || 0,
          release_date: d.release_date || null,
          first_air_date: d.first_air_date || null,
          seasons: (d.seasons || []).filter((sn) => sn.season_number > 0)
            .map((sn) => ({ n: sn.season_number, count: sn.episode_count || 0 })) };
      } catch (e) { return null; }
    }
    if (!title) return null;
    try {
      const d = await tmdb(`/search/${type}?query=${encodeURIComponent(title)}`);
      const wanted = normTitleKey(title);
      const results = d.results || [];
      const exact = results.filter((x) =>
        [x.title, x.name, x.original_title, x.original_name]
          .some((t) => normTitleKey(t) === wanted));
      let pool = exact.length ? exact : results.slice(0, 3);
      if (year && pool.length > 1) {
        const byYear = pool.filter((x) =>
          Number(String(x.release_date || x.first_air_date || "").slice(0, 4)) === year);
        if (byYear.length) pool = byYear;
      }
      const hit = pool[0];
      if (!hit || (!exact.length && normTitleKey(hit.title || hit.name) !== wanted))
        return null; // sem casamento seguro: fica na fila de não-casados
      return { id: hit.id, media_type: type,
        title: hit.title || hit.name || title,
        poster_path: hit.poster_path || null,
        vote_average: hit.vote_average || 0,
        release_date: hit.release_date || null,
        first_air_date: hit.first_air_date || null };
    } catch (e) { return null; }
  }
  async function prepareImportPreview(files) {
    const raw = normalizeImportFiles(files);
    const totalTitles = raw.series.length + raw.movies.length;
    if (!totalTitles) {
      setDataMsg("Li o arquivo, mas não reconheci séries/filmes nele. " +
        "Confira se é o export (TV Time/Letterboxd/Trakt) ou um CSV com título, tipo e episódio.");
      return;
    }
    setDataBusy(`Casando títulos com o catálogo… 0 de ${Math.min(totalTitles, 400)}`);
    const cap = 400;
    const series = [], movies = [], unmatched = [];
    let done = 0;
    for (const s of raw.series) {
      if (done >= cap) { unmatched.push(s.title + " (limite da rodada)"); continue; }
      done += 1;
      if (done % 5 === 0 || done === Math.min(totalTitles, cap))
        setDataBusy(`Casando títulos com o catálogo… ${done} de ${Math.min(totalTitles, cap)}`);
      const hit = await resolveImportTitle(s.title, "tv", null, s.tmdbId);
      if (hit) series.push({ ...s, hit });
      else unmatched.push(s.title || ("TVDB " + s.tvdbId));
    }
    for (const m of raw.movies) {
      if (done >= cap) { unmatched.push(m.title + " (limite da rodada)"); continue; }
      done += 1;
      if (done % 5 === 0 || done === Math.min(totalTitles, cap))
        setDataBusy(`Casando títulos com o catálogo… ${done} de ${Math.min(totalTitles, cap)}`);
      const hit = await resolveImportTitle(m.title, "movie", m.year, m.tmdbId);
      if (hit) movies.push({ ...m, hit });
      else unmatched.push(m.title);
    }
    const epCount = series.reduce((n, s) => n + s.episodes.size, 0);
    setImportPreview({ series, movies, unmatched, notes: raw.notes, epCount });
    setDataMsg("");
  }
  async function applyImport() {
    if (!importPreview) return;
    setDataBusy(`Importando ${importPreview.series.length} séries e ${importPreview.movies.length} filmes…`);
    try {
      let next = { ...myStateRef.current };
      const changed = [];
      const wantAdds = [];
      const now = Date.now();
      let importedSeries = 0;
      for (const s of importPreview.series) {
        importedSeries += 1;
        if (importedSeries % 25 === 0) {
          setDataBusy(`Importando séries… ${importedSeries} de ${importPreview.series.length}`);
          await new Promise((r) => setTimeout(r, 0));
        }
        const sk = "tv-" + s.hit.id;
        const prev = next[sk] || {};
        next[sk] = { ...prev, tracked: true, source: prev.source || "import",
          ...(s.favorite ? { favorite: true } : {}),
          ...(s.rating ? { rating: s.rating } : {}),
          ...(s.paused ? { paused: true } : {}),
          meta: { id: s.hit.id, media_type: "tv", title: s.hit.title,
            poster_path: s.hit.poster_path, vote_average: s.hit.vote_average } };
        changed.push(sk);
        for (const ep of s.episodes.values()) {
          if (ep.season === 0) continue; // especiais fora da contagem
          const k = `ep-${s.hit.id}-${ep.season}-${ep.episode}`;
          if (!next[k]?.watched) {
            next[k] = { ...(next[k] || {}), watched: true, source: "import",
              ...(ep.rewatch ? { rewatch: ep.rewatch } : {}) };
            changed.push(k);
          }
        }
        if (s.want && s.episodes.size === 0) wantAdds.push(s.hit);
      }
      let importedMovies = 0;
      for (const m of importPreview.movies) {
        importedMovies += 1;
        if (importedMovies % 25 === 0) {
          setDataBusy(`Importando filmes… ${importedMovies} de ${importPreview.movies.length}`);
          await new Promise((r) => setTimeout(r, 0));
        }
        const mk = "movie-" + m.hit.id;
        const prev = next[mk] || {};
        next[mk] = { ...prev, source: prev.source || "import",
          ...(m.watched ? { watched: true } : {}),
          ...(m.favorite ? { favorite: true } : {}),
          ...(m.rating ? { rating: m.rating } : {}),
          ...(m.rewatch ? { rewatch: m.rewatch } : {}),
          meta: { id: m.hit.id, media_type: "movie", title: m.hit.title,
            poster_path: m.hit.poster_path, vote_average: m.hit.vote_average } };
        changed.push(mk);
        if (m.want && !m.watched) wantAdds.push(m.hit);
      }
      // Quero ver importado entra na lista salva (sync sobe depois).
      if (wantAdds.length) {
        const cur = savedRef.current;
        const have = new Set(cur.filter((x) => typeof x !== "string")
          .map((x) => x.media_type + "-" + x.id));
        const merged = [...cur, ...wantAdds.filter((x) =>
          !have.has(x.media_type + "-" + x.id)).map((x) => ({
            id: x.id, media_type: x.media_type, title: x.title,
            poster_path: x.poster_path, vote_average: x.vote_average,
            release_date: x.release_date, first_air_date: x.first_air_date }))];
        savedRef.current = merged; setSaved(merged);
        await AsyncStorage.setItem("binge_saved", JSON.stringify(merged)).catch(() => {});
      }
      setDataBusy("Salvando a importação neste aparelho…");
      const stamped = commitState(next, changed);
      setDataBusy("Sincronizando a importação com o servidor…");
      const ok = await pushState(stamped);
      setDataMsg(`Importação feita: ${importPreview.series.length} séries, ` +
        `${importPreview.epCount.toLocaleString("pt-BR")} episódios e ` +
        `${importPreview.movies.length} filmes` +
        (importPreview.unmatched.length
          ? `; ${importPreview.unmatched.length} título(s) sem casamento seguro ficaram de fora (nada foi inventado).`
          : ".") +
        (ok ? " Sincronização confirmada." : " Sobe no próximo sync."));
      setImportPreview(null);
      loadCalendar(true);
    } catch (e) {
      setDataMsg("A importação falhou no meio; o que já existia não foi apagado. Tente de novo.");
    } finally { setDataBusy(""); }
  }
  async function runRebuildSearch() {
    const q = cleanSearchQuery(rebuildQuery);
    if (q.length < 2) return;
    setDataBusy(`Buscando “${q}” no catálogo…`); setRebuildPick(null);
    try {
      const d = await tmdb(`/search/${rebuildType}?query=${encodeURIComponent(q)}`);
      setRebuildResults((d.results || []).slice(0, 12)
        .map((x) => ({ ...x, media_type: rebuildType })));
    } catch (e) { setDataMsg("Sem conexão para buscar agora."); }
    finally { setDataBusy(""); }
  }
  async function pickRebuild(item) {
    setDataBusy(`Carregando as temporadas de ${item.title || item.name}…`);
    try {
      const d = await tmdb(`/${item.media_type}/${item.id}`);
      setRebuildPick({ ...item, title: d.title || d.name || item.title || item.name,
        poster_path: d.poster_path || item.poster_path,
        vote_average: d.vote_average || 0,
        networks: d.networks || [],
        status: d.status, last_episode_to_air: d.last_episode_to_air,
        next_episode_to_air: d.next_episode_to_air,
        number_of_episodes: d.number_of_episodes,
        first_air_date: d.first_air_date,
        seasons: (d.seasons || []).filter((sn) => sn.season_number > 0) });
    } catch (e) { setDataMsg("Não consegui carregar esse título agora."); }
    finally { setDataBusy(""); }
  }
  async function rebuildMarkUntil(seasonNumber) {
    const item = rebuildPick;
    if (!item) return;
    setDataBusy(`Marcando até a temporada ${seasonNumber}…`);
    try {
      const today = todayLocal();
      let next = { ...myStateRef.current };
      const changed = [];
      let count = 0;
      const seasonsToMark = item.seasons
        .filter((x) => x.season_number <= seasonNumber);
      let seasonIdx = 0;
      for (const sn of seasonsToMark) {
        seasonIdx += 1;
        setDataBusy(`Marcando ${item.title}: temporada ${sn.season_number} (${seasonIdx} de ${seasonsToMark.length})…`);
        const eps = await loadSeasonEpisodes(item.id, sn.season_number);
        for (const ep of eps) {
          if (!episodeAirReleased(ep.air_date, item.networks, today))
            continue;
          const k = `ep-${item.id}-${ep.season_number}-${ep.episode_number}`;
          if (!next[k]?.watched) count += 1;
          next[k] = { ...(next[k] || {}), watched: true, source: "rebuild",
            runtime: ep.runtime || next[k]?.runtime || 45 };
          changed.push(k);
        }
      }
      const sk = "tv-" + item.id;
      next[sk] = { ...(next[sk] || {}), tracked: true, paused: false,
        source: next[sk]?.source || "rebuild",
        meta: { id: item.id, media_type: "tv", title: item.title,
          poster_path: item.poster_path, vote_average: item.vote_average } };
      changed.push(sk);
      commitState(next, changed);
      updateNextEpisode(item.id, null);
      setDataMsg(`${item.title}: ${count} episódio(s) novos marcados até a ` +
        `temporada ${seasonNumber}. Busque a próxima série para continuar.`);
      setRebuildPick(null); setRebuildResults([]); setRebuildQuery("");
      loadCalendar(true);
    } catch (e) { setDataMsg("Não consegui marcar agora. Confira a conexão."); }
    finally { setDataBusy(""); }
  }
  function renderDataTools() {
    if (!dataTool) return null;
    const chosenSeries = selectedRepairSeries();
    const removeCount = chosenSeries.reduce((n, x) => n + x.removableCount, 0);
    const repairRow = (x) => (
      <Tap key={x.id} style={[s.libraryRow, repairSel[x.id] && s.actionOn]}
        onPress={() => setRepairSel({ ...repairSel, [x.id]: !repairSel[x.id] })}>
        {x.poster_path
          ? <Image source={{ uri: `https://image.tmdb.org/t/p/w92${x.poster_path}` }}
              style={s.libraryPoster} />
          : <View style={[s.libraryPoster, s.posterFallback]}><Text style={s.posterText}>📺</Text></View>}
        <View style={{flex:1}}>
          <Text style={[s.body,{fontWeight:"800",marginVertical:0}]} numberOfLines={2}>
            {repairSel[x.id] ? "☑" : "☐"} {x.title}
          </Text>
          <Text style={[s.sub,{marginBottom:0}]}>
            {x.total.toLocaleString("pt-BR")}
            {x.released !== null ? `/${x.released.toLocaleString("pt-BR")}` : ""} episódios marcados
            {x.zerada ? " · zerada" : x.released !== null ? " · parcial" : " · sem metadados"}
            {" · "}{x.removableCount.toLocaleString("pt-BR")} removíveis
            {x.protectedCount ? ` · ${x.protectedCount} protegidos ficam` : ""}
            {x.hasActivity ? " · tem atividade sua" : ""}
            {x.wholeWatched ? " · consta assistida inteira" : ""}
          </Text>
        </View>
      </Tap>);
    return (
      <View style={s.episodeOverlay} {...swipeBack(() => setDataTool(null)).panHandlers}>
        <ThemeBackground />
        <ScrollView contentContainerStyle={{padding:20,paddingTop:104,paddingBottom:110,gap:8}}
          showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          <View style={s.sectionHead}>
            <Tap accessibilityLabel="Voltar" onPress={() => setDataTool(null)}>
              <Glass style={s.glassRound} pointerEvents="none"><Text style={s.roundText}>‹</Text></Glass>
            </Tap>
            <Text style={[s.h1,{flex:1}]}>
              {dataTool === "repair" ? "Reparar contagem"
                : dataTool === "import" ? "Importar histórico" : "Reconstruir histórico"}
            </Text>
            <Tap accessibilityLabel="Fechar" onPress={() => setDataTool(null)}>
              <Glass style={s.glassRound} pointerEvents="none"><Text style={s.roundText}>✕</Text></Glass>
            </Tap>
          </View>
          {dataBusy ? <><SkeletonLines count={3} />
            <Text style={[s.body,{textAlign:"center"}]}>{dataBusy}</Text></> : null}
          {dataMsg ? <Text style={s.body}>{dataMsg}</Text> : null}

          {dataTool === "repair" && (<>
            <Text style={s.body}>
              Suas marcações antigas não têm carimbo de criação — o carimbo só
              existe nas marcações recentes. Então não dá para o app provar
              sozinho o que foi gerado: quem reconhece é você, série a série.
              A assinatura do problema é a série constar zerada (todos os
              episódios lançados marcados) sem nenhum rastro seu — sem
              atividade, nota, sentimento ou favorito. Nada vem pré-marcado
              e nada é apagado sem você conferir e confirmar. Episódio com
              nota, sentimento, voto, atividade, importação/reconstrução ou
              marcação recente nunca sai.
            </Text>
            <Tap style={s.bigPrimary} onPress={runCountDiagnosis}>
              <Text style={s.bigPrimaryText}>Analisar minhas marcações</Text>
            </Tap>
            {repairDiag ? (<>
              <Text style={s.h2}>Prévia por série</Text>
              <Text style={s.body}>
                {repairDiag.total.toLocaleString("pt-BR")} episódios marcados no total ·{" "}
                {repairDiag.noTsTotal.toLocaleString("pt-BR")} sem carimbo (antigos) ·{" "}
                {repairDiag.activityCount} com atividade registrada conferida.
              </Text>
              <Text style={s.h2}>
                Zeradas sem rastro seu ({repairDiag.suspiciousSeries.length} séries ·{" "}
                {repairDiag.suspiciousEps.toLocaleString("pt-BR")} episódios)
              </Text>
              <Text style={s.sub}>
                Confira a lista: desmarque qualquer série que você zerou de
                verdade. O botão abaixo marca todas de uma vez para você revisar.
              </Text>
              <View style={s.row}>
                <Tap style={[s.bigGhost,{flex:1}]} onPress={() => {
                    const sel = { ...repairSel };
                    repairDiag.suspiciousSeries.forEach((x) => { sel[x.id] = true; });
                    setRepairSel(sel);
                  }}>
                  <Text style={s.bigGhostText}>Selecionar todas zeradas sem rastro</Text>
                </Tap>
                <Tap style={[s.bigGhost,{flex:1}]} onPress={() => setRepairSel({})}>
                  <Text style={s.bigGhostText}>Limpar seleção</Text>
                </Tap>
              </View>
              {(repairShowAll ? repairDiag.suspiciousSeries
                : repairDiag.suspiciousSeries.slice(0, 60)).map(repairRow)}
              {!repairShowAll && repairDiag.suspiciousSeries.length > 60 ? (
                <Tap style={s.bigGhost} onPress={() => setRepairShowAll(true)}>
                  <Text style={s.bigGhostText}>
                    Mostrar todas as {repairDiag.suspiciousSeries.length} séries</Text>
                  <Text style={s.amber}>↓</Text>
                </Tap>) : null}
              {repairDiag.otherSeries.length ? (<>
                <Text style={s.h2}>
                  Outras séries com marcações antigas ({repairDiag.otherSeries.length})
                </Text>
                <Text style={s.sub}>
                  Parciais ou com rastro seu — só marque se reconhecer como gerado.
                </Text>
                {(repairShowAll ? repairDiag.otherSeries
                  : repairDiag.otherSeries.slice(0, 30)).map(repairRow)}
                {!repairShowAll && repairDiag.otherSeries.length > 30 ? (
                  <Tap style={s.bigGhost} onPress={() => setRepairShowAll(true)}>
                    <Text style={s.bigGhostText}>
                      Mostrar todas as {repairDiag.otherSeries.length} outras séries</Text>
                    <Text style={s.amber}>↓</Text>
                  </Tap>) : null}
              </>) : null}
              {repairDiag.protectedSeries.length ? (
                <Text style={s.sub}>
                  {repairDiag.protectedSeries.length} série(s) só têm marcações
                  protegidas/recentes — ficam sempre, nem aparecem para remover.
                </Text>) : null}
              {removeCount > 0 ? (<>
                <Text style={s.body}>
                  Removendo as {chosenSeries.length} série(s) marcadas: saem{" "}
                  {removeCount.toLocaleString("pt-BR")} episódios, ficam{" "}
                  {(repairDiag.total - removeCount).toLocaleString("pt-BR")}.
                  As séries continuam na biblioteca; conquistas, nível e
                  contagem são recalculados depois do push confirmado.
                </Text>
                <Tap style={s.bigGhost} onPress={() => {
                    const backup = {};
                    chosenSeries.forEach((x) => x.removableKeys.forEach((k) => {
                      backup[k] = myStateRef.current[k]; }));
                    Share.share({ message: "Cópia das marcações removidas no reparo Binge Theory\n" +
                      JSON.stringify(backup) });
                  }}>
                  <Text style={s.bigGhostText}>Exportar cópia antes de remover</Text>
                  <Text style={s.amber}>↗</Text>
                </Tap>
                <Tap style={s.bigPrimary} onPress={confirmCountRepair}>
                  <Text style={s.bigPrimaryText}>
                    Confirmar remoção de {removeCount.toLocaleString("pt-BR")} episódios
                  </Text>
                </Tap>
              </>) : <Text style={s.body}>
                Marque as séries que você reconhece como geradas para ver a prévia de remoção.
              </Text>}
            </>) : null}
          </>)}

          {dataTool === "import" && (<>
            <Text style={s.body}>
              Traga seu histórico de outro app: escolha o ZIP do export ou os
              CSVs soltos (TV Time, Letterboxd, Trakt ou CSV/JSON genérico com
              título, tipo, temporada/episódio e nota). Você confere a prévia
              antes de qualquer gravação — título sem casamento seguro fica de
              fora, nada é inventado e nada do que você já tem é apagado.
            </Text>
            <Tap style={s.bigPrimary} onPress={pickImportFiles}>
              <Text style={s.bigPrimaryText}>Escolher arquivo (ZIP ou CSV)</Text>
            </Tap>
            <Text style={s.h2}>Ou cole o conteúdo do CSV</Text>
            <TextInput style={[s.input,{minHeight:110,textAlignVertical:"top"}]}
              placeholder={"title,type,season,episode,rating\nExemplo,tv,1,1,5"}
              placeholderTextColor={C.muted} value={importPaste}
              onChangeText={setImportPaste} multiline autoCapitalize="none" />
            <Tap style={s.bigGhost} onPress={async () => {
                if (!importPaste.trim()) return;
                setDataBusy("Lendo texto colado…");
                try { await prepareImportPreview([{ name: "colado.csv", text: importPaste }]); }
                finally { setDataBusy(""); }
              }}>
              <Text style={s.bigGhostText}>Analisar texto colado</Text><Text style={s.amber}>›</Text>
            </Tap>
            {importPreview ? (<>
              <Text style={s.h2}>Prévia da importação</Text>
              <Text style={s.body}>
                {importPreview.series.length} séries ·{" "}
                {importPreview.epCount.toLocaleString("pt-BR")} episódios ·{" "}
                {importPreview.movies.length} filmes casados com o catálogo.
              </Text>
              {importPreview.series.slice(0, 6).map((x, i) => (
                <Text key={"is"+i} style={s.sub}>📺 {x.hit.title} — {x.episodes.size} eps
                  {x.favorite ? " · ★ favorito" : ""}{x.rating ? ` · nota ${x.rating}` : ""}
                  {x.want ? " · quero ver" : ""}</Text>))}
              {importPreview.movies.slice(0, 6).map((x, i) => (
                <Text key={"im"+i} style={s.sub}>🎬 {x.hit.title}
                  {x.watched ? " · assistido" : " · quero ver"}
                  {x.rating ? ` · nota ${x.rating}` : ""}</Text>))}
              {importPreview.unmatched.length ? (
                <Text style={s.sub}>
                  Sem casamento seguro ({importPreview.unmatched.length}):{" "}
                  {importPreview.unmatched.slice(0, 10).join(", ")}
                  {importPreview.unmatched.length > 10 ? "…" : ""}
                </Text>) : null}
              <Tap style={s.bigPrimary} onPress={applyImport}>
                <Text style={s.bigPrimaryText}>Confirmar importação</Text>
              </Tap>
              <Tap style={s.bigGhost} onPress={() => setImportPreview(null)}>
                <Text style={s.bigGhostText}>Cancelar</Text><Text style={s.amber}>✕</Text>
              </Tap>
            </>) : null}
          </>)}

          {dataTool === "rebuild" && (<>
            <Text style={s.body}>
              Perdeu o histórico em outro app? Reconstrua em poucos toques:
              busque a série, marque até a temporada que você já viu — ou
              filme assistido/quero ver direto da lista.
            </Text>
            <Segmented options={[["tv","Séries"],["movie","Filmes"]]}
              value={rebuildType}
              onChange={(v) => { setRebuildType(v);
                setRebuildResults([]); setRebuildPick(null); }} />
            <TextInput style={s.input} placeholder="Buscar título…"
              placeholderTextColor={C.muted} value={rebuildQuery}
              onChangeText={setRebuildQuery} onSubmitEditing={runRebuildSearch}
              returnKeyType="search" />
            <Tap style={s.bigPrimary} onPress={runRebuildSearch}>
              <Text style={s.bigPrimaryText}>Buscar</Text>
            </Tap>
            {!rebuildPick && rebuildResults.map((x) => (
              <View key={x.media_type + x.id} style={s.libraryRow}>
                <PosterImage uri={x.poster_path ? `https://image.tmdb.org/t/p/w185${x.poster_path}` : null}
                  title={x.title || x.name} style={s.watchPoster} />
                <View style={{flex:1}}>
                  <Text style={[s.body,{fontWeight:"800",marginVertical:0}]} numberOfLines={2}>
                    {x.title || x.name}</Text>
                  <Text style={[s.sub,{marginBottom:0}]}>
                    {String(x.release_date || x.first_air_date || "").slice(0,4)} · ★ {(x.vote_average || 0).toFixed(1)}
                  </Text>
                  <View style={[s.row,{marginTop:6}]}>
                    {x.media_type === "tv" ? (
                      <Tap style={s.genreChip} onPress={() => pickRebuild(x)}>
                        <Text style={s.chipText}>Marcar temporadas ›</Text></Tap>
                    ) : (<>
                      <Tap style={s.genreChip} onPress={async () => {
                          await updateMy(x, { watched: true, source: "rebuild" });
                          setDataMsg(`${x.title || x.name} marcado como assistido.`);
                        }}><Text style={s.chipText}>✓ Assistido</Text></Tap>
                      <Tap style={s.genreChip} onPress={async () => {
                          if (!savedIds.includes("movie-" + x.id)) await toggleSaved(x);
                          setDataMsg(`${x.title || x.name} entrou no Quero ver.`);
                        }}><Text style={s.chipText}>＋ Quero ver</Text></Tap>
                    </>)}
                  </View>
                </View>
              </View>))}
            {rebuildPick ? (<>
              <Text style={s.h2}>{rebuildPick.title}</Text>
              <Text style={s.body}>Você já assistiu até onde?</Text>
              <View style={s.row}>
                {rebuildPick.seasons.map((sn) => (
                  <Tap key={sn.season_number} style={s.genreChip}
                    onPress={() => rebuildMarkUntil(sn.season_number)}>
                    <Text style={s.chipText}>Até a T{sn.season_number}</Text>
                  </Tap>))}
              </View>
              <Tap style={s.bigGhost} onPress={async () => {
                  await updateMy(rebuildPick, { watched: true, source: "rebuild" });
                  setDataMsg(`${rebuildPick.title} marcada como assistida inteira.`);
                  setRebuildPick(null); setRebuildResults([]); setRebuildQuery("");
                }}>
                <Text style={s.bigGhostText}>Assisti a série inteira</Text><Text style={s.amber}>✓</Text>
              </Tap>
              <Tap style={s.bigGhost} onPress={async () => {
                  if (!savedIds.includes("tv-" + rebuildPick.id))
                    await toggleSaved(rebuildPick);
                  setDataMsg(`${rebuildPick.title} entrou no Quero ver.`);
                  setRebuildPick(null); setRebuildResults([]); setRebuildQuery("");
                }}>
                <Text style={s.bigGhostText}>Ainda quero ver</Text><Text style={s.amber}>＋</Text>
              </Tap>
              <Tap style={s.bigGhost} onPress={() => setRebuildPick(null)}>
                <Text style={s.bigGhostText}>Voltar aos resultados</Text><Text style={s.amber}>‹</Text>
              </Tap>
            </>) : null}
          </>)}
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
              <Tap style={[s.bigGhost, syncBusy && { opacity: 0.5 }]}
                disabled={syncBusy} accessibilityRole="button"
                accessibilityLabel="Sincronizar tudo"
                accessibilityState={{ disabled: syncBusy, busy: syncBusy }}
                onPress={() => syncAll(session)}>
                <BusyMark busy={syncBusy} />
                <Text style={s.bigGhostText}>{syncBusy ? "Sincronizando…" : "Sincronizar tudo"}</Text>
                <Text style={s.amber}>↻</Text>
              </Tap>
              {syncStatus ? <Text style={s.sub}>{syncStatus}</Text> : null}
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
                  {(t.bg === "neon" || t.bg === "technicolor") ? [1,2,3].map((i)=>(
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
            <Text style={s.body}>
              Seu histórico é seu: importe de outro app, reconstrua o que
              perdeu, exporte quando quiser — e repare a contagem se algum
              lote em massa inflou seus episódios.
            </Text>
            <Tap style={s.bigGhost} onPress={() => { setDataMsg(""); setDataTool("repair"); }}>
              <Text style={s.bigGhostText}>🔧 Reparar contagem de episódios</Text>
              <Text style={s.amber}>›</Text>
            </Tap>
            <Tap style={s.bigGhost} onPress={() => { setDataMsg(""); setDataTool("import"); }}>
              <Text style={s.bigGhostText}>📥 Importar histórico (TV Time, Letterboxd, Trakt, CSV)</Text>
              <Text style={s.amber}>›</Text>
            </Tap>
            <Tap style={s.bigGhost} onPress={() => { setDataMsg(""); setDataTool("rebuild"); }}>
              <Text style={s.bigGhostText}>🧱 Reconstruir histórico perdido</Text>
              <Text style={s.amber}>›</Text>
            </Tap>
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
                titleMetaRef.current = {}; setTitleMeta({});
                releasedInfoRef.current = {}; setReleasedInfo({});
                nextEpRef.current = {}; setNextEpisodes({});
                calendarAtRef.current = 0;
                await AsyncStorage.multiRemove(["binge_award_media",
                  "binge_title_meta", "binge_released_info",
                  "binge_next_episodes"]).catch(() => {});
                showToast("Cache limpo", "Pôsteres, metadados e calendário serão buscados de novo.");
                loadCalendar(true);
              }}>
              <Text style={s.bigGhostText}>Limpar cache (pôsteres e metadados)</Text>
              <Text style={s.amber}>›</Text>
            </Tap>
            {session ? (
              <HoldToConfirm style={s.bigGhost}
                textStyle={[s.bigGhostText,{color:"#e07a5f"}]}
                label="Segure para excluir minha conta" rightText="segurar ›"
                onConfirm={deleteAccount} />) : null}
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
  async function shareCardImage(img, msg) {
    try {
      if (ViewShot?.captureRef && Sharing && await Sharing.isAvailableAsync()) {
        const uri = await ViewShot.captureRef(shareCardRef,
          { format: "png", quality: 1 });
        await Sharing.shareAsync(uri, { mimeType: "image/png",
          dialogTitle: "Compartilhar no Binge Theory" });
        return;
      }
    } catch (e) {}
    if (img) shareImageFile(img, msg); else Share.share({ message: msg });
  }
  function renderShareCard() {
    if (!shareCard) return null;
    return (
        <View style={s.episodeOverlay}
          {...swipeBack(() => setShareCard(null)).panHandlers}>
        <ThemeBackground />
          <ScrollView contentContainerStyle={{padding:20,paddingTop:104,gap:14}}>
            <View style={s.sectionHead}>
              <Text style={s.h1}>Compartilhe este título</Text>
              <Tap onPress={()=>setShareCard(null)}><Text style={{color:C.bone,fontSize:16}}>✕</Text></Tap>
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
                  const myStars=mine.rating?("★".repeat(Math.round(mine.rating))+"☆".repeat(Math.max(0,5-Math.round(mine.rating)))):"";
                  const msg=`🎬 ${shareCard.title||shareCard.name}${mine.rating?` — minha nota: ${myStars} (${mine.rating}/5)`:""} · Binge Theory`;
                  return (<>
                <View ref={shareCardRef} collapsable={false}
                  style={[s.sharePreview,{aspectRatio:ratio}]}>
                  {img ? <Image source={{uri:`https://image.tmdb.org/t/p/w780${img}`}} style={s.shareImg} /> : null}
                  <View style={s.shareShade}>
                    <Text style={[s.h1,{textAlign:"center",color:"#f5ead2"}]}>{shareCard.title||shareCard.name}</Text>
                    <Text style={[s.sub,{textAlign:"center",color:"#e8dcc2"}]}>{(shareCard.release_date||shareCard.first_air_date||"").slice(0,4)} · TMDB ★ {(shareCard.vote_average||0).toFixed(1)}</Text>
                    {mine.rating ? <Text style={[s.amber,{textAlign:"center",fontSize:16}]}>{myStars} <Text style={{fontSize:13}}>minha nota {mine.rating}/5</Text></Text>
                      : <Text style={[s.sub,{textAlign:"center",color:"#e8dcc2"}]}>Avalie o título para sua nota entrar no cartão</Text>}
                    <View style={s.sectionHead}>
                      <Text style={[s.sub,{color:"#e8dcc2"}]}>@{profile.instagram?profile.instagram.replace("@",""):"bingetheory"}</Text>
                      <Text style={s.amber}>● Binge Theory</Text>
                    </View>
                  </View>
                </View>
                <Text style={[s.body,{textAlign:"center",fontWeight:"800"}]}>Formato: {label}</Text>
                <View style={[s.row,{justifyContent:"center"}]}>
                  {formats.map(([fl],i)=>(
                    <Tap key={fl} style={[s.genreChip,shareFormat===i&&s.pillOn]}
                      onPress={()=>setShareFormat(i)}>
                      <Text style={[s.actionText,{fontSize:13}]}>{fl}</Text>
                    </Tap>))}
                </View>
                <Tap style={s.bigPrimary} onPress={()=>shareCardImage(img,msg)}>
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

  // Atalhos do long-press no dock (item 8): só ações que já existem.
  function dockShortcuts(t) {
    const close = (fn) => () => { setDockSheet(null); fn(); };
    if (t === "Hoje") {
      const next = libraryTitles().filter((x) =>
        x.media_type === "tv" && hasPendingReleasedEpisode(x))[0];
      return [
        ...(next ? [{ label: `✓ Marcar próximo · ${next.title}`,
          run: close(() => { goTab("Hoje"); markNextEpisode(next); }) }] : []),
        { label: "◷ Ir para Em breve", run: close(() => {
            goTab("Hoje");
            setTimeout(() => mainScrollRef.current?.scrollTo(
              { y: Math.max(0, (emBreveYRef.current || 0) - 16),
                animated: prefs.animations }), 60);
          }) },
      ];
    }
    if (t === "Buscar") return [
      { label: "⧩ Abrir Filtrar", run: close(() => {
          goTab("Buscar");
          setFilters((f) => ({ ...f,
            type: discoverType === "movie" ? "movie" : "tv",
            genres: f.type === discoverType ? f.genres : [] }));
          setFilterOpen(true);
        }) },
      { label: "◎ Buscar usuários", run: close(() => {
          goTab("Buscar"); setDiscoverType("users"); loadPeople();
        }) },
    ];
    if (t === "Premiações") {
      const today = todayLocal();
      const upcoming = AWARDS.map((a) => {
        const m = a.name.match(/(\d{4}).*?(\d{2})\/(\d{2})/);
        return m ? { name: a.name, date: `${m[1]}-${m[3]}-${m[2]}` } : null;
      }).filter(Boolean).filter((a) => a.date >= today)
        .sort((a, b) => a.date.localeCompare(b.date))[0];
      return [
        ...(upcoming ? [{ label: `★ Próxima cerimônia · ${upcoming.name}`,
          run: close(() => { goTab("Premiações"); setOpenAward(upcoming.name); }) }] : []),
        { label: "↑ Voltar ao topo", run: close(() => {
            goTab("Premiações");
            setTimeout(() => mainScrollRef.current?.scrollTo(
              { y: 0, animated: prefs.animations }), 60);
          }) },
      ];
    }
    if (t === "Social") return [
      { label: "◎ Buscar usuários", run: close(() => {
          goTab("Buscar"); setDiscoverType("users"); loadPeople();
        }) },
    ];
    if (t === "Perfil") return [
      { label: "▦ Minhas Séries", run: close(() => {
          goTab("Perfil"); setSeriesQuery(""); setSeriesPageOpen(true);
        }) },
      { label: "⚙ Configurações", run: close(() => {
          goTab("Perfil"); setSettingsPage("menu");
        }) },
    ];
    return [];
  }
  const dockSheetNode = dockSheet ? (
    <View style={s.dockSheetWrap}>
      <Tap style={s.dockSheetBackdrop} accessibilityLabel="Fechar atalhos"
        onPress={() => setDockSheet(null)} />
      {/* Origin awareness: o sheet nasce do lado da aba segurada
          (deslocamento horizontal proporcional ao índice da aba). */}
      <View style={[s.dockSheetCard, {
        transform: [{ translateX: (TABS.indexOf(dockSheet) - 2) * 24 }] }]}>
        <Glass style={s.dockSheetGlass} intensity={70}>
          <Text style={s.dockSheetTitle}>{dockSheet} · atalhos</Text>
          {dockShortcuts(dockSheet).map((a, i) => (
            <DockShortcut key={a.label} index={i} label={a.label}
              onPress={a.run} s={s} animations={prefs.animations} />
          ))}
        </Glass>
      </View>
    </View>
  ) : null;

  // Toast renderizado nos três returns (login, detalhe, principal),
  // sempre por cima (zIndex) e sem capturar toque (pointerEvents none).
  const toastNode = toast ? (
    <Animated.View pointerEvents="none"
      style={[s.toastWrap, { opacity: toastAnim,
        transform: [{ translateY: toastAnim.interpolate(
          { inputRange: [0, 1], outputRange: [16, 0] }) }] }]}>
      <Glass style={s.toastCard} pointerEvents="none">
        <Text style={s.toastTitle}>{toast.title}</Text>
        {toast.body ? <Text style={s.toastBody}>{toast.body}</Text> : null}
      </Glass>
    </Animated.View>) : null;

  // Página de login Cinema Vivo (29/12/2026, reel do Will): arte
  // full-bleed (backdrop em alta via proxy TMDB já carregado no
  // trending; sem rede, glow do tema), Apple/Google primeiro em
  // botões grandes, e-mail expande, selo de último login, copy
  // curta. Fluxos de auth intactos; nunca Facebook.
  // Tela de nova senha (link de recuperação): vem antes do login e
  // do app, logado ou não, e não sincroniza nada.
  if (recovery) {
    return (
      <SafeAreaView style={s.root}>
        <StatusBar style="light" />
        <ThemeBackground />
        <View pointerEvents="none" style={s.loginVeil} />
        <KeyboardAvoidingView style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView contentContainerStyle={s.loginScroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={s.loginMark} accessibilityLabel="Binge Theory">
            <Text style={s.loginMarkCut}>✂</Text>
          </View>
          <Text style={s.loginTitle}>Nova senha</Text>
          <Text style={s.loginTagline}>
            {recovery.error
              ? "Este link não vale mais."
              : recovery.email
                ? "Para a conta " + recovery.email + "."
                : "Escolhe uma senha nova para a tua conta."}
          </Text>
          {recovery.error ? (
            <View style={s.loginActions}>
              {recoveryMsg ? <Text style={s.loginMsg}>{recoveryMsg}</Text> : null}
              <Tap disabled={authBusy} accessibilityRole="button"
                accessibilityLabel="Pedir novo link de recuperação"
                style={[s.bigPrimary, { flexDirection: "row" }]}
                onPress={() => closeRecovery(
                  "Escreve teu e-mail e toca em Esqueci a senha para receber um link novo.")}>
                <Text style={s.bigPrimaryText}>Pedir novo link</Text>
              </Tap>
              <Tap disabled={authBusy} accessibilityRole="button"
                accessibilityLabel="Cancelar recuperação"
                style={s.loginGuest} onPress={() => closeRecovery("")}>
                <Text style={s.loginGuestText}>Cancelar</Text>
              </Tap>
            </View>
          ) : (
            <View style={s.loginActions}>
              <TextInput style={s.search} placeholder="Nova senha (mínimo 8)"
                placeholderTextColor={C.muted}
                accessibilityLabel="Nova senha"
                value={newPassword} onChangeText={setNewPassword}
                secureTextEntry autoCapitalize="none" autoCorrect={false}
                textContentType="newPassword"
                onBlur={() => setRecoveryTouched(true)} />
              {recoveryTouched && passwordInlineError(newPassword, 8) ? (
                <Text style={s.loginFieldError}>
                  {passwordInlineError(newPassword, 8)}</Text>) : null}
              <TextInput style={s.search} placeholder="Repete a nova senha"
                placeholderTextColor={C.muted}
                accessibilityLabel="Repete a nova senha"
                value={newPassword2} onChangeText={setNewPassword2}
                secureTextEntry autoCapitalize="none" autoCorrect={false}
                textContentType="newPassword"
                onSubmitEditing={submitNewPassword} />
              {recoveryTouched && newPassword2 &&
                newPassword !== newPassword2 ? (
                <Text style={s.loginFieldError}>
                  As duas senhas não conferem.</Text>) : null}
              {recoveryMsg ? <Text style={s.loginMsg}>{recoveryMsg}</Text> : null}
              <Tap disabled={authBusy} accessibilityRole="button"
                accessibilityLabel="Salvar nova senha"
                accessibilityState={{ disabled: authBusy, busy: authBusy }}
                style={[s.bigPrimary, { flexDirection: "row" },
                  authBusy && { opacity: 0.5 }]}
                onPress={submitNewPassword}>
                <BusyMark busy={authBusy && authAction === "nova-senha"}
                  color={C.onAmber} />
                <Text style={s.bigPrimaryText}>
                  {authBusy && authAction === "nova-senha"
                    ? "Salvando…" : "Salvar nova senha"}
                </Text>
              </Tap>
              <Tap disabled={authBusy} accessibilityRole="button"
                accessibilityLabel="Cancelar recuperação"
                style={s.loginGuest} onPress={() => closeRecovery("")}>
                <Text style={s.loginGuestText}>Cancelar</Text>
              </Tap>
            </View>
          )}
        </ScrollView>
        </KeyboardAvoidingView>
        {toastNode}
      </SafeAreaView>
    );
  }
  if (onboardStep === null && authReady && !session && (showLogin || !guestOk)) {
    const loginBackdrop = (items || []).find((x) => x.backdrop_path)?.backdrop_path;
    const amb = ambientLight();
    const lastBadge = (method) => lastLoginMethod === method ? (
      <View style={s.loginBadge} pointerEvents="none">
        <Text style={s.loginBadgeText}>Último login</Text>
      </View>) : null;
    return (
      <SafeAreaView style={s.root}>
        <StatusBar style="light" />
        <ThemeBackground />
        {loginBackdrop ? (
          <CurtainImage uri={`https://image.tmdb.org/t/p/w1280${loginBackdrop}`}
            style={s.loginBackdrop} />) : null}
        <View pointerEvents="none" style={s.loginVeil} />
        <View pointerEvents="none" style={[s.loginAmbient,
          { backgroundColor: amb.glow }]} />
        <KeyboardAvoidingView style={{ flex: 1 }}
          behavior={Platform.OS === "ios" ? "padding" : undefined}>
        <ScrollView ref={loginScrollRef}
          contentContainerStyle={s.loginScroll}
          keyboardShouldPersistTaps="handled"
          showsVerticalScrollIndicator={false}>
          <View style={s.loginMark} accessibilityLabel="Binge Theory">
            <Text style={s.loginMarkCut}>✂</Text>
          </View>
          <Text style={s.loginTitle}>Binge Theory</Text>
          <Text style={s.loginTagline}>
            O que você assiste, lembrado do seu jeito.
          </Text>
          <View style={s.loginActions}>
          {Platform.OS === "ios" && AppleAuth?.AppleAuthenticationButton ? (
            <View>
              <AppleAuth.AppleAuthenticationButton
                buttonType={AppleAuth.AppleAuthenticationButtonType.SIGN_IN}
                buttonStyle={AppleAuth.AppleAuthenticationButtonStyle.WHITE}
                cornerRadius={999}
                style={{ height: 56 }}
                disabled={authBusy}
                onPress={signInApple} />
              {lastBadge("apple")}
            </View>
          ) : (
            <View>
              <Tap disabled={authBusy} accessibilityRole="button"
                accessibilityLabel="Continuar com Apple"
                style={[s.loginSocialBtn, authBusy && { opacity: 0.5 }]}
                onPress={signInApple}>
                <Text style={s.loginSocialText}>Continuar com Apple</Text>
              </Tap>
              {lastBadge("apple")}
            </View>)}
          <View>
            <Tap disabled={authBusy} accessibilityRole="button"
              accessibilityLabel="Continuar com Google"
              style={[s.loginSocialBtn, authBusy && { opacity: 0.5 }]}
              onPress={signInGoogle}>
              <Text style={s.loginSocialText}>G  Continuar com Google</Text>
            </Tap>
            {lastBadge("google")}
          </View>
          <View>
            <Tap disabled={authBusy} accessibilityRole="button"
              accessibilityLabel="Continuar com e-mail"
              accessibilityState={{ expanded: emailOpen }}
              style={[s.loginEmailBtn, authBusy && { opacity: 0.5 }]}
              onPress={toggleEmailForm}>
              <Text style={s.loginEmailText}>
                Continuar com e-mail {emailOpen ? "▴" : "▾"}
              </Text>
            </Tap>
            {lastBadge("email")}
          </View>
          {emailOpen ? (
          <Animated.View style={[s.loginForm, {
            opacity: emailFormAnim,
            transform: [{ translateY: emailFormAnim.interpolate(
              { inputRange: [0, 1], outputRange: [-8, 0] }) }] }]}>
            <ShakeOnError signal={authShake.email}>
            <TextInput style={s.search} placeholder="E-mail"
              placeholderTextColor={C.muted} accessibilityLabel="E-mail"
              value={email} onChangeText={(t) => setEmail(cleanEmailInput(t))}
              onBlur={() => setAuthTouched((p) => ({ ...p, email: true }))}
              autoCapitalize="none" autoCorrect={false}
              keyboardType="email-address" textContentType="emailAddress" />
            </ShakeOnError>
            {authTouched.email && emailInlineError(email) ? (
              <Text style={s.loginFieldError}>{emailInlineError(email)}</Text>) : null}
            <ShakeOnError signal={authShake.password}>
            <TextInput style={s.search} placeholder="Senha"
              placeholderTextColor={C.muted} accessibilityLabel="Senha"
              value={password} onChangeText={setPassword} secureTextEntry
              textContentType={authMode === "criar" ? "newPassword" : "password"}
              onBlur={() => setAuthTouched((p) => ({ ...p, password: true }))} />
            </ShakeOnError>
            {(authTouched.password || password.length > 0) &&
              passwordInlineError(password, authMode === "criar" ? 8 : 6) ? (
              <Text style={s.loginFieldError}>{passwordInlineError(password, authMode === "criar" ? 8 : 6)}</Text>) : null}
            {authMode === "criar" ? (
              <Tap style={[s.row, { alignItems: "center" }]}
                accessibilityRole="checkbox"
                accessibilityState={{ checked: termsOk }}
                accessibilityLabel="Aceitar Termos de Uso e Política de Privacidade"
                onPress={() => setTermsOk(!termsOk)}>
                <Text style={{ fontSize: 22, color: termsOk ? C.amber : C.muted }}>
                  {termsOk ? "☑" : "☐"}</Text>
                <Text style={[s.body, { flex: 1, color: "#f2ead8" }]}>
                  Aceito os Termos de Uso e a Política de Privacidade.
                </Text>
              </Tap>) : null}
            <Tap disabled={authBusy} accessibilityRole="button"
              accessibilityLabel={authMode === "criar" ? "Criar conta" : "Entrar"}
              accessibilityState={{ disabled: authBusy, busy: authBusy }}
              style={[s.bigPrimary, { marginTop: 8, flexDirection: "row" },
                authBusy && { opacity: 0.5 }]}
              onPress={authMode === "criar" ? signUp : signIn}>
              <BusyMark busy={authBusy && (authAction === "entrar" || authAction === "criar")}
                color={C.onAmber} />
              <Text style={s.bigPrimaryText}>
                {authBusy && authAction === "criar" ? "Criando conta…"
                  : authBusy && authAction === "entrar" ? "Entrando…"
                  : authMode === "criar" ? "Criar conta" : "Entrar"}
              </Text>
            </Tap>
            <View style={s.loginFormLinks}>
              <Tap accessibilityRole="button"
                onPress={() => { setAuthMode(authMode === "criar" ? "entrar" : "criar"); setAuthMsg(""); }}>
                <Text style={s.loginLink}>
                  {authMode === "criar" ? "Já tenho conta" : "Criar conta"}
                </Text>
              </Tap>
              {authMode === "entrar" ? (
              <Tap disabled={authBusy} accessibilityRole="button"
                accessibilityLabel="Esqueci minha senha" onPress={resetPassword}>
                <Text style={s.loginLink}>Esqueci a senha</Text>
              </Tap>) : null}
            </View>
          </Animated.View>) : null}
          {syncStatus ? <Text style={s.loginMsg}>{syncStatus}</Text> : null}
          {authMsg ? <Text style={s.loginMsg}>{authMsg}</Text> : null}
          <Tap accessibilityRole="button"
            accessibilityLabel={guestOk ? "Voltar" : "Explorar sem conta"}
            style={s.loginGuest} onPress={exploreGuest}>
            <Text style={s.loginGuestText}>
              {guestOk ? "Voltar" : "Explorar sem conta"}
            </Text>
          </Tap>
          </View>
          <Text style={s.loginLegal}>
            Ao continuar, você concorda com os{" "}
            <Text style={s.loginLegalLink}
              onPress={() => Linking.openURL(TERMS_URL)}>Termos</Text>
            {" "}e a{" "}
            <Text style={s.loginLegalLink}
              onPress={() => Linking.openURL(PRIVACY_URL)}>Privacidade</Text>.
          </Text>
        </ScrollView>
        </KeyboardAvoidingView>
        {toastNode}
      </SafeAreaView>
    );
  }

  if (detail) {
    const title = detail.person ? detail.name : displayTitle(detail);
    const img = detail.backdrop_path || detail.profile_path || detail.poster_path;
    return (
      <SafeAreaView style={s.root}>
        <StatusBar style={C.dark ? "light" : "dark"} />
        <ThemeBackground />
        <Animated.View {...swipeBack(goBack, true).panHandlers}
          style={{ flex: 1, opacity: detailAnim,
          transform: [{ translateX: Animated.add(
            detailAnim.interpolate({ inputRange: [0, 1], outputRange: [28, 0] }),
            swipeX) }] }}>
        <ScrollView contentContainerStyle={[s.pad, { paddingTop: 112 }]}
          decelerationRate="normal" scrollEventThrottle={16}
          onScroll={handleDetailScroll}
          showsVerticalScrollIndicator={false}>
          {img ? <CurtainImage uri={`https://image.tmdb.org/t/p/w780${img}`} style={s.hero} /> : null}
          <Text style={s.h1}>{title}</Text>
          <Text style={s.sub}>
            {detail.person ? (detail.known_for_department || "Cinema")
              : `${detail.media_type === "tv" ? "Série" : "Filme"} · TMDB ★ ${(detail.vote_average || 0).toFixed(1)} · Sua nota ★ ${(() => { const r = myState[detail.media_type + "-" + detail.id]?.rating; return r ? (r*2).toFixed(1) : "sem avaliação"; })()}`}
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
                    ? showToast("Já saiu do Quero ver 🎬",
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
              <ConfirmPulse on={isFavorite(mine)}>
              <FavoriteBurst on={isFavorite(mine)} radius={32}>
              <Tap style={[s.bigGhost,{justifyContent:"center",marginTop:8},
                  isFavorite(mine) && s.actionOn]}
                onPress={() => updateMy(detail, { favorite: !isFavorite(mine) })}>
                <Text style={[s.bigGhostText,{flex:0,textAlign:"center"}]}>
                  {isFavorite(mine)
                    ? `★ Favorito — fixado em ${detail.media_type === "tv" ? "Séries favoritas" : "Filmes favoritos"} no perfil`
                    : `☆ Favoritar — fixar em ${detail.media_type === "tv" ? "Séries favoritas" : "Filmes favoritos"} no perfil`}
                </Text>
              </Tap>
              </FavoriteBurst>
              </ConfirmPulse>
              <Text style={[s.sub,{textAlign:"center",marginTop:4}]}>
                Curtir é gostar ♥ · Favoritar ★ fixa o título no seu perfil.
              </Text>
              {detail.media_type === "tv" ? (
                <Tap style={[s.bigGhost,{justifyContent:"center",marginTop:8},
                    mine.paused && s.actionOn]}
                  onPress={() => updateMy(detail, { paused: !mine.paused, tracked: true })}>
                  <Text style={[s.bigGhostText,{flex:0,textAlign:"center"}]}>
                    {mine.paused ? "▶ Retomar série (está pausada)"
                      : "⏸ Pausar série — sai do Assistindo, progresso fica"}
                  </Text>
                </Tap>) : null}
            </>); })()}

          {!detail.person && detail.trailer && (
            <Tap style={s.bigPrimary}
              onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${detail.trailer.key}`)}>
              <Text style={s.bigPrimaryText}>▶ {detail.trailer._label || "Assistir ao trailer"}</Text>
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
                    else showToast(w.name, "Sem link direto para este provedor na sua região.");
                  }}
                  style={{width:96,alignItems:"center",gap:6,paddingVertical:10,
                    paddingHorizontal:6,borderRadius:C.layout.radius,
                    backgroundColor:C.card,borderColor:C.border,borderWidth:1}}>
                  {w.logo
                    ? <Image source={{ uri: `https://image.tmdb.org/t/p/w92${w.logo}` }}
                        style={{width:52,height:52,borderRadius:concentric(C.layout.radius,10)}} />
                    : <View style={{width:52,height:52,borderRadius:concentric(C.layout.radius,10),backgroundColor:C.petrol,
                        alignItems:"center",justifyContent:"center"}}>
                        <Text style={{fontSize:22}}>▶</Text></View>}
                  <Text style={[s.body,{fontWeight:"800",textAlign:"center",marginVertical:0}]}
                    numberOfLines={2}>{w.name}</Text>
                  <Text style={s.amber}>{w.kind} ↗</Text>
                </Tap>))}
            </View>
            <Text style={[s.sub,{textAlign:"center"}]}>
              Toque num logo para abrir a busca do título no streaming.
              {(detail.release_date || detail.first_air_date)
                ? ` Estreia: ${(detail.release_date || detail.first_air_date).split("-").reverse().join("/")}.`
                : ""}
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
                  theatrical.some((r) => r.date <= today && daysTo(r.date) >= -120) &&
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
                    showToast("Capa atualizada 🎬","Esta imagem agora é a capa do seu perfil."); }}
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
              const watchedInSeason = epIndex.entries.filter(([k]) => {
                const e = epParse(k);
                return e && e.id === Number(detail.id) &&
                  e.season === season.season_number;
              }).length;
              const seasonComplete = releasedEps.length
                ? releasedEps.every(ep=>myState[`ep-${detail.id}-${ep.season_number}-${ep.episode_number}`]?.watched)
                : (season.episode_count>0 && watchedInSeason>=season.episode_count);
              const isOpen = openSeason===season.season_number;
              const seasonPartial = !seasonComplete && watchedInSeason > 0;
              const closingHint = seasonClosingHint(detail.id, season.season_number);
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
                      {closingHint ? <Text style={s.closingHint}>{closingHint}</Text> : null}
                    </View>
                    <Text style={s.amber}>{isOpen?"↑":"↓"}</Text>
                  </Tap>
                  <ConfirmPulse on={seasonComplete}>
                  <Tap onPress={()=>toggleSeasonWatched(season)}
                    accessibilityLabel={seasonComplete
                      ? `Temporada ${season.season_number} assistida — toque para desfazer`
                      : `Marcar temporada ${season.season_number} como assistida`}
                    style={[s.seasonCheck,
                      seasonComplete && {backgroundColor:C.amber,borderColor:C.amber},
                      seasonPartial && {backgroundColor:C.actionOn,borderColor:C.amber}]}>
                    <MorphIcon on={seasonComplete} offGlyph="✓" onGlyph="✓" size={30}
                      offStyle={{fontSize:20,fontWeight:"900",lineHeight:24,
                        color: seasonPartial ? C.amberLight : C.muted}}
                      onStyle={{fontSize:20,fontWeight:"900",lineHeight:24,color:C.onAmber}} />
                  </Tap>
                  </ConfirmPulse>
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
                          if (!episodeAirReleased(ep.air_date,
                              detail.networks, todayLocal())) {
                            showToast("Ainda não lançou",
                              "Sentimento é para depois de assistir — este episódio ainda não saiu.");
                            return;
                          }
                          const base=myStateRef.current;
                          commitState({...base,[eid]:{...(base[eid]||{}),feeling:f}},[eid]);
                        }}><Text style={{fontSize:18,opacity:myState[eid]?.feeling===f?1:0.35}}>{f}</Text></Tap>))}
                    </View>
                    <ConfirmPulse on={done}>
                    <Tap style={[s.checkBtn, done && s.checkOn]}
  onPress={async()=>{
                        const proceed = () => {
                        const previous = episodes.filter(x=>x.season_number===ep.season_number && x.episode_number<ep.episode_number
                          && episodeAirReleased(x.air_date, detail.networks, todayLocal())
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
                          commitState(next, [eid, sk,
                            ...(markPrevious ? previous.map((x) =>
                              `ep-${detail.id}-${x.season_number}-${x.episode_number}`) : [])]);
                          updateNextEpisode(detail.id, null);
                          ensureSeriesReleasedInfo(detail.id, detail);
                          // Pico-Fim: fechou temporada/série neste
                          // check individual, celebra. Com anteriores
                          // em massa, não (newlyMarked > 1).
                          if (!done) {
                            const infoD = normalizeReleasedInfo(
                              releasedInfoRef.current[detail.id],
                              todayLocal());
                            const seasonTotalD = (detail.seasons || [])
                              .find((x) => x.season_number ===
                                ep.season_number)?.episode_count || 0;
                            maybeCelebrateEpisode({
                              newlyMarked: 1 +
                                (markPrevious ? previous.length : 0),
                              season: ep.season_number,
                              seasonTotal: seasonTotalD,
                              seasonWatchedBefore: seasonWatchedCount(
                                base, detail.id, ep.season_number),
                              seasonWatchedAfter: seasonWatchedCount(
                                next, detail.id, ep.season_number),
                              releasedTotal: infoD?.releasedCount || 0,
                              watchedBefore: watchedEpisodeCount(detail.id),
                              watchedAfter: watchedEpisodeCount(detail.id) + 1,
                              status: detail.status,
                              item: { id: detail.id, media_type: "tv",
                                title: detail.name || detail.title,
                                poster_path: detail.poster_path,
                                backdrop_path: detail.backdrop_path,
                                vote_average: detail.vote_average || 0 } });
                          }
                          if (!done) postActivity("watched",
                            { id: detail.id, media_type: "tv",
                              title: detail.name || detail.title,
                              poster_path: detail.poster_path },
                            { season: ep.season_number,
                              episode: ep.episode_number, ep_name: ep.name || "" });
                        };
                        if(!done && previous.length){
                          Alert.alert("Marcar episódios anteriores como assistido?",
                            `Você está marcando o T${ep.season_number}E${ep.episode_number}. Quer marcar também os ${previous.length} episódio(s) anteriores desta temporada?`,
                            [{text:"Só este",onPress:()=>apply(false)},
                             {text:"Marcar anteriores",onPress:()=>apply(true)}]);
                        } else apply(false);
                        };
                        if (!done && !episodeAirReleased(ep.air_date,
                            detail.networks, todayLocal())) {
                          // Data do catálogo pode atrasar (streaming
                          // antecipa em feriado): perto da estreia,
                          // quem confirma que já saiu é o Will.
                          if (ep.air_date && ep.air_date <=
                              addDaysISO(todayLocal(), 7)) {
                            Alert.alert("Ainda não lançou?",
                              `O catálogo diz que estreia em ${ep.air_date.split("-").reverse().join("/")}, mas streaming às vezes antecipa e a data atrasa. Se já lançou para você, pode marcar.`,
                              [{text:"Cancelar",style:"cancel"},
                               {text:"Já lançou, marcar",onPress:proceed}]);
                          } else {
                            showToast("Ainda não lançou",
                              ep.air_date
                                ? `Este episódio estreia em ${ep.air_date.split("-").reverse().join("/")}. Quando sair, você marca aqui.`
                                : "Este episódio ainda não tem data de estreia.");
                          }
                          return;
                        }
                        proceed();
                      }}>
                      <MorphIcon on={done} offGlyph="✓" onGlyph="✓"
                        offStyle={{color:C.amberLight,fontWeight:"800",fontSize:18,lineHeight:24}}
                        onStyle={{color:C.onAmber,fontWeight:"800",fontSize:16,lineHeight:24}} />
                    </Tap>
                    </ConfirmPulse>
                  </View>);
              })}
                      </>)}
              </View>);})}
            {detail.next_episode_to_air &&
             !episodeAirReleased(detail.next_episode_to_air.air_date,
               detail.networks, todayLocal()) &&
             !myState[`ep-${detail.id}-${detail.next_episode_to_air.season_number}-${detail.next_episode_to_air.episode_number}`]?.watched
              ? <Text style={s.amber}>Próximo: T{detail.next_episode_to_air.season_number}E{detail.next_episode_to_air.episode_number} · {detail.next_episode_to_air.air_date ? detail.next_episode_to_air.air_date.split("-").reverse().join("/") : "data a anunciar"}</Text> : null}
          </> : null}
          {detail.belongs_to_collection ? <>
            <Text style={s.h2}>Coleção</Text>
            <Tap style={s.watchCard} onPress={()=>openCollection(detail.belongs_to_collection)}>
              {detail.belongs_to_collection.poster_path
                ? <Image source={{uri:`https://image.tmdb.org/t/p/w342${detail.belongs_to_collection.poster_path}`}} style={s.watchPoster} />
                : <View style={[s.watchPoster,s.posterFallback]} />}
              <View style={{flex:1}}>
                <Text style={[s.body,{fontWeight:"900",fontSize:16}]}>{detail.belongs_to_collection.name}</Text>
                <Text style={s.sub}>Toque para ver todos os filmes da coleção</Text>
              </View>
              <Text style={[s.amber,{fontSize:16}]}>›</Text>
            </Tap>
          </> : null}
          {detail.crew?.length ? <>
            <Text style={s.h2}>Equipe</Text>
            {detail.crew.map((c,i)=>(
              <Tap key={c.id+"-"+c.job} onPress={() => openDetail({ id: c.id, media_type: "person" })}>
                <Text style={s.body}>{c.name} — {c.job} <Text style={s.amber}>›</Text></Text>
              </Tap>))}
          </> : null}
          {detail.cast?.length ? <>
            <Text style={s.h2}>Elenco principal</Text>
            <RailFade><ScrollView horizontal showsHorizontalScrollIndicator={false}>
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
            </ScrollView></RailFade>
          </> : null}
          {detail.similar?.length ? <>
            <Text style={s.h2}>Semelhantes</Text>
            <RailFade><ScrollView horizontal showsHorizontalScrollIndicator={false}>
              {detail.similar.map((x) => (
                <Tap key={x.media_type+x.id} style={s.castCard} onPress={() => openDetail(x)}>
                  {x.poster_path
                    ? <Image source={{ uri: `https://image.tmdb.org/t/p/w185${x.poster_path}` }} style={s.castPhoto} />
                    : <View style={[s.castPhoto, s.posterFallback]}><Text style={s.posterText}>{x.title||x.name}</Text></View>}
                  <Text style={s.tileTitle} numberOfLines={2}>{x.title || x.name}</Text>
                  <Text style={s.amber}>★ {(x.vote_average||0).toFixed(1)} · {x.media_type === "tv" ? "Série" : "Filme"}{(x.release_date || x.first_air_date) ? " · " + (x.release_date || x.first_air_date).slice(0,4) : ""}</Text>
                </Tap>))}
            </ScrollView></RailFade>
          </> : null}
          {detail.credits?.length ? <>
            <Text style={s.h2}>Filmografia</Text>
            {detail.credits.map((c) => (
              <Tap key={c.media_type + "-" + c.id} style={s.bigGhost} onPress={() => openDetail(c)}>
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
                      prefs.ratingScale === 10 && { fontSize: 16 }]}>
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
                if (!comment.trim() || commentBusyRef.current) return;
                const body = comment.trim();
                if (hasOffensiveWord(body)) {
                  showToast("Comentário bloqueado",
                    "Seu comentário contém palavras ofensivas e não foi publicado. Edite e tente de novo.");
                  return;
                }
                commentBusyRef.current = true;
                setComment("");
                try {
                if (!session) {
                  updateMy(detail, { comments: [...(mine.comments || []), body] });
                  showToast("Comentário salvo neste aparelho",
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
                    showToast("Não consegui publicar",
                      "O servidor não confirmou o comentário. Confira a conexão e tente de novo.");
                  }
                }
                } finally { commentBusyRef.current = false; }
              }}><Text style={s.bigGhostText}>Publicar comentário</Text><Text style={s.amber}>→</Text></Tap>
              <Tap style={s.actionPill} onPress={()=>setSpoilerOn(!spoilerOn)}>
                <Text style={s.actionText}>{spoilerOn?"⚠️ Com spoiler":"Sem spoiler"}</Text>
              </Tap>
              <Text style={s.h2}>Comunidade ({community.length})</Text>
              {community.length===0
                ? <Text style={s.body}>Ninguém comentou ainda. Seja o primeiro — com conta logada, seu comentário aparece para todos.</Text>
                : community.filter(c=>!blocked.includes(c.user_id) && !reported.includes("comment:"+c.id)).map((c,i)=>(
                  <View key={i} style={s.card}>
                    {c.spoiler && prefs.hideSpoilers && !revealed[c.id || i]
                      ? <Tap onPress={()=>setRevealed({...revealed,[c.id || i]:true})}>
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
                        const prevCommunity = community;
                        setCommunity(community.filter((x)=>x.id!==c.id));
                        try {
                          const r = await fetch(`${sbUrl}/rest/v1/comments?id=eq.${c.id}&user_id=eq.${session.user.id}`,
                            { method:"DELETE",
                              headers:{ apikey:sbKey, Authorization:`Bearer ${session.access_token}`,
                                Prefer:"return=representation" } });
                          const rows = r.ok ? await r.json().catch(() => null) : null;
                          if (!r.ok || !Array.isArray(rows) || !rows.length)
                            throw new Error("delete");
                          if ((mine.comments || []).includes(c.body)) {
                            updateMy(detail, { comments: (mine.comments || []).filter((b) => b !== c.body) });
                          }
                        } catch (e) {
                          setCommunity(prevCommunity);
                          Alert.alert("Não consegui apagar",
                            "O servidor não confirmou a exclusão (pode faltar rodar o SQL de correções no Supabase). O comentário continua aí.");
                        }
                      }}><Text style={s.sub}>🗑 Apagar meu comentário</Text></Tap>) : null}
                  </View>))}
              {lists.length ? <>
                <Text style={s.h2}>Adicionar a uma lista</Text>
                <View style={s.row}>
                  {lists.map((l,i)=>{
                    const already=(l.items||[]).some(x=>x.id===detail.id&&x.media_type===detail.media_type);
                    return (
                    <Tap key={i} style={[s.actionPill,already&&s.actionOn]} onPress={async()=>{
                      if(already){ showToast("Já está na lista",`"${detail.title||detail.name}" já está em ${l.name}.`); return; }
                      const next=lists.map((x,j)=>j===i?{...x,items:[...(x.items||[]),
                        {id:detail.id,media_type:detail.media_type,title:detail.title||detail.name,poster_path:detail.poster_path}]}:x);
                      commitState(withAlive(myStateRef.current,
                        "listitem:" + l.name + "|" + detail.media_type + "-" + detail.id), []);
                      setLists(next); await AsyncStorage.setItem("binge_lists",JSON.stringify(next)); pushLists(next);
                      showToast("Adicionado ✓",`"${detail.title||detail.name}" entrou em ${l.name}.`);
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
          {/* Título compacto (item 9): surge em vidro quando o
              título 28 sai da tela; no topo, invisível. */}
          <Animated.View pointerEvents="none" style={[s.detailCompactWrap, {
            opacity: detailCompactAnim,
            transform: [{ translateY: detailCompactAnim.interpolate(
              { inputRange: [0, 1], outputRange: [-8, 0] }) }] }]}>
            <Glass style={s.detailCompactPill} pointerEvents="none">
              <Text style={s.detailCompactTitle} numberOfLines={1}>{title}</Text>
            </Glass>
          </Animated.View>
          {!detail.person && (
            <View style={[s.row, { flexWrap: "nowrap" }]}>
              <Tap onPress={() => setShareCard(detail)}
                accessibilityLabel="Compartilhar">
                <Glass style={s.glassRound} pointerEvents="none"><Text style={s.roundText}>↗</Text></Glass>
              </Tap>
              <ConfirmPulse on={isFavorite(myState[detail.media_type + "-" + detail.id] || {})}>
              <FavoriteBurst on={isFavorite(myState[detail.media_type + "-" + detail.id] || {})} radius={22}>
              <Tap onPress={() => updateMy(detail,
                  { favorite: !isFavorite(myState[detail.media_type + "-" + detail.id] || {}) })}
                accessibilityLabel="Favoritar">
                <Glass style={s.glassRound} pointerEvents="none">
                  <MorphIcon on={isFavorite(myState[detail.media_type + "-" + detail.id] || {})}
                    offGlyph="☆" onGlyph="★"
                    offStyle={[s.roundText, { color: C.amberLight, lineHeight: 24 }]}
                    onStyle={[s.roundText, { color: C.amberLight, lineHeight: 24 }]} />
                </Glass>
              </Tap>
              </FavoriteBurst>
              </ConfirmPulse>
            </View>)}
        </View>
        {renderSectionPage()}
      {renderSettings()}
      {renderDataTools()}
      {renderFilterResults()}
      {renderFilterSheet()}
      {renderShareCard()}
      {renderCelebration()}
      {toastNode}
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
        <Text style={s.brand}>● Binge Theory · v02:40</Text>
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
              {discoverType !== "users" ? (
                <Tap accessibilityLabel="Abrir filtros"
                  onPress={() => { setFilters((f) => ({ ...f,
                    type: discoverType === "movie" ? "movie" : "tv",
                    genres: f.type === discoverType ? f.genres : [] }));
                    setFilterOpen(true); }}
                  style={[s.genreChip, { marginRight: 0, minHeight: 38,
                    paddingHorizontal: 13, paddingVertical: 6 },
                    activeFilterCount() > 0 && s.pillOn]}>
                  <Text style={[s.chipText, { fontSize: 13 }]}>
                    ⧩ Filtrar{activeFilterCount() ? ` · ${activeFilterCount()}` : ""}
                  </Text>
                </Tap>) : null}
            </Glass>
            <Text style={s.sub}>{"Filmes, séries e pessoas reais · sem colar chave"}</Text>
            <Segmented
              options={[["movie","Filmes"],["tv","Séries"],["users","Usuários"]]}
              value={discoverType}
              onChange={(v) => { setDiscoverType(v); setGenreFilter(null);
                if (v === "users") { loadPeople();
                  if (query.trim().length >= 2) searchUsers(query); }
                else if (query.trim().length >= 2) search(query, v);
              }} />
          </>
        )}
        {tab !== "Buscar" && (
          <ScrollView ref={mainScrollRef} showsVerticalScrollIndicator={false}
            decelerationRate="normal" scrollEventThrottle={16}
            onScroll={handleMainScroll}>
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
                  {watching.slice(0,30).map(x=>{
                    const isMarking = marking && marking.id===x.id;
                    const stWhole=myStateRef.current["tv-"+x.id]||{};
                    const doneRaw=watchedEpisodeCount(x.id);
                    const done=isMarking ? marking.done
                      : (doneRaw===0 && stWhole.watched &&
                         typeof stWhole.wholeCount==="number"
                         ? stWhole.wholeCount : doneRaw);
                    const total=isMarking ? marking.total : (releasedInfo[x.id]?.releasedCount||done+1);
                    const pct=Math.min(100,Math.round(done/Math.max(total,1)*100));
                    const nextEp = nextEpisodes[x.id];
                    const closingHint=isMarking ? null : seasonClosingHint(x.id,nextEp?.season);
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
                          ? <CurtainImage uri={`https://image.tmdb.org/t/p/w185${x.poster_path}`} style={s.watchPoster} />
                          : <View style={[s.watchPoster,s.posterFallback]} />}
                      </Tap>
                      <Tap style={{flex:1}} onPress={()=>key&&openDetail(x)}>
                        <Text style={[s.body,{fontWeight:"900",fontSize:16,lineHeight:24,marginVertical:0}]}>{x.title}</Text>
                        <Text style={[s.body,{fontWeight:"700"}]} numberOfLines={2}>
                          {nextEp ? `T${nextEp.season} E${nextEp.episode}${nextEp.name ? " · " + nextEp.name : ""}`
                            : "Próximo episódio para assistir"}</Text>
                        <Text style={s.amber}>{done}/{total} episódios lançados</Text>
                        <View style={s.progressTrack}><View style={[s.progressFill,{width:pct+"%"}]} /></View>
                        {closingHint ? <Text style={s.closingHint}>{closingHint}</Text> : null}
                      </Tap>
                      <ConfirmPulse on={!!isMarking}>
                      <Tap style={[s.checkBtn, isMarking && s.checkOn]} onPress={()=>markNextEpisode(x)}
                        accessibilityLabel="Marcar próximo episódio como assistido">
                        <MorphIcon on={!!isMarking} offGlyph="✓" onGlyph="✓"
                          offStyle={{color:C.amberLight,fontWeight:"900",fontSize:18,lineHeight:24}}
                          onStyle={{color:C.onAmber,fontWeight:"900",fontSize:16,lineHeight:24}} />
                      </Tap>
                      </ConfirmPulse>
                    </View>);})}
                  <Text style={[s.sub,{textAlign:"center"}]}>Toque no ✓ para marcar o próximo episódio como assistido. Toque no pôster para abrir a série.{watching.length>30?` Mostrando 30 de ${watching.length}.`:""}</Text>
                </>); })()}
              <Text style={s.h2} onLayout={(e)=>{ emBreveYRef.current = e.nativeEvent.layout.y; }}>Em breve</Text>
              {visibleCalendar().length===0
                ? <Text style={s.body}>Episódios futuros das suas séries salvas aparecem aqui, com quantos dias faltam.</Text>
                : <RailFade><ScrollView horizontal showsHorizontalScrollIndicator={false}>
                    {visibleCalendar().slice(0,30).map((c,i)=>{
                      const days = c.air_date
                        ? Math.round((new Date(c.air_date+"T00:00:00") - new Date(todayLocal()+"T00:00:00"))/86400000)
                        : null;
                      return (<Tap key={i} style={s.soonCard}
                        onPress={()=>openDetail({id:c.id,media_type:c.media_type,title:c.title,poster_path:c.poster_path})}>
                        {c.poster_path
                          ? <CurtainImage uri={`https://image.tmdb.org/t/p/w185${c.poster_path}`} style={s.soonPoster} />
                          : <View style={[s.soonPoster,s.posterFallback]} />}
                        <Text style={[s.body,{textAlign:"center",fontWeight:"700"}]} numberOfLines={2}>{c.title}</Text>
                        <Text style={[s.sub,{textAlign:"center"}]}>{c.media_type==="movie" ? "Estreia do filme" : `T${c.season_number} E${c.episode_number}`} · {days===null?"data a anunciar":days<=0?"hoje":days===1?"amanhã":`em ${days} dias`}{c.finale?" · FINAL":""}</Text>
                      </Tap>);})}
                  </ScrollView></RailFade>}
              <Tap style={s.bigPrimary} onPress={()=>{
                const today = todayLocal();
                const pool = wantToWatchList().filter((x) =>
                  (x.media_type === "movie" || x.media_type === "tv") &&
                  !(x.release_date && x.release_date > today) &&
                  !(x.first_air_date && x.first_air_date > today));
                if (!pool.length) {
                  showToast("Nada na fila 🎬",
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
                      <Text style={[s.amber,{textAlign:"center",fontSize:16}]}>Descubra novos filmes</Text>
                    </Tap>
                  </View>);
                return (<RailFade><ScrollView horizontal showsHorizontalScrollIndicator={false}>
                  {toWatch.slice(0,30).map(x=>(
                    <Tap key={"fw"+x.id} style={s.soonCard} onPress={()=>openDetail(x)}>
                      {x.poster_path
                        ? <Image source={{uri:`https://image.tmdb.org/t/p/w185${x.poster_path}`}} style={s.soonPoster} />
                        : <View style={[s.soonPoster,s.posterFallback]}><Text style={s.posterText}>{x.title}</Text></View>}
                      <Text style={[s.body,{textAlign:"center",fontWeight:"700"}]} numberOfLines={2}>{x.title}</Text>
                      <Text style={[s.sub,{textAlign:"center"}]}>★ {(x.vote_average||0).toFixed(1)} no TMDB</Text>
                    </Tap>))}
                </ScrollView></RailFade>); })()}
              <Tap style={s.bigPrimary} onPress={() => setTab("Buscar")}>
                <Text style={s.bigPrimaryText}>Buscar o que assistir</Text>
              </Tap>
            </>)}
            {tab === "Calendário" && (<>
              <Text style={s.sub}>Estreias de episódios e filmes da sua biblioteca, por data.</Text>
              {visibleCalendar().length===0
                ? <View style={s.emptyCard}>
                    <View style={s.emptyBadge}><Text style={s.emptyBadgeText}>▦</Text></View>
                    <Text style={[s.body,{textAlign:"center"}]}>Nada com data marcada por aqui. Salve séries e filmes no Quero ver e as próximas estreias aparecem neste calendário.</Text>
                    <Tap onPress={()=>setTab("Buscar")}>
                      <Text style={[s.amber,{textAlign:"center",fontSize:16}]}>Descubra o que assistir</Text>
                    </Tap>
                  </View>
                : (()=>{ const groups = [];
                    for (const c of visibleCalendar()) {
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
                              <Text style={[s.body,{fontWeight:"900",fontSize:16,lineHeight:24,marginVertical:0}]}>{c.title}</Text>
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
              <Text style={s.sub}>Toque numa premiação para abrir as categorias. Marque o que já viu (✓) e faça seu bolão (🎯) de quem vai ganhar. 🏆 dourado = vencedor da edição encerrada.</Text>
              <View style={{flexDirection:"row",flexWrap:"wrap",gap:12,marginTop:8}}>
              {AWARDS.map((a) => {
                const art = AWARD_ART.find((x) => a.name.includes(x.match)) ||
                  { emoji: "🏆", color: "#3a2a16", label: a.name };
                const selected = openAward === a.name;
                return (
                  <Tap key={a.name} onPress={()=>setOpenAward(selected?null:a.name)}
                    accessibilityLabel={a.name}
                    style={{width:"47%",aspectRatio:1,borderRadius:28,overflow:"hidden",
                      backgroundColor:art.color,
                      borderColor:selected?C.amber:C.border,
                      borderWidth:selected?2.5:1}}>
                    <View style={{position:"absolute",top:-34,right:-34,width:120,height:120,
                      borderRadius:60,backgroundColor:"rgba(255,255,255,0.14)"}} />
                    <View style={{position:"absolute",bottom:-46,left:-30,width:130,height:130,
                      borderRadius:65,backgroundColor:"rgba(0,0,0,0.28)"}} />
                    <View style={{flex:1,padding:16,justifyContent:"space-between"}}>
                      <Text style={{fontSize:28}}>{art.emoji}</Text>
                      <View>
                        <Text style={{color:"#fff",fontSize:16,fontWeight:"900",
                          letterSpacing:0.6}}>{art.label}</Text>
                        <Text style={{color:"rgba(255,255,255,0.88)",fontSize:13,marginTop:8}}>
                          {a.name.replace(new RegExp(art.label.replace(/[.*+?^${}()|[\]\\]/g, "\\$&"), "i"), "").replace(/^\s*·\s*/,"").trim() || a.categories.length + " categorias"}</Text>
                        <Text style={{color:"#ffd98a",fontSize:13,fontWeight:"800",marginTop:8}}>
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
                      <Tap onPress={()=>{ const opening=openCat!==a.name+cat.name; setOpenCat(opening?a.name+cat.name:null); if(opening) cat.items.forEach((t) => resolveAwardItem(t, a.name)); }}>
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
                        const winner=title.includes("🏆");
                        return (
<View key={id} style={[s.libraryRow, winner && {borderColor:C.amber,borderWidth:2,backgroundColor:C.actionOn}]}>
                            <Tap onPress={async()=>{
                              const hit=awardMedia[a.name+"|"+(AWARD_ALIASES[title.replace(/🏆/g,"").trim()]||title.replace(/🏆/g,"").trim())] || await resolveAwardItem(title, a.name);
                              if(hit) openDetail(hit);
                              else showToast("Sem página no TMDB", `"${title}" ainda não tem página no catálogo. O bolão e o ✓ funcionam mesmo assim.`);
                            }}>
                              {awardMedia[a.name+"|"+(AWARD_ALIASES[title.replace(/🏆/g,"").trim()]||title.replace(/🏆/g,"").trim())]?.img
                                ? <Image source={{uri:`https://image.tmdb.org/t/p/w185${awardMedia[a.name+"|"+(AWARD_ALIASES[title.replace(/🏆/g,"").trim()]||title.replace(/🏆/g,"").trim())].img}`}} style={s.awardThumb} />
                                : <View style={[s.awardThumb,s.posterFallback,{justifyContent:"center",alignItems:"center"}]}>
                                    <Text style={{fontSize:16}}>🎬</Text></View>}
                            </Tap>
                            <Tap style={{flex:1}} onPress={async()=>{
                              const hit=awardMedia[a.name+"|"+(AWARD_ALIASES[title.replace(/🏆/g,"").trim()]||title.replace(/🏆/g,"").trim())] || await resolveAwardItem(title, a.name);
                              if(hit) openDetail(hit);
                              else showToast("Sem página no TMDB", `"${title}" ainda não tem página no catálogo. O bolão e o ✓ funcionam mesmo assim.`);
                            }}><Text style={[s.body, winner && {fontWeight:"900",color:C.amberLight}]}>{title}{winner ? "  · VENCEDOR" : ""} <Text style={s.amber}>›</Text></Text></Tap>
                            <ConfirmPulse on={done}>
                            <Tap style={[s.checkBtn,done&&s.checkOn]} onPress={()=>{
                              const cur=myStateRef.current;
                              commitState({...cur,[id]:{...(cur[id]||{}),
                                watched:!(cur[id]||{}).watched}},[id]);
                            }}><MorphIcon on={done} offGlyph="✓" onGlyph="✓"
                              offStyle={{color:C.amberLight,fontWeight:"800",fontSize:18,lineHeight:24}}
                              onStyle={{color:C.onAmber,fontWeight:"800",fontSize:16,lineHeight:24}} /></Tap>
                            </ConfirmPulse>
                            <ConfirmPulse on={pick}>
                            <Tap style={[s.checkBtn,pick&&s.checkOn]} onPress={()=>{
                              const cur=myStateRef.current;
                              const wasPick=!!(cur[id]||{}).pick;
                              const next={...cur};
                              const changed=[];
                              cat.items.forEach(t=>{const k="award-"+a.name+"-"+cat.name+"-"+t;
                                next[k]={...(next[k]||{}),pick:false}; changed.push(k);});
                              next[id]={...(next[id]||{}),pick:!wasPick};
                              commitState(next,changed);
                            }}><Text style={{fontSize:16}}>🎯</Text></Tap>
                            </ConfirmPulse>
                          </View>);
                      })}
<Text style={s.sub}>✓ = já vi · 🎯 = meu bolão · 🏆 dourado = vencedor</Text>
                      </>}
                    </View>))}
                </View>))}
            </>)}
            {tab === "Social" && (<>
              <Text style={s.sub}>Atividade da sua rede de cinéfilos.</Text>
              {wantToWatchList().length === 0
                ? <Text style={s.body}>Quando você salvar títulos e seguir amigos, a atividade aparece aqui — sem spoilers.</Text>
                : wantToWatchList().slice().reverse().slice(0, 12).map((x) => (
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
                : feed.filter(a=>!blocked.includes(a.user_id) && !reported.includes("profile:"+a.user_id)).map(a=>(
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
                : people.filter(u=>!blocked.includes(u.id) && !reported.includes("profile:"+u.id)).map(u=>(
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
                  : publicLists.filter(l=>!blocked.includes(l.user_id) && !reported.includes("list:"+l.id) && !reported.includes("profile:"+l.user_id)).map(l=>(
                    <Tap key={l.id} style={s.libraryRow} onPress={()=>openPublicList(l)}>
                      <View style={s.libraryIcon}><Text style={s.shortcutIcon}>☰</Text></View>
                      <Text style={[s.body,{flex:1,fontWeight:"700"}]}>{l.name}
                        <Text style={s.sub}>  por {l.owner?.display_name||l.owner?.username||"cinéfilo"} · {(l.list_items||[]).length} títulos</Text>
                      </Text>
                      <Text style={s.amber}>›</Text>
                    </Tap>))}
            </>)}
            {tab === "Perfil" && (<>
              <View style={[s.row, { flexWrap: "nowrap", justifyContent: "flex-end", marginBottom: 16 }]}>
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
                const watchedEntries = Object.entries(myState).filter(([k,v]) => v.watched && /^(movie|tv)-\d+$/.test(k));
                const epWatched = epIndex.entries;
                const epSeriesIds = epIndex.started;
                const movieWatched = watchedEntries.filter(([k]) => k.startsWith("movie-"));
                const seriesWatched = watchedEntries.filter(([k]) => k.startsWith("tv-") &&
                  !epSeriesIds.has(k.slice(3)));
                // Antes da validação, o número exibido é o último
                // validado (persistido) — nunca o inflado/parcial.
                const snap = !validationReady ? validSnapshot : null;
                const epDisplay = snap
                  ? Math.max(epWatched.length, snap.episodes || 0)
                  : epWatched.length;
                const watchedCount = epDisplay + movieWatched.length + seriesWatched.length;
                const comments = Math.max(serverComments,
                  Object.entries(myState).filter(([k])=>/^(movie|tv)-\d+$/.test(k))
                    .reduce((n,[,v])=>n+((v.comments||[]).length),0));
                const ratings = Object.entries(myState)
                  .filter(([k,v])=>/^(movie|tv)-\d+$/.test(k) && v.rating).length;
                // XP só pelo que foi assistido: episódio 10, filme 25,
                // série inteira sem episódios individuais 100.
                const xp = epDisplay*10 + movieWatched.length*25 +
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
                const hours = snap
                  ? Math.max(Math.round(minutes/60), snap.hours || 0)
                  : Math.round(minutes/60);
                const achList = buildAchievements(achievementStats());
                const achDone = achList.filter(a=>a.unlocked).length;
                const topRated = library.filter(x=>myState[x.media_type+"-"+x.id]?.rating)
                  .sort((a,b)=>(myState[b.media_type+"-"+b.id].rating)-(myState[a.media_type+"-"+a.id].rating));
                return (<>
<View style={s.cover}>{profile.bg ? <Image source={{uri:profile.bg}} style={{width:"100%",height:"100%"}} /> : null}{[0.12,0.28,0.48,0.7,0.9,1].map((o,i)=>(<View key={i} style={{position:"absolute",left:0,right:0,bottom:(5-i)*14,height:15,backgroundColor:C.bg,opacity:o}} />))}</View>
                  <Tap style={s.avatarRing} onPress={pickProfilePhoto}
                    accessibilityLabel="Trocar foto de perfil">
                    <Text style={{fontSize:52,position:"absolute"}}>{profile.avatar}</Text>
                    {profile.photo
                      ? <Image source={{uri:profile.photo}} style={s.avatarPhoto}
                          fadeDuration={0} />
                      : null}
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
<Text style={[s.sub,{textAlign:"center"}]}>{profile.username ? "@"+profile.username : profile.instagram ? "@"+profile.instagram.replace(/^@+/,"") : "Cinéfilo do Binge Theory"}</Text>
<Tap style={[s.editBtn,{alignSelf:"center",marginVertical:8,flexDirection:"row",alignItems:"center"},
                    profileSaving && {opacity:0.5}]}
                    disabled={profileSaving} accessibilityRole="button"
                    accessibilityLabel={editingProfile ? "Salvar perfil e fechar edição" : "Editar perfil"}
                    accessibilityState={{ disabled: profileSaving, busy: profileSaving }}
                    onPress={async()=>{
                      if (!editingProfile) { setEditingProfile(true); return; }
                      await saveProfileNow();
                      setEditingProfile(false);
                    }}>
                    <BusyMark busy={profileSaving} />
                    <Text style={s.actionText}>{profileSaving ? "Salvando perfil…"
                      : editingProfile ? "Salvar e fechar" : "✏️ Editar perfil"}</Text>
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
                        <Text style={s.statNum}>{typeof n==="number"?n.toLocaleString("pt-BR"):n}</Text><Text style={s.sub}>{label}</Text>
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
                  <Text style={s.h2}>Seu @ no Binge Theory</Text>
                  <TextInput style={s.search} placeholder="seu_usuario"
                    placeholderTextColor={C.muted} value={profile.username || ""}
                    autoCapitalize="none" autoCorrect={false}
                    onBlur={() => setUsernameTouched(true)}
                    onChangeText={(t)=>saveProfile({username:cleanUsernameInput(t)})} />
                  {usernameTouched && usernameInlineError(profile.username) ? (
                    <Text style={{ fontSize: 13, color: "#ff9d8a" }}>
                      {usernameInlineError(profile.username)}</Text>) : null}
                  <TextInput style={s.search} placeholder="Seu @ do Instagram"
                    placeholderTextColor={C.muted} value={profile.instagram} autoCapitalize="none"
                    autoCorrect={false}
                    onChangeText={(t)=>saveProfile({instagram:cleanUsernameInput(t)})} />
                  <TextInput style={s.search} placeholder="Seu @ do X"
                    placeholderTextColor={C.muted} value={profile.x} autoCapitalize="none"
                    autoCorrect={false}
                    onChangeText={(t)=>saveProfile({x:cleanUsernameInput(t)})} />
                  <Text style={s.h2}>Capa do perfil</Text>
                  <Text style={s.body}>Toque num pôster dos seus títulos para usar como capa. Na página de um filme/série, tocar numa imagem também define a capa.</Text>
                  {library.filter(x=>x.poster_path).length===0
                    ? <Text style={s.body}>Salve ou assista títulos para escolher a capa aqui.</Text>
                    : <RailFade><ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        {library.filter(x=>x.poster_path).slice(0,30).map(x=>(
                          <Tap key={"capa"+x.media_type+x.id} style={s.castCard}
                            onPress={async()=>{ await saveProfile({bg:`https://image.tmdb.org/t/p/w780${x.poster_path}`});
                              showToast("Capa atualizada 🎬", `A capa do seu perfil agora é ${x.title}.`); }}>
                            <Image source={{uri:`https://image.tmdb.org/t/p/w342${x.poster_path}`}} style={s.castPhoto} />
                            <Text style={s.tileTitle} numberOfLines={1}>{x.title}</Text>
                          </Tap>))}
                      </ScrollView></RailFade>}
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
                    const byLast = (list) =>
                      sortByLastWatchedPure(list, myState, activityAt);
                    const seriesSorted = byLast(series);
                    const filmsSorted = byLast(films);
                    const favSeries = byLast(series.filter(x=>isFavorite(myState["tv-"+x.id])));
                    const favFilms = byLast(films.filter(x=>isFavorite(myState["movie-"+x.id])));
                    const progressOf = (x) => {
                      const st = myState[x.media_type+"-"+x.id] || {};
                      if (x.media_type === "movie") return st.watched ? 100 : 0;
                      const done = watchedEpisodeCount(x.id);
                      const released = normalizeReleasedInfo(
                        releasedInfo[x.id], todayLocal())?.releasedCount || 0;
                      if (st.watched && done === 0) return 100;
                      return released
                        ? Math.min(100, Math.round(done / released * 100)) : 0;
                    };
                    const PosterCard = ({x}) => (
                      <Tap style={s.profilePosterCard} onPress={()=>openDetail(x)}
                        accessibilityLabel={x.title}>
                        {x.poster_path
                          ? <Image source={{uri:`https://image.tmdb.org/t/p/w185${x.poster_path}`}} style={s.profilePoster} />
                          : <View style={[s.profilePoster,s.posterFallback]}><Text style={s.posterText}>{x.title}</Text></View>}
                        <View style={s.progressTrack}><View style={[s.progressFill,{width: progressOf(x) + "%", backgroundColor: progressOf(x)>=100 ? "#3fae6a" : progressOf(x)>0 ? C.amber : C.slate}]} /></View>
                        <Text style={s.profileTileTitle} numberOfLines={1}>{x.title}</Text>
                      </Tap>);
                    // Fileira horizontal virtualizada: todas lado a lado,
                    // arrastável, sem montar 294 pôsteres de uma vez.
                    const Rail = ({title, data, empty, onSeeAll}) => (<>
                      <View style={s.sectionHead}>
                        <Text style={[s.h2,{marginTop:24}]}>{title} ({data.length})</Text>
                        {data.length ? (
                          <Tap onPress={onSeeAll} hitSlop={12}
                            style={{paddingVertical:8,paddingLeft:16}}>
                            <Text style={[s.amber,{fontSize:13}]}>
                              {expandRow===title ? "Mostrar menos" : `Ver tudo (${data.length}) ›`}
                            </Text>
                          </Tap>) : null}
                      </View>
                      {data.length===0 ? <Text style={s.body}>{empty}</Text>
                        : expandRow===title ? (
                          <View style={[s.row,{justifyContent:"flex-start"}]}>
                            {data.slice(0,90).map(x=>(
                              <PosterCard key={title+"all"+x.id} x={x} />))}
                          </View>
                        ) : (
                          <RailFade><FlatList horizontal data={data}
                            keyExtractor={(x)=>title+x.media_type+x.id}
                            showsHorizontalScrollIndicator={false}
                            initialNumToRender={6} maxToRenderPerBatch={6}
                            windowSize={5} removeClippedSubviews
                            renderItem={({item})=><PosterCard x={item} />} /></RailFade>
                        )}
                    </>);
                    return (<>
                      <Rail title="Minhas Séries" data={seriesSorted}
                        empty="Nenhuma série ainda. Salve, assista ou favorite uma série e ela aparece aqui."
                        onSeeAll={() => { setSeriesQuery(""); setSeriesPageOpen(true);
                          loadCalendar(); loadTitleMeta(); }} />
                      <Text style={[s.sub,{marginTop:2}]}>
                        Visto por último ↓ · arraste para o lado</Text>
                      <Rail title="Séries favoritas" data={favSeries}
                        empty="Toque em ☆ Favoritar numa série para ela ficar fixada aqui."
                        onSeeAll={()=>setExpandRow(expandRow==="Séries favoritas"?null:"Séries favoritas")} />
                      <Rail title="Meus filmes" data={filmsSorted}
                        empty="Nenhum filme ainda. Salve, assista ou favorite um filme e ele aparece aqui."
                        onSeeAll={() => { setFilmsQuery(""); setFilmsPageOpen(true);
                          loadTitleMeta(); }} />
                      <Rail title="Filmes favoritos" data={favFilms}
                        empty="Toque em ☆ Favoritar num filme para ele ficar fixado aqui."
                        onSeeAll={()=>setExpandRow(expandRow==="Filmes favoritos"?null:"Filmes favoritos")} />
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
                      : library.filter(x=>myState[x.media_type+"-"+x.id]?.watched).slice(0,60).map(x=>(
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
                      : topRated.slice(0,60).map(x=>(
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
                ? <Text style={s.body}>Nenhuma lista ainda. Crie a primeira abaixo — você escolhe se fica pública no Social ou privada.</Text>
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
                          deleteListServer(l);
                        }}]);
                  }}><Text style={s.sub}>🗑 Excluir</Text></Tap>
                </View>
                <View style={[s.row,{alignItems:"center"}]}>
                  <Text style={s.sub}>{(l.items||[]).length} títulos · {l.is_public===false ? "lista privada (só você vê)" : "lista pública no Social"} · toque num título para abrir, ✕ para tirar</Text>
                  <Tap style={[s.genreChip,{marginRight:0}]} onPress={async()=>{
                    const next=lists.map((y,k)=>k===i?{...y,is_public:y.is_public===false}:y);
                    setLists(next);
                    await AsyncStorage.setItem("binge_lists",JSON.stringify(next));
                    pushLists(next);
                  }}><Text style={s.chipText}>{l.is_public===false ? "Tornar pública" : "Tornar privada"}</Text></Tap>
                </View>
                {(l.items||[]).slice(0,60).map((x,j)=>(
                  <View key={j} style={[s.row,{alignItems:"center",flexWrap:"nowrap"}]}>
                    <Tap style={{flex:1}} onPress={()=>openDetail(x)}>
                      <Text style={s.body}>• {x.title}</Text></Tap>
                    <Tap onPress={async()=>{
                      const next=lists.map((y,k)=>k===i?{...y,items:(y.items||[]).filter((_,m)=>m!==j)}:y);
                      setLists(next);
                      await AsyncStorage.setItem("binge_lists",JSON.stringify(next));
                      removeListItemServer(l, x);
                    }}><Text style={s.sub}>✕</Text></Tap>
                  </View>))}
                {(l.items||[]).length>60
                  ? <Text style={s.sub}>Mostrando 60 de {(l.items||[]).length} títulos.</Text> : null}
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
                <Tap style={[s.bigGhost, syncBusy && { opacity: 0.5 }]}
                  disabled={syncBusy} accessibilityRole="button"
                  accessibilityLabel="Sincronizar tudo"
                  accessibilityState={{ disabled: syncBusy, busy: syncBusy }}
                  onPress={() => syncAll(session)}>
                  <BusyMark busy={syncBusy} />
                  <Text style={s.bigGhostText}>{syncBusy ? "Sincronizando…" : "Sincronizar tudo"}</Text>
                  <Text style={s.amber}>↻</Text>
                </Tap>
                <Tap style={s.bigGhost} onPress={signOut}>
                  <Text style={s.bigGhostText}>Sair da conta</Text><Text style={s.amber}>→</Text>
                </Tap>
                <HoldToConfirm style={s.bigGhost}
                  textStyle={[s.bigGhostText,{color:"#e07a5f"}]}
                  label="Segure para excluir minha conta" rightText="segurar ›"
                  onConfirm={deleteAccount} />
              </>) : (<>
                <Text style={s.body}>Você está explorando sem conta. Entre para sincronizar sua lista, avaliações e comentários.</Text>
                <Tap style={s.bigPrimary} onPress={() => setShowLogin(true)}>
                  <Text style={s.bigPrimaryText}>Entrar / Criar conta</Text>
                </Tap>
              </>)}
              {syncStatus ? <Text style={s.sub}>{syncStatus}</Text> : null}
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
            ? [["Todos",null],["Ação",10759],["Comédia",35],["Drama",18],["Mistério",9648],["Ficção",10765],["Animação",16]]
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
                    showToast("Sem conexão", "Não consegui carregar esse gênero agora.");
                } finally { if (seq === searchSeqRef.current) setLoading(false); }
              }}><Text style={s.chipText}>{label}</Text></Tap>))}
        </ScrollView>
      )}
      {tab === "Buscar" && discoverType !== "users" && !query && !genreFilter && (
        <ScrollView contentContainerStyle={[s.pad,{paddingTop:6}]}
          decelerationRate="normal" scrollEventThrottle={16} onScroll={handleMainScroll}
          showsVerticalScrollIndicator={false}>
          <View style={[s.sectionHead,{marginTop:14,marginBottom:6}]}>
            <Text style={[s.h2,{marginTop:0,marginBottom:0}]}>Listas prontas para você</Text>
          </View>
          <Text style={[s.sub,{textAlign:"center"}]}>
            Coleções montadas do catálogo — arraste para o lado e toque para abrir.
          </Text>
          <RailFade><ScrollView horizontal showsHorizontalScrollIndicator={false}
            decelerationRate="fast" snapToInterval={202}
            contentContainerStyle={{paddingBottom:6}}>
            {CURATED_LISTS.map((list) => (
              <Tap key={list.id} onPress={() => openCuratedList(list)}
                accessibilityLabel={`Abrir lista ${list.title}`}
                style={{width:190,height:128,marginRight:12,borderRadius:C.layout.radius,
                  overflow:"hidden",backgroundColor:list.color,
                  borderColor:C.border,borderWidth:1}}>
                {curatedPreviews[list.id]
                  ? <PosterImage uri={`https://image.tmdb.org/t/p/w500${curatedPreviews[list.id]}`}
                      title={list.title}
                      style={{position:"absolute",top:0,left:0,right:0,bottom:0,opacity:0.55}} />
                  : null}
                <View style={{flex:1,justifyContent:"flex-end",padding:14,gap:3,
                  backgroundColor:"rgba(0,0,0,0.38)"}}>
                  <Text style={{fontSize:24}}>{list.emoji}</Text>
                  <Text style={{color:"#fff",fontSize:16,fontWeight:"900"}} numberOfLines={2}>
                    {list.title}</Text>
                  <Text style={{color:"rgba(255,255,255,0.85)",fontSize:13}} numberOfLines={2}>
                    {list.subtitle}</Text>
                  <Text style={{color:C.amberLight,fontSize:13,fontWeight:"800"}}>
                    Ver lista ›</Text>
                </View>
              </Tap>))}
          </ScrollView></RailFade>
          {sections.map((sec) => (
            <View key={sec.title} style={{marginBottom:30}}>
              <View style={[s.sectionHead,{marginTop:14,marginBottom:16}]}>
                <Text style={[s.h2,{marginTop:0,marginBottom:0}]}>{sec.title}</Text>
                <Tap onPress={() => setSectionPage(sec)} hitSlop={12}
                  style={{paddingVertical:8,paddingLeft:16}}
                  accessibilityLabel={`Ver todos: ${sec.title}`}>
                  <Text style={[s.amber,{fontSize:13}]}>Ver todos ›</Text>
                </Tap>
              </View>
              <RailFade><ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {sec.items.map((x) => (
                  <Tap key={sec.title+x.id} style={s.castCard} onPress={() => openDetail(x)}>
                    {x.poster_path
                      ? <Image source={{ uri: `https://image.tmdb.org/t/p/w185${x.poster_path}` }} style={s.castPhoto} />
                      : <View style={[s.castPhoto, s.posterFallback]}><Text style={s.posterText}>{displayTitle(x)}</Text></View>}
                    <Text style={s.tileTitle} numberOfLines={2}>{displayTitle(x)}</Text>
                    <Text style={s.amber}>★ {(x.vote_average||0).toFixed(1)}</Text>
                  </Tap>))}
              </ScrollView></RailFade>
            </View>))}
          <Text style={s.h2}>🍅 Rotten Tomatoes</Text>
          <View style={s.card}>
            <Text style={s.body}>
              A pontuação da crítica do Rotten Tomatoes não tem fonte gratuita
              confiável para embutir no app — então não inventamos número.
              Toque para ver os mais populares direto no RT (a lista da crítica fica lá dentro);
              na página de cada título há o atalho para a nota dele lá.
            </Text>
            <Tap style={s.bigGhost} onPress={() => Linking.openURL(
              discoverType === "tv"
                ? "https://www.rottentomatoes.com/browse/tv_series_browse/sort:popular"
                : "https://www.rottentomatoes.com/browse/movies_in_theaters/sort:popular")}>
              <Text style={s.bigGhostText}>Mais populares no Rotten Tomatoes</Text>
              <Text style={s.amber}>🍅 ↗</Text>
            </Tap>
          </View>
          {trailers.length ? (<>
            <Text style={s.h2}>Trailers populares</Text>
            <Text style={[s.sub,{textAlign:"center"}]}>Estreias e lançamentos atuais, trailer oficial</Text>
            <RailFade><ScrollView horizontal showsHorizontalScrollIndicator={false}
              decelerationRate="fast" snapToInterval={292}>
              {trailers.map(({ item, key, label }) => (
                <Tap key={"tr"+item.id} style={{width:280,marginRight:12}}
                  onPress={() => Linking.openURL(`https://www.youtube.com/watch?v=${key}`)}
                  accessibilityLabel={`Assistir ao trailer de ${displayTitle(item)}`}>
                  <View>
                    <Image source={{ uri: `https://image.tmdb.org/t/p/w780${item.backdrop_path}` }}
                      style={{width:280,height:158,borderRadius:24,backgroundColor:C.petrol,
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
            </ScrollView></RailFade>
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
                      style={{width:104,height:64,borderRadius:concentric(C.layout.radius,SPACE.s),backgroundColor:C.petrol}} />
                  : <View style={[s.libraryIcon,{width:104,height:64,borderRadius:concentric(C.layout.radius,SPACE.s)}]}>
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
        const normQ = foldText;
        const isExact = (x) => !!query && [x.title, x.name, x.original_title, x.original_name]
          .some((t) => normQ(t) === normQ(cleanSearchQuery(query)));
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
                : <View style={[s.poster, exact && s.posterExact, s.posterFallback]}><Text style={s.posterText}>{title}</Text></View>}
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
          decelerationRate="normal" scrollEventThrottle={16} onScroll={handleMainScroll}
          showsVerticalScrollIndicator={false} keyboardShouldPersistTaps="handled">
          {items.length === 0
            ? (loading
              ? <SkeletonPosters count={9} />
              : <Text style={[s.body,{textAlign:"center"}]}>{userMsg
                  ? userMsg
                  : query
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
          decelerationRate="normal" scrollEventThrottle={16} onScroll={handleMainScroll}
          showsVerticalScrollIndicator={false}
          keyboardShouldPersistTaps="handled">
          {(() => {
            const searching = query.trim().length >= 2;
            const rows = searching ? (userResults || []) :
              people.filter((u) => !blocked.includes(u.id) && !reported.includes("profile:" + u.id));
            return (<>
              <Text style={s.h2}>{searching ? "Usuários encontrados" : "Cinéfilos no Binge Theory"}</Text>
              {!searching
                ? <Text style={s.sub}>Procure pelo nome ou @ para seguir e ver o perfil, nível, listas e atividade.</Text>
                : null}
              {loading && searching
                ? <SkeletonRows count={5} thumbW={48} thumbH={48}
                    thumbRadius={24} />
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
              ? <CurtainImage uri={`https://image.tmdb.org/t/p/w780${episodeDetail.ep.still_path}`} style={s.backdrop} />
              : null}
            <View style={{padding:16,paddingTop:16,gap:8}}>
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
                  const epNetworks =
                    releasedInfoRef.current[episodeDetail.series.id]?.networks;
                  if (!patch._force &&
                      (patch.watched || patch.rating || patch.feeling || patch.favChar || patch.rewatch) &&
                      !episodeAirReleased(episodeDetail.ep.air_date,
                        epNetworks, todayLocal())) {
                    if (patch.watched && episodeDetail.ep.air_date &&
                        episodeDetail.ep.air_date <=
                          addDaysISO(todayLocal(), 7)) {
                      Alert.alert("Ainda não lançou?",
                        `O catálogo diz que estreia em ${episodeDetail.ep.air_date.split("-").reverse().join("/")}, mas streaming às vezes antecipa e a data atrasa. Se já lançou para você, pode marcar.`,
                        [{text:"Cancelar",style:"cancel"},
                         {text:"Já lançou, marcar",
                          onPress:()=>save({...patch, _force:true})}]);
                    } else {
                      showToast("Ainda não lançou",
                        episodeDetail.ep.air_date
                          ? `Este episódio estreia em ${episodeDetail.ep.air_date.split("-").reverse().join("/")}.`
                          : "Este episódio ainda não tem data de estreia.");
                    }
                    return;
                  }
                  delete patch._force;
                  const base=myStateRef.current;
                  const sk="tv-"+episodeDetail.series.id;
                  const next={...base,[eid]:{...(base[eid]||{}),...patch,
                    runtime:episodeDetail.ep.runtime||st.runtime||45},
                    [sk]:{...(base[sk]||{}),tracked:true,
                      meta:{id:episodeDetail.series.id,media_type:"tv",
                        title:episodeDetail.series.title,
                        poster_path:episodeDetail.series.poster_path,
                        vote_average:0}}};
                  commitState(next,[eid,sk]);
                  updateNextEpisode(episodeDetail.series.id,null);
                  // Pico-Fim: marcar assistido aqui também fecha
                  // temporada/série. Nota/sentimento/voto que marcam
                  // junto não disparam (só o toque explícito).
                  if (patch.watched === true && !st.watched) {
                    const infoE = normalizeReleasedInfo(
                      releasedInfoRef.current[episodeDetail.series.id],
                      todayLocal());
                    const countsE = seasonCountsFor(
                      episodeDetail.series.id) || {};
                    maybeCelebrateEpisode({
                      newlyMarked: 1,
                      season: episodeDetail.ep.season_number,
                      seasonTotal: countsE[episodeDetail.ep.season_number] || 0,
                      seasonWatchedBefore: seasonWatchedCount(base,
                        episodeDetail.series.id,
                        episodeDetail.ep.season_number),
                      seasonWatchedAfter: seasonWatchedCount(next,
                        episodeDetail.series.id,
                        episodeDetail.ep.season_number),
                      releasedTotal: infoE?.releasedCount || 0,
                      watchedBefore: watchedEpisodeCount(
                        episodeDetail.series.id),
                      watchedAfter: watchedEpisodeCount(
                        episodeDetail.series.id) + 1,
                      status: infoE?.status,
                      item: { id: episodeDetail.series.id,
                        media_type: "tv",
                        title: episodeDetail.series.title,
                        poster_path: episodeDetail.series.poster_path,
                        backdrop_path: episodeDetail.ep.still_path,
                        vote_average: 0 } });
                  }
                  if (patch.watched !== undefined)
                    ensureSeriesReleasedInfo(episodeDetail.series.id);
                  if (patch.watched && !st.watched) postActivity("watched",
                    { id: episodeDetail.series.id, media_type: "tv",
                      title: episodeDetail.series.title,
                      poster_path: episodeDetail.series.poster_path },
                    { season: episodeDetail.ep.season_number,
                      episode: episodeDetail.ep.episode_number,
                      ep_name: episodeDetail.ep.name || "" }); };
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
                        <Text style={{fontSize:28,color:(st.rating||0)>=n?C.amber:C.muted}}>♥</Text>
                      </Tap>))}
                  </View>
                  <Text style={s.h2}>Como isso fez você se sentir?</Text>
                  <View style={s.row}>
                    {[["😍","Adorei"],["😂","Divertido"],["😱","Chocado"],["😢","Triste"],["😨","Com medo"],["🤔","Reflexivo"],["😡","Com raiva"],["🥱","Entediado"]].map(([f,label])=>(
                      <Tap key={label} style={[s.genreChip,st.feeling===f&&s.pillOn]} onPress={()=>save({feeling:f})}>
                        <Text style={s.actionText}>{f} {label}</Text></Tap>))}
                  </View>
                  {st.watched ? (
                    <View style={[s.row, { alignItems: "center",
                        flexWrap: "nowrap", justifyContent: "space-between",
                        marginTop: SPACE.xs }]}>
                      <Text style={[s.body, { flex: 1, fontWeight: "800" }]}>
                        🔁 Reassistido{st.rewatch ? ` · ${st.rewatch}×` : ""}
                      </Text>
                      <Stepper value={st.rewatch || 0} min={0} max={999}
                        accessibilityLabel="Vezes reassistido"
                        onChange={(v) => save({ rewatch: v })}
                        display={(
                          <Text style={{ minWidth: 40, textAlign: "center",
                            color: C.bone, fontSize: TYPE.m,
                            fontWeight: "900" }}>{st.rewatch || 0}</Text>)} />
                    </View>) : null}
                  <Text style={s.h2}>Personagem favorito do episódio</Text>
                  {epCast.length === 0
                    ? <Text style={s.body}>Carregando o elenco para você votar…</Text>
                    : <RailFade><ScrollView horizontal showsHorizontalScrollIndicator={false}>
                        {epCast.map((c) => {
                          const chosen = st.favChar?.id === c.id;
                          return (
                            <Tap key={c.id} style={[s.castCard, chosen && s.actionOn]}
                              accessibilityLabel={`Votar em ${c.character || c.name}`}
                              onPress={() => save({ favChar: chosen ? null : c, watched: true })}>
                              <PosterImage
                                uri={c.profile_path ? `https://image.tmdb.org/t/p/w185${c.profile_path}` : null}
                                title={c.character || c.name} style={s.castPhoto} />
                              <Text style={s.tileTitle} numberOfLines={1}>
                                {chosen ? "★ " : ""}{c.character || c.name}</Text>
                              <Text style={s.sub} numberOfLines={1}>{c.name}</Text>
                            </Tap>);
                        })}
                      </ScrollView></RailFade>}
                  {st.favChar ? <Text style={s.sub}>
                    Seu voto: ★ {st.favChar.character || st.favChar.name} — toque de novo para tirar.</Text> : null}
                  <Text style={s.h2}>Comentários do episódio ({epComments.length})</Text>
                  {epComments.length===0
                    ? <Text style={s.body}>Ninguém comentou este episódio ainda. Seja o primeiro — sem spoiler, ou marque o aviso.</Text>
                    : epComments.filter(c=>!blocked.includes(c.user_id) && !reported.includes("comment:"+c.id)).map((c,i)=>(
                      <View key={i} style={s.libraryRow}>
                        <View style={{flex:1}}>
                          {c.spoiler && prefs.hideSpoilers && !revealedEp[c.id || i]
                            ? <Text style={s.amber} onPress={()=>setRevealedEp({...revealedEp,[c.id || i]:true})}>⚠️ Spoiler — toque para revelar</Text>
                            : /^https?:\/\/\S+\.(gif|png|jpe?g|webp)/i.test(c.body || "")
                              ? <Image source={{uri:c.body}} style={s.commentImage} />
                              : <Text style={s.body}>{c.body}</Text>}
                          {c.id && c.user_id === session?.user?.id ? (
                            <Tap onPress={async()=>{
                              const prevComments = epComments;
                              setEpComments(epComments.filter((x)=>x.id!==c.id));
                              try {
                                const r = await fetch(`${sbUrl}/rest/v1/comments?id=eq.${c.id}&user_id=eq.${session.user.id}`,
                                  {method:"DELETE",headers:{apikey:sbKey,
                                    Authorization:`Bearer ${session.access_token}`,
                                    Prefer:"return=representation"}});
                                const rows = r.ok ? await r.json().catch(() => null) : null;
                                if (!r.ok || !Array.isArray(rows) || !rows.length)
                                  throw new Error("delete");
                              } catch (e) {
                                setEpComments(prevComments);
                                Alert.alert("Não consegui apagar",
                                  "O servidor não confirmou a exclusão (pode faltar rodar o SQL de correções no Supabase).");
                              }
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
                    placeholderTextColor={C.muted} value={epComment} onChangeText={setEpComment} />
                  <View style={[s.row,{flexWrap:"nowrap"}]}>
                    <Tap style={[s.smallBtn,!epSpoilerOn&&s.actionOn]} onPress={()=>setEpSpoilerOn(false)}>
                      <Text style={s.smallBtnText}>Sem spoiler</Text></Tap>
                    <Tap style={[s.smallBtn,epSpoilerOn&&s.actionOn]} onPress={()=>setEpSpoilerOn(true)}>
                      <Text style={s.smallBtnText}>⚠️ Com spoiler</Text></Tap>
                  </View>
                  <Tap style={[s.bigPrimary,{marginTop:10,marginBottom:24}]} onPress={async()=>{
                      const body=epComment.trim();
                      if(!body || commentBusyRef.current) return;
                      if (hasOffensiveWord(body)) {
                        showToast("Comentário bloqueado",
                          "Seu comentário contém palavras ofensivas e não foi publicado. Edite e tente de novo.");
                        return;
                      }
                      if(!session?.access_token){
                        showToast("Entre na sua conta",
                          "Comentário de episódio aparece para a comunidade com conta logada.");
                        return;
                      }
                      commentBusyRef.current = true;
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
                        showToast("Não consegui publicar","O servidor não confirmou o comentário.");
                      } finally { commentBusyRef.current = false; }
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
                ? <CurtainImage uri={`https://image.tmdb.org/t/p/w780${collectionDetail.backdrop_path}`} style={s.hero} />
                : collectionDetail.poster_path
                  ? <Image source={{uri:`https://image.tmdb.org/t/p/w342${collectionDetail.poster_path}`}} style={[s.castPhoto,{alignSelf:"center"}]} /> : null}
              <Text style={[s.h1,{textAlign:"center"}]}>{collectionDetail.name}</Text>
              {collectionDetail.loading
                ? <><SkeletonPosters count={6} />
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
                            style={{width:44,height:66,borderRadius:concentric(C.layout.radius,SPACE.s)}} />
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
            : <RailFade><ScrollView horizontal showsHorizontalScrollIndicator={false}>
                {data.slice(0, 30).map((x) => (
                  <Tap key={title + x.id} style={s.posterCard}
                    onPress={() => openDetail(x)}>
                    {x.poster_path
                      ? <Image source={{ uri: `https://image.tmdb.org/t/p/w342${x.poster_path}` }}
                          style={s.posterBig} />
                      : <View style={[s.posterBig, s.posterFallback]}>
                          <Text style={s.posterText}>{x.title}</Text></View>}
                    <Text style={s.tileTitle} numberOfLines={1}>{x.title}</Text>
                  </Tap>))}
              </ScrollView></RailFade>}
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
                  style={{ width: "100%", height: 230, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }} />
              : <View style={{ width: "100%", height: 150, backgroundColor: C.slate, borderBottomLeftRadius: 28, borderBottomRightRadius: 28 }} />}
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
                      <Text style={{ color: C.amberLight, fontSize: 16, fontWeight: "900" }}>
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
                      <Text style={{ fontSize: 28 }}>🏆</Text>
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
                      <Text style={s.statNum}>{typeof n==="number"?n.toLocaleString("pt-BR"):n}</Text><Text style={s.sub}>{label}</Text>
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
                            style={{ width: 44, height: 66, borderRadius: concentric(C.layout.radius, SPACE.s) }} />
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
                            style={{ width: 44, height: 66, borderRadius: concentric(C.layout.radius, SPACE.s) }} />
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
      {renderDataTools()}
      {renderFilterResults()}
      {renderFilterSheet()}
      {renderShareCard()}
      {renderAchievements()}
      {renderSeriesPage()}
      {renderFilmsPage()}
      {renderSeal()}
      {renderAchBanner()}
      {renderCelebration()}
      {dockSheetNode}
      <Animated.View style={[s.dockWrap, {
        transform: [
          { scale: dockAnim.interpolate(
            { inputRange: [0, 1], outputRange: [1, 0.92] }) },
          { translateY: dockAnim.interpolate(
            { inputRange: [0, 1], outputRange: [0, 8] }) },
        ] }]}
        onLayout={(e) => {
          const w = e.nativeEvent.layout.width;
          if (Math.abs(w - dockW) > 0.5) setDockW(w);
        }}>
        <Glass style={s.tabbar} intensity={65}>
          {dockW > 0 && (() => {
            // Pílula atrás dos ícones, sem capturar toque: largura
            // de uma aba, transform amostrado das bordas puras.
            const tabW = (dockW - SPACE.xs * 2) / TABS.length;
            const ps = [0, 0.125, 0.25, 0.375, 0.5, 0.625, 0.75,
              0.875, 1];
            const trs = ps.map((p) => {
              const [a, b] = dockHighlightEdges(dockHlTrans.fromA,
                dockHlTrans.fromB, dockHlTrans.to, p);
              return dockHighlightTransform(a, b, tabW);
            });
            return (
              <Animated.View pointerEvents="none"
                style={[s.dockHighlight, { width: tabW, transform: [
                  { translateX: dockHlAnim.interpolate({
                    inputRange: ps,
                    outputRange: trs.map((x) => x.translateX) }) },
                  { scaleX: dockHlAnim.interpolate({
                    inputRange: ps,
                    outputRange: trs.map((x) => x.scaleX) }) },
                ] }]} />);
          })()}
          {TABS.map((t) => (
            <Tap key={t} style={s.tab}
              onPress={() => {
                // Long-press não troca de aba: ignora o release dele.
                if (Date.now() - dockLongPressAtRef.current < 700) return;
                goTab(t);
              }}
              onLongPress={() => {
                dockLongPressAtRef.current = Date.now();
                setDockShrunk(false);
                setDockSheet(t);
              }}
              delayLongPress={350}
              accessibilityLabel={t}
              accessibilityHint="Segure para atalhos">
              <Animated.View style={tab === t
                ? { transform: [{ scale: dockIconAnim }] } : null}>
                {Platform.OS === "ios" && SymbolView ? <SymbolView name={{ "Hoje": "house.fill", "Buscar": "magnifyingglass",
                     "Premiações": "star.fill", "Social": "person.2.fill", "Perfil": "person.crop.circle.fill" }[t]}
                     size={30} tintColor={tab === t ? "#ffffff" : "rgba(255,255,255,0.55)"} /> :
                <Text style={[s.tabIcon, tab === t && s.tabIconOn]}>
                  {{ "Hoje": "⌂", "Buscar": "⌕",
                     "Premiações": "★", "Social": "◎", "Perfil": "◉" }[t]}
                </Text>}
              </Animated.View>
              <Animated.View style={{ opacity: dockAnim.interpolate(
                { inputRange: [0, 1], outputRange: [1, 0] }) }}>
              </Animated.View>
            </Tap>
          ))}
        </Glass>
      </Animated.View>
      {toastNode}
    </SafeAreaView>
  );
}

function makeStyles(C) { const L = C.layout || { radius: 24, chip: 999,
  button: 999, dock: 999, poster: 16, pad: 16, gap: 32 };
  const R = radiusTokens(L);
  // Vidro em camadas: translúcido sobre o glow/backdrop, borda
  // luminosa do tema e sombra — substitui o cartão opaco.
  const glassCard = { backgroundColor: C.glass, borderColor: C.glassBorder,
    borderWidth: 1, shadowColor: "#000", shadowOpacity: 0.35,
    shadowRadius: 16, shadowOffset: { width: 0, height: 8 }, elevation: 6 };
  return StyleSheet.create({
  root: { flex: 1, backgroundColor: C.coal },
  glow: { position: "absolute", top: -140, right: -90, width: 320, height: 320,
    borderRadius: 160, backgroundColor: C.glow },
  glassRound: { width: 46, height: 46, borderRadius: 23,
    alignItems: "center", justifyContent: "center",
    shadowColor: "#000", shadowOpacity: 0.35, shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 }, elevation: 6 },
  detailTopBar: { position: "absolute", top: 56, left: 16, right: 16,
    flexDirection: "row", alignItems: "center", zIndex: 40 },
  pad: { padding: L.pad, paddingBottom: 128 },
  brand: { color: C.amber, fontSize: TYPE.s, fontWeight: "800", letterSpacing: 1.6, textTransform: "uppercase" },
  h1: { color: C.bone, fontSize: TYPE.l, lineHeight: 32, fontWeight: "900", marginVertical: SPACE.xs, letterSpacing: 0.2 },
  h2: { color: C.bone, fontSize: TYPE.m, lineHeight: 24, fontWeight: "900", marginTop: L.gap, marginBottom: SPACE.s, paddingLeft: SPACE.xs, borderLeftWidth: 4, borderLeftColor: C.amber, letterSpacing: 0.3 },
  sub: { color: C.muted, fontSize: TYPE.s, lineHeight: 16, marginBottom: SPACE.s },
  body: { color: C.bone, fontSize: TYPE.s, lineHeight: 24, marginVertical: SPACE.xs },
  amber: { color: C.amber, fontSize: TYPE.s, lineHeight: 16, fontWeight: "800" },
  // Zeigarnik gentil: microtexto discreto, muted, sem urgência.
  closingHint: { color: C.muted, fontSize: TYPE.s, lineHeight: 16, marginTop: SPACE.xs },
  search: {
    backgroundColor: C.card, borderColor: C.borderAccent, borderWidth: 1,
    borderRadius: L.button, color: C.bone, fontSize: TYPE.m, minHeight: 56,
    paddingHorizontal: SPACE.m, marginVertical: SPACE.xs,
  },
  searchWrap: { flexDirection: "row", alignItems: "center", gap: SPACE.xs,
    borderRadius: L.button, minHeight: 56, paddingHorizontal: SPACE.s, marginVertical: SPACE.xs,
    shadowColor: "#000", shadowOpacity: 0.3, shadowRadius: 14,
    shadowOffset: { width: 0, height: 5 }, elevation: 5 },
  searchIcon: { fontSize: TYPE.m },
  input: { backgroundColor: C.card, borderColor: C.borderAccent, borderWidth: 1,
    borderRadius: R.card, color: C.bone, fontSize: TYPE.m, minHeight: 56,
    paddingHorizontal: SPACE.s, paddingVertical: SPACE.s, marginVertical: SPACE.xs },
  searchInput: { flex: 1, color: C.bone, fontSize: TYPE.m, minHeight: 56,
    paddingVertical: 0 },
  searchClearBtn: { width: 34, height: 34, borderRadius: 17,
    backgroundColor: C.actionOn, borderColor: C.borderAccent, borderWidth: 1,
    alignItems: "center", justifyContent: "center" },
  searchClear: { color: C.bone, fontSize: TYPE.m, fontWeight: "900", lineHeight: 16 },
  grid: { paddingHorizontal: SPACE.s, paddingBottom: 128 },
  resultsGrid: { flexDirection: "row", flexWrap: "wrap" },
  tileExact: { borderColor: C.amber, borderWidth: 1.5, borderRadius: R.card,
    padding: SPACE.xs, backgroundColor: C.actionOn },
  exactBadge: { color: C.amberLight, fontSize: TYPE.s, fontWeight: "900",
    marginTop: SPACE.xs, letterSpacing: 0.3 },
  tile: { width: "31%", margin: "1.1%" },
  poster: { width: "100%", height: 150, borderRadius: L.poster, backgroundColor: C.petrol, borderColor: C.border, borderWidth: 1 },
  posterExact: { borderRadius: R.innerTight },
  posterFallback: { justifyContent: "flex-end", padding: SPACE.xs },
  posterText: { color: C.bone, fontSize: TYPE.s, fontWeight: "800" },
  tileTitle: { color: C.bone, fontSize: TYPE.s, lineHeight: 16, fontWeight: "800", marginTop: SPACE.xs },
  hero: { height: 272, marginHorizontal: -L.pad, marginTop: -SPACE.s, marginBottom: SPACE.s, borderBottomLeftRadius: R.card, borderBottomRightRadius: R.card, backgroundColor: C.petrol },
  row: { flexDirection: "row", flexWrap: "wrap", gap: SPACE.xs },
  pill: {
    color: C.bone, backgroundColor: C.card,
    borderColor: C.border, borderWidth: 1,
    borderRadius: L.chip, paddingHorizontal: SPACE.s, paddingVertical: SPACE.xs, overflow: "hidden",
    fontWeight: "800", fontSize: TYPE.s,
  },
  bigPrimary: {
    backgroundColor: C.amber, borderRadius: L.button, minHeight: 56,
    alignItems: "center", justifyContent: "center", marginTop: SPACE.m, paddingHorizontal: SPACE.m,
  },
  bigPrimaryText: { color: C.onAmber, fontSize: TYPE.m, fontWeight: "900" },
  bigGhost: {
    backgroundColor: C.card,
    borderColor: C.border, borderWidth: 1, borderRadius: L.button,
    shadowColor: "#000", shadowOpacity: 0.25, shadowRadius: 12,
    shadowOffset: { width: 0, height: 4 }, elevation: 4,
    minHeight: 56, flexDirection: "row", alignItems: "center", justifyContent: "space-between",
    paddingHorizontal: SPACE.m, marginVertical: SPACE.xs,
  },
  bigGhostText: { color: C.bone, fontSize: TYPE.m, lineHeight: 24, fontWeight: "800", flex: 1 },
  // Login Cinema Vivo: arte full-bleed + véu escuro + glow âmbar
  // ambiente; ações em vidro sobre a arte, grade de 8, 13/16/28.
  loginBackdrop: { position: "absolute", top: 0, left: 0, right: 0,
    bottom: 0, backgroundColor: C.petrol },
  loginVeil: { position: "absolute", top: 0, left: 0, right: 0,
    bottom: 0, backgroundColor: "rgba(5,4,2,0.62)" },
  loginAmbient: { position: "absolute", top: -120, left: -80,
    width: 320, height: 320, borderRadius: 160 },
  loginScroll: { flexGrow: 1, justifyContent: "flex-end",
    paddingHorizontal: SPACE.m, paddingTop: SPACE.xl,
    paddingBottom: SPACE.l, gap: SPACE.s },
  loginMark: { width: 56, height: 56, borderRadius: 16,
    alignItems: "center", justifyContent: "center",
    backgroundColor: C.amber, shadowColor: "#000",
    shadowOpacity: 0.45, shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 }, elevation: 8 },
  loginMarkCut: { color: C.onAmber, fontSize: TYPE.l, fontWeight: "900",
    lineHeight: 32 },
  loginTitle: { color: "#fff8ea", fontSize: TYPE.l, lineHeight: 32,
    fontWeight: "900", letterSpacing: 0.2 },
  loginTagline: { color: "#e8dcc4", fontSize: TYPE.m, lineHeight: 24,
    fontWeight: "700" },
  loginActions: { gap: SPACE.s, marginTop: SPACE.s },
  loginSocialBtn: { ...glassCard, minHeight: 56, borderRadius: 999,
    alignItems: "center", justifyContent: "center",
    paddingHorizontal: SPACE.m,
    backgroundColor: "rgba(20,14,8,0.55)" },
  loginSocialText: { color: "#fff8ea", fontSize: TYPE.m, lineHeight: 24,
    fontWeight: "900", textAlign: "center" },
  loginEmailBtn: { minHeight: 56, borderRadius: 999,
    alignItems: "center", justifyContent: "center",
    paddingHorizontal: SPACE.m, borderWidth: 1,
    borderColor: C.borderAccent,
    backgroundColor: "rgba(5,4,2,0.35)" },
  loginEmailText: { color: "#f2ead8", fontSize: TYPE.m, lineHeight: 24,
    fontWeight: "800", textAlign: "center" },
  loginBadge: { position: "absolute", top: -8, right: SPACE.s,
    backgroundColor: C.amber, borderRadius: 999,
    paddingHorizontal: SPACE.xs, paddingVertical: 2, zIndex: 2 },
  loginBadgeText: { color: C.onAmber, fontSize: TYPE.s, lineHeight: 16,
    fontWeight: "900" },
  loginForm: { gap: SPACE.xs },
  loginFieldError: { fontSize: TYPE.s, lineHeight: 16,
    color: "#ffb59d", marginTop: -4 },
  loginFormLinks: { flexDirection: "row", justifyContent: "space-between",
    alignItems: "center", paddingHorizontal: SPACE.xs,
    paddingVertical: SPACE.xs },
  loginLink: { color: C.amberLight, fontSize: TYPE.s, lineHeight: 16,
    fontWeight: "800" },
  loginMsg: { color: "#f2ead8", fontSize: TYPE.s, lineHeight: 16,
    textAlign: "center" },
  loginGuest: { minHeight: 48, alignItems: "center",
    justifyContent: "center" },
  loginGuestText: { color: "#d8cbb2", fontSize: TYPE.m, lineHeight: 24,
    fontWeight: "800" },
  loginLegal: { color: "#b9ab90", fontSize: TYPE.s, lineHeight: 16,
    textAlign: "center" },
  loginLegalLink: { color: C.amberLight, fontSize: TYPE.s,
    lineHeight: 16, fontWeight: "800" },
  // Celebração Pico-Fim: overlay full-bleed, cartão de vidro
  // ancorado embaixo (grade 8, raio de sheet, dentro concêntrico).
  celebrationWrap: { position: "absolute", top: 0, left: 0, right: 0,
    bottom: 0, zIndex: 95, backgroundColor: C.coal },
  celebrationBody: { flex: 1, justifyContent: "flex-end",
    paddingHorizontal: SPACE.s, paddingBottom: SPACE.l,
    paddingTop: SPACE.xl },
  celebrationCard: { ...glassCard, borderRadius: R.sheet,
    padding: SPACE.m, gap: SPACE.xs },
  celebrationEyebrow: { color: C.amberLight, fontSize: TYPE.s,
    lineHeight: 16, fontWeight: "900", letterSpacing: 1.6,
    textTransform: "uppercase" },
  celebrationTitle: { color: "#fff8ea", fontSize: TYPE.l,
    lineHeight: 32, fontWeight: "900", letterSpacing: 0.2 },
  celebrationLine: { color: "#e8dcc4", fontSize: TYPE.m,
    lineHeight: 24, fontWeight: "700" },
  celebrationAsk: { color: C.bone, fontSize: TYPE.m, lineHeight: 24,
    fontWeight: "800", marginTop: SPACE.xs },
  celebrationHearts: { flexDirection: "row", flexWrap: "wrap",
    gap: SPACE.xs, marginVertical: SPACE.xs },
  celebrationHeartBtn: { width: 48, height: 48, borderRadius: 24,
    alignItems: "center", justifyContent: "center",
    backgroundColor: C.card, borderColor: C.border, borderWidth: 1 },
  celebrationHeart: { fontSize: TYPE.l, lineHeight: 32,
    fontWeight: "900" },
  round: {
    width: 48, height: 48, borderRadius: 24,
    borderColor: C.border, borderWidth: 1,
    backgroundColor: C.card,
    alignItems: "center", justifyContent: "center",
  },
  roundText: { color: C.bone, fontSize: TYPE.m, fontWeight: "900" },
  dockWrap: { position: "absolute", bottom: SPACE.s, left: SPACE.s, right: SPACE.s,
    flexDirection: "row", alignItems: "stretch", zIndex: 30 },
  tabbar: { flex: 1, flexDirection: "row", borderRadius: L.dock, padding: SPACE.xs,
    shadowColor: "#000", shadowOpacity: 0.45, shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 }, elevation: 10 },
  tab: { flex: 1, minHeight: 52, borderRadius: R.dockInner, alignItems: "center",
    justifyContent: "center", paddingHorizontal: 0, gap: 0 },
  // Stretchy highlight: vidro/âmbar translúcido atrás da aba
  // ativa (actionOn + borda de acento contida, 10% de impacto);
  // posição/largura vêm do render, animadas por transform.
  dockHighlight: { position: "absolute", left: SPACE.xs,
    top: SPACE.xs, bottom: SPACE.xs, borderRadius: R.dockInner,
    backgroundColor: "rgba(0,0,0,0.55)", borderColor: "rgba(255,255,255,0.08)",
    borderWidth: 1 },
  tabIcon: { color: "rgba(255,255,255,0.55)", fontSize: 28, fontWeight: "800", lineHeight: 30, width: 32, height: 30, textAlign: "center" },
  tabText: { color: "rgba(255,255,255,0.55)", fontWeight: "800", fontSize: TYPE.s, lineHeight: 16 },
  tabTextOn: { color: "#ffffff" },
  tabIconOn: { color: "#ffffff" },
  // Sheet de atalhos do dock (long-press): vidro acima do dock.
  dockSheetWrap: { position: "absolute", top: 0, left: 0, right: 0,
    bottom: 0, zIndex: 35, justifyContent: "flex-end" },
  // Backdrop escuro padrão de sheet/diálogo próprio (item 6):
  // mesmo véu em todo sheet — foco no conteúdo, fundo recua.
  sheetBackdrop: { position: "absolute", top: 0, left: 0, right: 0,
    bottom: 0, backgroundColor: "rgba(0,0,0,0.45)" },
  dockSheetBackdrop: { position: "absolute", top: 0, left: 0, right: 0,
    bottom: 0, backgroundColor: "rgba(0,0,0,0.45)" },
  dockSheetCard: { marginHorizontal: SPACE.s, marginBottom: 104 },
  dockSheetGlass: { borderRadius: R.sheet, padding: SPACE.s, gap: SPACE.xs,
    shadowColor: "#000", shadowOpacity: 0.45, shadowRadius: 20,
    shadowOffset: { width: 0, height: 8 }, elevation: 10 },
  dockSheetTitle: { color: C.amberLight, fontSize: TYPE.s, lineHeight: 16,
    fontWeight: "800", letterSpacing: 1.2, textTransform: "uppercase",
    paddingHorizontal: SPACE.xs, paddingTop: SPACE.xs },
  dockSheetAction: { minHeight: 48, borderRadius: R.sheetInner, justifyContent: "center",
    paddingHorizontal: SPACE.s, backgroundColor: C.card,
    borderColor: C.border, borderWidth: 1 },
  dockSheetActionText: { color: C.bone, fontSize: TYPE.m, lineHeight: 24,
    fontWeight: "800" },
  // Título compacto do detalhe ao rolar (item 9).
  detailCompactWrap: { flex: 1, alignItems: "center",
    paddingHorizontal: SPACE.xs },
  detailCompactPill: { borderRadius: 999, paddingHorizontal: SPACE.s,
    paddingVertical: SPACE.xs, maxWidth: "100%" },
  detailCompactTitle: { color: C.bone, fontSize: TYPE.m, lineHeight: 24,
    fontWeight: "900" },
  castCard: { width: 112, marginRight: SPACE.s },
  castPhoto: { width: 112, height: 144, borderRadius: L.poster, backgroundColor: C.petrol, borderColor: C.border, borderWidth: 1 },
  actionPill: { borderColor: C.borderAccent, borderWidth: 1, borderRadius: 999,
    paddingHorizontal: SPACE.s, paddingVertical: SPACE.xs, marginTop: SPACE.s, marginRight: SPACE.xs,
    backgroundColor: C.card },
  actionOn: { backgroundColor: C.actionOn, borderColor: C.amber },
  actionText: { color: C.bone, fontWeight: "800", fontSize: TYPE.m,
    lineHeight: 24, includeFontPadding: false },
  starBtn: { width: 48, height: 48, borderRadius: 24, alignItems: "center", justifyContent: "center",
    backgroundColor: C.card, marginRight: SPACE.xs },
  star: { color: C.muted, fontSize: TYPE.l },
  starOn: { color: C.amber },
  cover: { height: 224, borderRadius: R.card, borderWidth: 1, borderColor: C.border, overflow: "hidden" },
  avatarRing: { width: 128, height: 128, borderRadius: 64, alignSelf: "center",
    marginTop: -64, backgroundColor: C.slate, borderColor: C.amber, borderWidth: 3,
    alignItems: "center", justifyContent: "center" },
  levelCard: { ...glassCard,
    borderRadius: L.radius, padding: SPACE.s, marginVertical: SPACE.xs },
  statsGrid: { flexDirection: "row", flexWrap: "wrap", marginVertical: SPACE.xs, ...glassCard, borderRadius: L.radius, paddingVertical: SPACE.s },
  statBox: { width: "33.33%", paddingVertical: SPACE.xs, paddingHorizontal: SPACE.xs, alignItems: "center", borderRightWidth: 1, borderRightColor: C.border },
  statNum: { color: C.bone, fontSize: TYPE.m, lineHeight: 24, fontWeight: "900" },
  heroNum: { color: C.amberLight, fontSize: 40, lineHeight: 48, fontWeight: "900", letterSpacing: 0.2 },
  sectionHead: { flexDirection: "row", justifyContent: "space-between", alignItems: "center" },
  profilePosterCard: { width: 96, marginRight: SPACE.s },
  profilePoster: { width: 96, height: 144, borderRadius: L.poster, backgroundColor: C.petrol, borderColor: C.border, borderWidth: 1 },
  profileTileTitle: { color: C.bone, fontWeight: "800", fontSize: TYPE.s, lineHeight: 16, marginTop: SPACE.xs },
  libraryDetailRow: { flexDirection: "row", gap: SPACE.s, alignItems: "center",
    ...glassCard, borderRadius: L.radius, padding: SPACE.s, marginVertical: SPACE.xs },
  libraryDetailPoster: { width: 56, height: 80, borderRadius: R.posterInCard,
    backgroundColor: C.petrol, borderColor: C.border, borderWidth: 1 },
  posterCard: { width: 128, marginRight: SPACE.s },
  posterBig: { width: 128, height: 188, borderRadius: L.poster, backgroundColor: C.petrol, borderColor: C.border, borderWidth: 1 },
  progressTrack: { height: 8, borderRadius: 8, backgroundColor: C.border, marginTop: SPACE.xs, overflow: "hidden" },
  progressFill: { height: 8, borderRadius: 8, backgroundColor: C.amber },
  libraryRow: { flexDirection: "row", alignItems: "center", gap: SPACE.s,
    ...glassCard, borderLeftColor: C.amber, borderLeftWidth: 4,
    borderRadius: L.radius, paddingVertical: SPACE.s, paddingHorizontal: SPACE.s, marginVertical: SPACE.xs },
  libraryIcon: { width: 46, height: 46, borderRadius: 23, backgroundColor: C.petrol,
    alignItems: "center", justifyContent: "center" },
  libraryPoster: { width: 40, height: 56, borderRadius: R.posterInCard, backgroundColor: C.petrol },
  libraryCount: { color: C.bone, fontSize: TYPE.m, fontWeight: "900" },
  shortcutIcon: { color: C.amber, fontSize: TYPE.l, lineHeight: 32, fontWeight: "800" },
  avatarPhoto: { width: 112, height: 112, borderRadius: 56 },
  commentImage: { width: "100%", height: 220, borderRadius: R.inner },
  editBtn: { backgroundColor: C.petrol, borderColor: C.amber, borderWidth: 1,
    borderRadius: 999, paddingHorizontal: SPACE.s, paddingVertical: SPACE.xs, marginLeft: SPACE.s },
  imageGrid: { flexDirection: "row", flexWrap: "wrap", gap: SPACE.xs },
  imageCell: { width: "48%" },
  imageThumb: { width: "100%", height: 104, borderRadius: R.poster, backgroundColor: C.petrol },
  episodeRow: { flexDirection: "row", alignItems: "center", gap: SPACE.s, marginVertical: SPACE.xs },
  episodeThumb: { width: 96, height: 56, borderRadius: R.poster, backgroundColor: C.petrol },
  checkBtn: { width: 44, height: 44, borderRadius: 22, borderColor: C.amber, borderWidth: 1.5, backgroundColor: "transparent",
    alignItems: "center", justifyContent: "center" },
  checkOn: { backgroundColor: C.amber, borderColor: C.amberLight },
  watchCard: { flexDirection: "row", gap: SPACE.s, alignItems: "center", marginVertical: SPACE.xs,
    borderBottomWidth: 1, borderBottomColor: C.border,
    paddingVertical: SPACE.s, position: "relative" },
  sweep: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0, borderRadius: L.radius, backgroundColor: C.amber },
  markCheck: { position: "absolute", top: SPACE.xs, right: SPACE.xs,
    alignItems: "center", justifyContent: "center" },
  markCheckText: { color: C.onAmber, backgroundColor: C.amberLight, fontSize: TYPE.m, fontWeight: "900",
    width: 32, height: 32, borderRadius: 16, textAlign: "center", lineHeight: 32, overflow: "hidden" },
  watchPoster: { width: 80, height: 120, borderRadius: R.posterInCard, backgroundColor: C.petrol, borderColor: C.border, borderWidth: 1 },
  soonCard: { width: 120, marginRight: SPACE.s },
  soonPoster: { width: 120, height: 180, borderRadius: L.poster, backgroundColor: C.petrol, borderColor: C.border, borderWidth: 1 },
  catBox: { ...glassCard, borderRadius: L.radius, padding: SPACE.s, marginVertical: SPACE.xs },
  awardThumb: { width: 48, height: 64, borderRadius: R.posterInCard, backgroundColor: C.petrol },
  pillOn: { backgroundColor: C.actionOn, borderColor: C.amber },
  genreChip: { alignSelf: "center", flexShrink: 0, minHeight: 48,
    justifyContent: "center",
    borderColor: C.border, borderWidth: 1,
    borderRadius: L.chip, paddingHorizontal: SPACE.s, paddingVertical: SPACE.xs, marginRight: SPACE.xs,
    backgroundColor: C.card },
  chipText: { color: C.bone, fontWeight: "800", fontSize: TYPE.s,
    lineHeight: 16, includeFontPadding: false },
  seasonPoster: { width: 48, height: 72, borderRadius: R.posterInCard,
    backgroundColor: C.petrol, borderColor: C.border,
    borderWidth: 1 },
  seasonCheck: { width: 48, height: 48, borderRadius: 24,
    borderColor: C.border, borderWidth: 2, backgroundColor: "transparent",
    alignItems: "center", justifyContent: "center" },
  episodeOverlay: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0,
    backgroundColor: C.coal, zIndex: 50 },
  backdrop: { height: 256, marginBottom: SPACE.s, backgroundColor: C.petrol, borderBottomLeftRadius: R.card, borderBottomRightRadius: R.card },
  shareBtn: { flex: 1, minHeight: 48, height: 48, borderRadius: 999, borderColor: C.border,
    borderWidth: 1, backgroundColor: C.card, alignItems: "center", justifyContent: "center" },
  sharePreview: { width: "100%", borderRadius: L.radius, overflow: "hidden", backgroundColor: C.slate },
  shareImg: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  shareShade: { flex: 1, justifyContent: "flex-end", padding: SPACE.s, gap: SPACE.xs,
    backgroundColor: "rgba(5,5,8,0.45)" },
  smallBtn: { flex: 1, minHeight: 48, borderRadius: L.chip,
    borderColor: C.border,
    borderWidth: 1, backgroundColor: C.card,
    alignItems: "center", justifyContent: "center",
    paddingHorizontal: SPACE.xs },
  smallBtnText: { color: C.bone, fontWeight: "800", fontSize: TYPE.s, lineHeight: 16, textAlign: "center" },
  calendarGrid: { flexDirection: "row", flexWrap: "wrap", gap: SPACE.s },
  calendarCell: { width: "30%", flexGrow: 1, maxWidth: "32%" },
  calendarPoster: { width: "100%", aspectRatio: 2/3, borderRadius: L.poster, backgroundColor: C.petrol, borderColor: C.border, borderWidth: 1 },
  card: { ...glassCard, borderRadius: L.radius, padding: SPACE.s, marginVertical: SPACE.xs },
  emptyCard: { ...glassCard, borderRadius: L.radius, padding: SPACE.m, marginVertical: SPACE.xs, alignItems: "center", gap: SPACE.xs },
  emptyBadge: { width: 56, height: 56, borderRadius: 28, borderColor: C.amber, borderWidth: 1.5,
    backgroundColor: C.actionOn, alignItems: "center", justifyContent: "center" },
  emptyBadgeText: { color: C.amberLight, fontSize: TYPE.l, lineHeight: 32, fontWeight: "900" },
  calRow: { flexDirection: "row", gap: SPACE.s, alignItems: "center", marginVertical: SPACE.xs,
    ...glassCard, borderRadius: L.radius, padding: SPACE.s },
  calPoster: { width: 56, height: 80, borderRadius: R.posterInCard, backgroundColor: C.petrol,
    borderColor: C.border, borderWidth: 1 },
  finaleBadge: { position: "absolute", top: SPACE.xs, left: SPACE.xs, backgroundColor: "#050508d9",
    borderColor: C.amber, borderWidth: 1, borderRadius: 999, paddingHorizontal: SPACE.xs, paddingVertical: 0 },
  todayHero: { height: 150, marginTop: SPACE.s, marginBottom: SPACE.s, borderRadius: R.card, overflow: "hidden", backgroundColor: C.petrol },
  todayHeroImg: { position: "absolute", top: 0, left: 0, right: 0, bottom: 0 },
  todayHeroShade: { flex: 1, justifyContent: "flex-end", padding: SPACE.m,
    backgroundColor: "rgba(5,5,8,0.42)" },
  todayHeroEyebrow: { color: C.amberLight, fontSize: TYPE.s, lineHeight: 16,
    fontWeight: "900", letterSpacing: 1.6, textTransform: "uppercase" },
  todayHeroTitle: { color: "#ffffff", fontSize: TYPE.l, lineHeight: 32,
    fontWeight: "900", marginVertical: SPACE.xs },
  todayHeroEp: { color: "#ffffff", fontSize: TYPE.m, lineHeight: 24, fontWeight: "800" },
  heroStatCard: { ...glassCard, borderRadius: L.radius, padding: SPACE.m,
    marginVertical: SPACE.xs, alignItems: "center" },
  finaleText: { color: C.amberLight, fontSize: TYPE.s, lineHeight: 16, fontWeight: "900", letterSpacing: 0.6 },
  // Toast de vidro: acima do dock, borda âmbar, fontes 16/13.
  toastWrap: { position: "absolute", bottom: 104, left: SPACE.s,
    right: SPACE.s, zIndex: 90, alignItems: "center" },
  toastCard: { borderRadius: L.radius, borderColor: C.borderAccent,
    paddingHorizontal: SPACE.s, paddingVertical: SPACE.s,
    maxWidth: 480, alignSelf: "center",
    shadowColor: "#000", shadowOpacity: 0.4, shadowRadius: 16,
    shadowOffset: { width: 0, height: 8 }, elevation: 10 },
  toastTitle: { color: C.bone, fontSize: TYPE.m, lineHeight: 24,
    fontWeight: "900", textAlign: "center" },
  toastBody: { color: C.muted, fontSize: TYPE.s, lineHeight: 16,
    textAlign: "center", marginTop: 4 },
}); }
