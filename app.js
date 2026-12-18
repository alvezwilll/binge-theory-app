// Binge Theory MVP — dados de demonstração.
// Produção: TMDB (metadados/onde assistir) + Supabase (contas/tracking/social).
const TITLES = [
  {id:"interstellar",type:"Filme",title:"Interstellar",year:2014,genres:["Ficção científica","Drama"],
   rating:8.7,runtime:"2 h 49 min",director:"Christopher Nolan",
   cast:[["Matthew McConaughey","Cooper"],["Anne Hathaway","Brand"],["Jessica Chastain","Murph"]],
   overview:"Exploradores atravessam um buraco de minhoca em busca de um novo lar para a humanidade.",
   watch:["Max","Prime Video"],hue:"linear-gradient(160deg,#2a2118,#050508)"},
  {id:"dune2",type:"Filme",title:"Dune: Parte Dois",year:2024,genres:["Ficção científica","Aventura"],
   rating:8.5,runtime:"2 h 46 min",director:"Denis Villeneuve",
   cast:[["Timothée Chalamet","Paul"],["Zendaya","Chani"],["Rebecca Ferguson","Jessica"]],
   overview:"Paul Atreides junta-se aos Fremen e enfrenta o destino de Arrakis.",
   watch:["Max","Netflix"],hue:"linear-gradient(160deg,#8c4a3c,#c9974f)"},
  {id:"oppenheimer",type:"Filme",title:"Oppenheimer",year:2023,genres:["Drama","Thriller"],
   rating:8.3,runtime:"3 h 00 min",director:"Christopher Nolan",
   cast:[["Cillian Murphy","Oppenheimer"],["Emily Blunt","Kitty"],["Robert Downey Jr.","Strauss"]],
   overview:"A criação da bomba atómica e o homem no centro dela.",
   watch:["Prime Video"],hue:"linear-gradient(160deg,#c9974f,#8c4a3c)"},
  {id:"severance",type:"Série",title:"Severance",year:2022,genres:["Ficção científica","Thriller"],
   rating:8.7,runtime:"2 temporadas",director:"Dan Erickson (criador)",
   cast:[["Adam Scott","Mark"],["Britt Lower","Helly"],["John Turturro","Irving"]],
   overview:"Funcionários separam cirurgicamente a memória do trabalho da vida pessoal.",
   watch:["Apple TV+"],hue:"linear-gradient(160deg,#8a6a3b,#141210)",
   next:{season:2,episode:4,name:"Woe's Hollow",progress:62}},
  {id:"dark",type:"Série",title:"Dark",year:2017,genres:["Ficção científica","Crime"],
   rating:8.7,runtime:"3 temporadas",director:"Baran bo Odar e Jantje Friese",
   cast:[["Louis Hofmann","Jonas"],["Lisa Vicari","Martha"],["Maja Schöne","Hannah"]],
   overview:"Um desaparecimento expõe segredos de quatro famílias ao longo de gerações.",
   watch:["Netflix"],hue:"linear-gradient(160deg,#141210,#8a6a3b)",
   next:{season:3,episode:2,name:"The Survivors",progress:84}},
  {id:"the-bear",type:"Série",title:"The Bear",year:2022,genres:["Drama","Comédia"],
   rating:8.5,runtime:"4 temporadas",director:"Christopher Storer (criador)",
   cast:[["Jeremy Allen White","Carmy"],["Ayo Edebiri","Sydney"],["Ebon Moss-Bachrach","Richie"]],
   overview:"Um chef premiado tenta salvar a sanduicheria da família em Chicago.",
   watch:["Disney+"],hue:"linear-gradient(160deg,#2a2118,#8c4a3c)",
   next:{season:4,episode:1,name:"Groundhogs",progress:40}},
  {id:"parasite",type:"Filme",title:"Parasitas",year:2019,genres:["Thriller","Drama"],
   rating:8.5,runtime:"2 h 12 min",director:"Bong Joon Ho",
   cast:[["Song Kang-ho","Ki-taek"],["Lee Sun-kyun","Dong-ik"],["Cho Yeo-jeong","Yeon-kyo"]],
   overview:"Uma família pobre infiltra-se, um a um, na casa de uma família rica.",
   watch:["Max"],hue:"linear-gradient(160deg,#8a6a3b,#c9974f)"},
  {id:"true-detective",type:"Série",title:"True Detective",year:2014,genres:["Crime","Drama"],
   rating:8.9,runtime:"4 temporadas",director:"Nic Pizzolatto (criador)",
   cast:[["Matthew McConaughey","Rust"],["Woody Harrelson","Marty"],["Jodie Foster","Liz"]],
   overview:"Detetives perseguem crimes que os marcam para sempre.",
   watch:["Max"],hue:"linear-gradient(160deg,#050508,#8c4a3c)"}
];
const FEED = [
  {who:"Mariana",initial:"M",action:"avaliou",title:"Dune: Parte Dois",stars:5,when:"há 2 h",
   comment:"A cena do verme é cinema em estado puro."},
  {who:"Tiago",initial:"T",action:"terminou",title:"Dark — T3",stars:5,when:"ontem",
   comment:"O final fecha tudo. Sem spoilers: vale cada episódio."},
  {who:"Inês",initial:"I",action:"quer ver",title:"Severance",stars:0,when:"ontem",comment:""}
];
const saved = JSON.parse(localStorage.getItem("binge_state")||"{}");
const state = {want:new Set(saved.want||[]),ratings:saved.ratings||{},watchedEpisodes:new Set(saved.watchedEpisodes||[]),genre:"Todos"};
function persist(){localStorage.setItem("binge_state",JSON.stringify({want:[...state.want],ratings:state.ratings,watchedEpisodes:[...state.watchedEpisodes]}));}
const $ = s => document.querySelector(s);
const byId = id => TITLES.find(t=>t.id===id);
let toastTimer;
function toast(msg){const el=$("#toast");el.textContent=msg;el.hidden=false;
  clearTimeout(toastTimer);toastTimer=setTimeout(()=>el.hidden=true,2600);}

// Navegação
document.querySelectorAll(".tab").forEach(tab=>tab.addEventListener("click",()=>{
  document.querySelectorAll(".tab").forEach(t=>t.classList.toggle("active",t===tab));
  document.querySelectorAll(".screen").forEach(s=>s.classList.toggle("active",s.id==="screen-"+tab.dataset.screen));document.querySelector("main").scrollTo({top:0});window.scrollTo({top:0});
}));
$("#searchBtn").addEventListener("click",()=>{
  document.querySelector('[data-screen="descobrir"]').click();$("#searchInput").focus();});

// Continuar a ver + calendário
function renderContinue(){
  $("#continueList").innerHTML = TITLES.filter(t=>t.next).map(t=>`
    <article class="card">
      <div class="card-row">
        <div class="poster" style="background:${t.hue}">${t.title}</div>
        <div style="flex:1">
          <h3>${t.title}</h3>
          <p class="meta">T${t.next.season} · E${t.next.episode} — ${t.next.name}</p>
          <p class="meta">★ ${t.rating.toFixed(1)} · ${t.watch.join(", ")}</p>
        </div>
        <button class="check-btn ${state.watchedEpisodes.has(t.id)?"done":""}" data-check="${t.id}"
          aria-label="Marcar episódio de ${t.title} como visto">✓</button>
      </div>
      <div class="progress" aria-hidden="true"><i style="width:${t.next.progress}%"></i></div>
      <button class="big-btn primary" data-open="${t.id}">Ver detalhes e onde assistir</button>
    </article>`).join("");
  $("#calendarList").innerHTML = [
    ["Sex, 19 dez","Severance — novo episódio","Apple TV+"],
    ["Sáb, 20 dez","The Bear — T4 E2","Disney+"],
    ["Seg, 22 dez","Estreia na tua lista: Parasitas (reposição)","Max"]
  ].map(([d,t,w])=>`<article class="card"><p class="meta">${d}</p><h3>${t}</h3><p class="meta">${w}</p></article>`).join("");
}

// Descobrir
const GENRES=["Todos",...new Set(TITLES.flatMap(t=>t.genres))];
function renderGenres(){
  $("#genreChips").innerHTML=GENRES.map(g=>
    `<button class="chip ${state.genre===g?"on":""}" data-genre="${g}">${g}</button>`).join("");
}
function renderDiscover(){
  const q=$("#searchInput").value.trim().toLowerCase();
  const list=TITLES.filter(t=>(state.genre==="Todos"||t.genres.includes(state.genre)) &&
    (!q||t.title.toLowerCase().includes(q)||t.director.toLowerCase().includes(q)||
     t.cast.some(c=>c[0].toLowerCase().includes(q))));
  $("#discoverGrid").innerHTML=list.map(t=>`
    <button class="tile" data-open="${t.id}">
      <span class="poster" style="background:${t.hue}">${t.title}</span>
      <strong>${t.title}</strong><span>★ ${t.rating.toFixed(1)} · ${t.year}</span>
    </button>`).join("");
  $("#discoverEmpty").hidden=list.length>0;
}
$("#searchInput").addEventListener("input",renderDiscover);

// Social
function renderFeed(){
  $("#feedList").innerHTML=FEED.map(f=>`
    <article class="card">
      <div class="feed-head"><div class="avatar">${f.initial}</div>
        <div><strong>${f.who}</strong> <span class="meta">${f.action}</span>
        <h3>${f.title}</h3><p class="meta">${f.when}${f.stars?" · "+"★".repeat(f.stars):""}</p></div>
      </div>
      ${f.comment?`<p>${f.comment}</p>`:""}
      <div class="card-row">
        <button class="round-btn" data-like aria-label="Gostar">♡</button>
        <button class="round-btn" data-comment aria-label="Comentar">◍</button>
      </div>
    </article>`).join("");
}

// Detalhe
function openDetail(id){
  const t=byId(id); if(!t)return;
  const mine=state.ratings[id]||0;
  $("#detailBody").innerHTML=`
    <div class="detail-hero" style="background:${t.hue}"><h2 id="detailTitle">${t.title}</h2></div>
    <div class="pill-row">
      <span class="pill">${t.type} · ${t.year}</span><span class="pill">${t.runtime}</span>
      <span class="pill">Nota <b>★ ${t.rating.toFixed(1)}</b></span>
      ${t.genres.map(g=>`<span class="pill">${g}</span>`).join("")}
    </div>
    <p>${t.overview}</p>
    <p class="meta">Realização / criação: <strong style="color:var(--bone)">${t.director}</strong></p>
    <h2>Elenco</h2>
    <div class="cast">${t.cast.map(([name,role])=>`
      <div class="person"><div class="avatar">${name[0]}</div><strong>${name}</strong>${role}</div>`).join("")}
    </div>
    <h2>Onde assistir (Portugal)</h2>
    <div class="watch-row">${t.watch.map(w=>`<span class="watch">${w}</span>`).join("")}</div>
    <h2>A tua nota</h2>
    <div class="stars" role="group" aria-label="Dar nota de 1 a 5">
      ${[1,2,3,4,5].map(n=>`<button class="star ${n<=mine?"on":""}" data-rate="${n}" data-id="${t.id}" aria-label="${n} estrelas">★</button>`).join("")}
    </div>
    <div class="stack" style="margin-top:20px">
      <button class="big-btn primary" data-want="${t.id}">${state.want.has(t.id)?"Na tua lista ✓":"＋ Quero ver"}</button>
      <button class="big-btn ghost" data-watched="${t.id}">Marcar como visto</button>
      <button class="big-btn ghost" data-imdb="${t.title}">Ver no IMDb</button>
    </div>`;
  $("#detailBackdrop").hidden=false;
}
function closeSheet(id){$(id).hidden=true;}
$("#detailClose").addEventListener("click",()=>closeSheet("#detailBackdrop"));
$("#loginClose").addEventListener("click",()=>closeSheet("#loginBackdrop"));
$("#loginBtn").addEventListener("click",()=>{$("#loginBackdrop").hidden=false;});
["#detailBackdrop","#loginBackdrop"].forEach(sel=>$(sel).addEventListener("click",e=>{
  if(e.target===$(sel))closeSheet(sel);}));

// Ações globais
document.addEventListener("click",e=>{
  const open=e.target.closest("[data-open]"); if(open)openDetail(open.dataset.open);
  const genre=e.target.closest("[data-genre]");
  if(genre){state.genre=genre.dataset.genre;renderGenres();renderDiscover();}
  const check=e.target.closest("[data-check]");
  if(check){const id=check.dataset.check;
    if(state.watchedEpisodes.has(id)){state.watchedEpisodes.delete(id);toast("Episódio desmarcado.");}
    else{state.watchedEpisodes.add(id);toast("Episódio marcado como visto. Bom ritmo!");}
    renderContinue();persist();}
  const rate=e.target.closest("[data-rate]");
  if(rate){state.ratings[rate.dataset.id]=+rate.dataset.rate;
    toast(`Nota guardada: ${rate.dataset.rate} ★`);persist();openDetail(rate.dataset.id);}
  const want=e.target.closest("[data-want]");
  if(want){const id=want.dataset.want;
    state.want.has(id)?state.want.delete(id):state.want.add(id);
    $("#countWant").textContent=state.want.size;
    toast(state.want.has(id)?"Adicionado a Quero ver.":"Removido da lista.");persist();openDetail(id);}
  const watched=e.target.closest("[data-watched]");
  if(watched)toast("Marcado como visto. As tuas estatísticas foram atualizadas.");
  const imdb=e.target.closest("[data-imdb]");
  if(imdb)toast("Na versão com TMDB, este botão abre a página IMDb do título.");
  if(e.target.closest("[data-like]"))toast("Gostaste disto.");
  if(e.target.closest("[data-comment]"))toast("Comentários com proteção de spoilers chegam com as contas.");
  const list=e.target.closest("[data-list]");
  if(list)toast(list.dataset.list==="want"&&state.want.size===0?
    "A tua lista Quero ver está vazia. Explora em Descobrir.":"Lista aberta (demonstração).");
});
$("#shareProfile").addEventListener("click",()=>toast("Link do perfil pronto a partilhar (demonstração)."));

renderContinue();renderGenres();renderDiscover();renderFeed();{const el=document.querySelector("#countWant");if(el)el.textContent=state.want.size;}

// TMDB real: a chave fica só no aparelho (localStorage), nunca no repositório.
const TMDB = "https://api.themoviedb.org/3";
function tmdbKey(){ return localStorage.getItem("binge_tmdb_key") || ""; }
async function tmdb(path){
  const sep = path.includes("?") ? "&" : "?";
  const r = await fetch(`${TMDB}${path}${sep}api_key=${encodeURIComponent(tmdbKey())}&language=pt-PT`);
  if(!r.ok) throw new Error("TMDB " + r.status);
  return r.json();
}
async function loadTrending(){
  if(!tmdbKey()) return;
  try{
    const data = await tmdb("/trending/all/week");
    const items = (data.results||[]).filter(x=>x.media_type==="movie"||x.media_type==="tv").slice(0,18);
    $("#discoverGrid").innerHTML = items.map(x=>{
      const title = x.title || x.name || "Sem título";
      const year = (x.release_date||x.first_air_date||"").slice(0,4);
      const img = x.poster_path ? `https://image.tmdb.org/t/p/w342${x.poster_path}` : "";
      return `<button class="tile" data-tmdb="${x.id}" data-type="${x.media_type}">
        <span class="poster" style="background:#2a2118 center/cover url('${img}')">${img?"":title}</span>
        <strong>${title}</strong><span>★ ${(x.vote_average||0).toFixed(1)} · ${year}</span></button>`;
    }).join("");
    $("#discoverEmpty").hidden = items.length>0;
    toast("Tendências reais do TMDB carregadas.");
  }catch(e){ toast("Não consegui falar com o TMDB. Confirma a chave."); }
}
document.addEventListener("click", async e=>{
  if(e.target.id==="saveTmdbKey"){
    const v=$("#tmdbKey").value.trim();
    if(!v){ toast("Cola primeiro a tua chave TMDB."); return; }
    localStorage.setItem("binge_tmdb_key", v);
    document.querySelector('[data-screen="descobrir"]').click();
    loadTrending();
  }
  const tile=e.target.closest("[data-tmdb]");
  if(tile && tmdbKey()){
    try{
      const type=tile.dataset.type, id=tile.dataset.tmdb;
      const [d,credits,providers]=await Promise.all([
        tmdb(`/${type}/${id}`),
        tmdb(`/${type}/${id}/credits`),
        tmdb(`/${type}/${id}/watch/providers`)
      ]);
      const title=d.title||d.name, year=(d.release_date||d.first_air_date||"").slice(0,4);
      const director=(credits.crew||[]).filter(c=>c.job==="Director").map(c=>c.name).join(", ")
        || (d.created_by||[]).map(c=>c.name).join(", ") || "—";
      const cast=(credits.cast||[]).slice(0,8);
      const pt=(providers.results||{}).PT||{};
      const watch=[...(pt.flatrate||[]),...(pt.rent||[]),...(pt.buy||[])].map(p=>p.provider_name);
      const uniq=[...new Set(watch)];
      $("#detailBody").innerHTML=`
        <div class="detail-hero" style="background:#2a2118 center/cover url('https://image.tmdb.org/t/p/w780${d.backdrop_path||""}')">
          <h2 id="detailTitle">${title}</h2></div>
        <div class="pill-row"><span class="pill">${type==="movie"?"Filme":"Série"} · ${year}</span>
        <span class="pill">Nota TMDB <b>★ ${(d.vote_average||0).toFixed(1)}</b></span>
        ${(d.genres||[]).map(g=>`<span class="pill">${g.name}</span>`).join("")}</div>
        <p>${d.overview||"Sem sinopse em português."}</p>
        <p class="meta">Realização / criação: <strong style="color:var(--bone)">${director}</strong></p>
        <h2>Elenco</h2><div class="cast">${cast.map(c=>`
          <div class="person"><div class="avatar">${(c.name||"?")[0]}</div><strong>${c.name}</strong>${c.character||""}</div>`).join("")}</div>
        <h2>Onde assistir (Portugal)</h2>
        <div class="watch-row">${uniq.length?uniq.map(w=>`<span class="watch">${w}</span>`).join(""):'<span class="meta">Sem plataformas listadas para Portugal.</span>'}</div>
        <div class="stack" style="margin-top:20px">
          <button class="big-btn primary" data-want="tmdb-${id}">＋ Quero ver</button>
          ${d.imdb_id?`<a class="big-btn ghost" style="text-decoration:none" href="https://www.imdb.com/title/${d.imdb_id}/" target="_blank" rel="noopener">Ver no IMDb</a>`:""}
        </div>`;
      $("#detailBackdrop").hidden=false;
    }catch(err){ toast("Não consegui carregar este título do TMDB."); }
  }
});
if(tmdbKey()) loadTrending();

// Supabase: URL + chave pública ficam só no aparelho. Login email via Auth REST.
function supa(){ return {url:localStorage.getItem("binge_supa_url")||"", key:localStorage.getItem("binge_supa_key")||""}; }
async function supaAuth(path, body){
  const {url,key}=supa();
  if(!url||!key) throw new Error("sem-config");
  const r=await fetch(`${url}/auth/v1/${path}`,{method:"POST",
    headers:{apikey:key,"Content-Type":"application/json"},body:JSON.stringify(body)});
  const data=await r.json().catch(()=>({}));
  if(!r.ok) throw new Error(data.msg||data.message||("Auth "+r.status));
  return data;
}
document.addEventListener("click", async e=>{
  if(e.target.id==="saveSupabase"){
    const url=$("#supabaseUrl").value.trim().replace(/\/$/,""), key=$("#supabaseKey").value.trim();
    if(!url||!key){ toast("Cola o URL e a chave pública do Supabase."); return; }
    localStorage.setItem("binge_supa_url",url); localStorage.setItem("binge_supa_key",key);
    toast("Supabase ligado. Já podes criar conta com email no login.");
  }
  const login=e.target.closest("[data-login]");
  if(login && ["email","email-signin","email-signup"].includes(login.dataset.login)){
    const email=$("#loginEmail").value.trim(), password=$("#loginPass").value;
    if(!email||password.length<6){ toast("Email válido e palavra-passe com 6+ caracteres."); return; }
    try{
      let data;
      if(login.dataset.login==="email-signup"){
        data=await supaAuth("signup",{email,password,options:{emailRedirectTo:location.href}});
      }else{
        data=await supaAuth("token?grant_type=password",{email,password});
      }
      if(data.access_token) localStorage.setItem("binge_session",JSON.stringify(data));
      closeSheet("#loginBackdrop");
      toast(data.access_token?"Sessão iniciada. Bem-vindo ao Binge Theory!":
        "Conta criada. Confirma o email que o Supabase te enviou e depois entra.");
    }catch(err){
      toast(err.message==="sem-config"?"Primeiro liga o Supabase em Perfil.":"Não consegui: "+err.message);
    }
  }
  if(login && ["Google","Apple","Facebook"].includes(login.dataset.login)){
    const {url}=supa();
    if(!url){ toast("Primeiro liga o Supabase em Perfil."); return; }
    const provider=login.dataset.login.toLowerCase();
    const redirect=encodeURIComponent(location.href);
    location.href=`${url}/auth/v1/authorize?provider=${provider}&redirect_to=${redirect}`;
  }
});

// Sincronizar "Quero ver" com o Supabase quando há sessão.
async function syncWant(id, added){
  try{
    const session=JSON.parse(localStorage.getItem("binge_session")||"null");
    const {url,key}=supa();
    if(!session?.access_token||!session?.user?.id||!url) return;
    const tmdbId=String(id).startsWith("tmdb-")?parseInt(String(id).slice(5)):null;
    if(!tmdbId) return;
    if(added){
      await fetch(`${url}/rest/v1/user_titles`,{method:"POST",
        headers:{apikey:key,Authorization:`Bearer ${session.access_token}`,
          "Content-Type":"application/json",Prefer:"resolution=merge-duplicates"},
        body:JSON.stringify({user_id:session.user.id,tmdb_id:tmdbId,media_type:"movie",status:"want"})});
    }else{
      await fetch(`${url}/rest/v1/user_titles?user_id=eq.${session.user.id}&tmdb_id=eq.${tmdbId}`,
        {method:"DELETE",headers:{apikey:key,Authorization:`Bearer ${session.access_token}`}});
    }
  }catch(e){/* offline: fica guardado no aparelho */}
}
document.addEventListener("click",e=>{
  const want=e.target.closest("[data-want]");
  if(want) setTimeout(()=>syncWant(want.dataset.want, state.want.has(want.dataset.want)),50);
});

// Carregar a lista guardada na nuvem e criar o perfil na primeira sessão.
async function loadCloudState(){
  try{
    const session=JSON.parse(localStorage.getItem("binge_session")||"null");
    const {url,key}=supa();
    if(!session?.access_token||!session?.user?.id||!url) return;
    const headers={apikey:key,Authorization:`Bearer ${session.access_token}`};
    const r=await fetch(`${url}/rest/v1/user_titles?select=tmdb_id,status&user_id=eq.${session.user.id}`,{headers});
    if(r.ok){
      const rows=await r.json();
      rows.filter(x=>x.status==="want").forEach(x=>state.want.add("tmdb-"+x.tmdb_id));
      const el=document.querySelector("#countWant"); if(el) el.textContent=state.want.size;
    }
    const email=session.user.email||"";
    const username=(email.split("@")[0]||"cinefilo").replace(/[^a-z0-9_]/gi,"").toLowerCase();
    await fetch(`${url}/rest/v1/profiles`,{method:"POST",
      headers:{...headers,"Content-Type":"application/json",Prefer:"resolution=ignore-duplicates"},
      body:JSON.stringify({id:session.user.id,username,display_name:"Will"})});
  }catch(e){/* sem rede: segue com dados locais */}
}
// Retorno do login social (Google/Facebook): o Supabase volta com os
// tokens no # da URL. Sem ler isso, a pessoa volta sem estar logada.
async function handleOAuthReturn(){
  if(!location.hash || location.hash.length<2) return false;
  const p=new URLSearchParams(location.hash.slice(1));
  const err=p.get("error_description")||p.get("error");
  const access_token=p.get("access_token");
  if(!err && !access_token) return false;
  history.replaceState(null,"",location.pathname+location.search);
  if(err){ toast("Login não concluído: "+err); return false; }
  const {url,key}=supa();
  const session={access_token,refresh_token:p.get("refresh_token")||"",
    token_type:p.get("token_type")||"bearer",
    expires_in:Number(p.get("expires_in")||3600),user:null};
  if(url && key){
    try{
      const r=await fetch(`${url}/auth/v1/user`,
        {headers:{apikey:key,Authorization:`Bearer ${access_token}`}});
      if(r.ok) session.user=await r.json();
    }catch(e){/* guarda os tokens mesmo assim */}
  }
  localStorage.setItem("binge_session",JSON.stringify(session));
  toast(session.user
    ? "Sessão iniciada com Google. Bem-vindo ao Binge Theory!"
    : "Login recebido. Cole a chave pública do Supabase em Perfil para sincronizar.");
  return true;
}
handleOAuthReturn().then(()=>loadCloudState());

// Pesquisa real no TMDB: títulos localizados e originais, e pessoas.
let searchTimer=null;
async function tmdbSearch(q){
  if(!tmdbKey()) return false;
  try{
    const enc=encodeURIComponent(q);
    const settled=await Promise.allSettled([
      tmdb(`/search/movie?query=${enc}&include_adult=false`),
      fetch(`${TMDB}/search/movie?api_key=${encodeURIComponent(tmdbKey())}&language=en-US&query=${enc}`).then(r=>r.json()),
      tmdb(`/search/tv?query=${enc}&include_adult=false`),
      fetch(`${TMDB}/search/tv?api_key=${encodeURIComponent(tmdbKey())}&language=en-US&query=${enc}`).then(r=>r.json()),
      tmdb(`/search/person?query=${enc}&include_adult=false`)
    ]);
    const [moviesPt,moviesEn,tvPt,tvEn,people]=settled.map(x=>x.status==="fulfilled"?x.value:{results:[]});
    if(settled.every(x=>x.status==="rejected")) throw settled[0].reason;
    const seen=new Map();
    const add=(list,type)=>{(list.results||[]).forEach(x=>{
      const k=type+"-"+x.id;
      if(!seen.has(k)) seen.set(k,{...x,media_type:type});
    });};
    add(moviesPt,"movie"); add(tvPt,"tv"); add(moviesEn,"movie"); add(tvEn,"tv");
    const titles=[...seen.values()].sort((a,b)=>(b.popularity||0)-(a.popularity||0)).slice(0,15);
    const persons=(people.results||[]).slice(0,3).map(x=>({...x,media_type:"person"}));
    const items=[...persons,...titles];
    $("#discoverGrid").innerHTML=items.map(x=>{
      if(x.media_type==="person"){
        const img=x.profile_path?`https://image.tmdb.org/t/p/w342${x.profile_path}`:"";
        const known=(x.known_for||[]).map(k=>k.title||k.name).filter(Boolean).slice(0,2).join(", ");
        return `<button class="tile" data-person="${x.id}">
          <span class="poster" style="background:#8a6a3b center/cover url('${img}')">${img?"":(x.name||"?")[0]}</span>
          <strong>${x.name}</strong><span>${x.known_for_department||"Pessoa"}${known?" · "+known:""}</span></button>`;
      }
      const title=x.title||x.name||"Sem título";
      const original=x.original_title||x.original_name||"";
      const year=(x.release_date||x.first_air_date||"").slice(0,4);
      const img=x.poster_path?`https://image.tmdb.org/t/p/w342${x.poster_path}`:"";
      const kind=x.media_type==="tv"?"Série":"Filme";
      return `<button class="tile" data-tmdb="${x.id}" data-type="${x.media_type}">
        <span class="poster" style="background:#2a2118 center/cover url('${img}')">${img?"":title}</span>
        <strong>${title}</strong><span>${kind} · ★ ${(x.vote_average||0).toFixed(1)} · ${year}${original&&original!==title?" · "+original:""}</span></button>`;
    }).join("");
    $("#discoverEmpty").hidden=items.length>0;
    return true;
  }catch(e){ toast("Pesquisa TMDB falhou: "+(e.message||e)); return false; }
}
document.querySelector("#searchInput").addEventListener("input",e=>{
  const q=e.target.value.trim();
  clearTimeout(searchTimer);
  if(!tmdbKey()) return; // sem chave, fica a pesquisa local de demonstração
  if(q.length<2){ loadTrending(); return; }
  searchTimer=setTimeout(()=>tmdbSearch(q),350);
});
document.addEventListener("click",async e=>{
  const person=e.target.closest("[data-person]");
  if(person&&tmdbKey()){
    try{
      const d=await tmdb(`/person/${person.dataset.person}?append_to_response=combined_credits`);
      const allCredits=[...(d.combined_credits?.cast||[]),
        ...(d.combined_credits?.crew||[]).filter(c=>["Director","Writer","Creator","Executive Producer"].includes(c.job))];
      const seenC=new Map(); allCredits.forEach(c=>{const k=c.media_type+"-"+c.id; if(!seenC.has(k)) seenC.set(k,c);});
      const credits=[...seenC.values()].sort((a,b)=>String(b.release_date||b.first_air_date||"").localeCompare(String(a.release_date||a.first_air_date||""))).slice(0,30);
      $("#detailBody").innerHTML=`
        <div class="detail-hero" style="background:#8a6a3b center/cover url('https://image.tmdb.org/t/p/w780${d.profile_path||""}')">
          <h2 id="detailTitle">${d.name}</h2></div>
        <div class="pill-row"><span class="pill">${d.known_for_department||"Cinema"}</span>
        ${d.birthday?`<span class="pill">Nasceu ${d.birthday}</span>`:""}
        ${d.place_of_birth?`<span class="pill">${d.place_of_birth}</span>`:""}</div>
        <p>${(d.biography||"Sem biografia em português.").slice(0,600)}</p>
        <h2>Filmografia</h2>
        <div class="stack">${credits.map(c=>`<button class="big-btn ghost" data-tmdb="${c.id}" data-type="${c.media_type}">${c.title||c.name}<span>★ ${(c.vote_average||0).toFixed(1)}</span></button>`).join("")}</div>`;
      $("#detailBackdrop").hidden=false;
    }catch(err){ toast("Não consegui carregar esta pessoa."); }
  }
});

// Estado visível da ligação, para diagnosticar cache/chave.
(function(){
  const el=document.querySelector("#discoverStatus");
  if(el) el.textContent = tmdbKey()
    ? "TMDB ligado · pesquisa filmes, séries e pessoas"
    : "Sem chave TMDB neste aparelho · a mostrar demonstração. Cola a chave em Perfil.";
})();
