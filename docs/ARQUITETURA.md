# After Credits — arquitetura e plano

## Decisão de plataforma

**Cross-platform primeiro, Android primeiro para testar.**
Uma só base de código Expo/React Native gera Android e iOS.
Android permite instalar um APK de teste sem pagar nada; iOS só permite
distribuição real com conta Apple Developer paga. Por isso: desenvolver e
testar em Android + Expo Go (iOS/Android), publicar Android primeiro,
iOS quando houver conta Apple Developer.

Enquanto isso, o MVP web mobile-first (esta pasta) valida design e fluxo
e pode ser publicado grátis no GitHub Pages.

## Funções (paridade de tracking + social)

1. **Hoje / Continuar a ver** — séries em curso, próximo episódio por ver,
   marcar episódio como visto com um toque, progresso por temporada.
2. **Calendário** — próximos episódios e estreias das listas do utilizador.
3. **Descobrir** — tendências, pesquisa de filmes/séries/pessoas, géneros.
4. **Detalhe do título** — sinopse, elenco, realizadores/criadores, equipa,
   duração, géneros, nota da comunidade, a tua nota (estrelas), onde assistir
   por país (streaming/aluguer/compra), comentários e listas que o incluem.
5. **Listas** — Quero ver, A ver, Visto, Favoritos e listas personalizadas.
6. **Perfil e estatísticas** — tempo total visto, episódios/filmes contados,
   géneros favoritos, insígnias.
7. **Social** — seguir amigos, feed de atividade (viu, avaliou, comentou),
   comentários por episódio/filme com proteção de spoilers, reações.
8. **Conta** — email/senha, Google, Apple, Facebook (Supabase Auth).
   Instagram não é método de login geral da Meta; o perfil pode ligar o @.

## Fontes de dados

- **TMDB API** (grátis, chave pessoal do Will): metadados, elenco/equipa,
  imagens, episódios, watch providers (origem JustWatch) por país.
- **IMDb:** sem API gratuita oficial para notas. Não fazer scraping.
  Mostrar nota TMDB + nota After Credits; botão "Ver no IMDb" quando houver id.
- **Supabase** (grátis): utilizadores, tracking, notas, comentários,
  follows, listas. Row Level Security em todas as tabelas.

## Modelo de dados (Supabase/Postgres)

- `profiles(id, username, display_name, avatar_url, bio, instagram_handle)`
- `titles(tmdb_id, media_type, title, poster_path, backdrop_path, overview, ...)`
  cache local dos metadados TMDB mais usados.
- `user_titles(user_id, tmdb_id, media_type, status, rating, updated_at)`
  status: want / watching / watched / dropped / favorite.
- `episode_progress(user_id, tmdb_id, season, episode, watched_at)`
- `lists(id, user_id, name, is_public)` + `list_items(list_id, tmdb_id, media_type)`
- `comments(id, user_id, tmdb_id, media_type, season, episode, body, spoiler, created_at)`
- `follows(follower_id, following_id)`
- `activity(id, user_id, kind, tmdb_id, media_type, payload, created_at)`

## Design

Paleta Nolan (dessaturada, fria com âmbar quente):
carvão `#10151C`, ardósia `#1B2733`, azul-petróleo `#2E4A5A`,
teal `#3A6B6B`, âmbar `#C9974F`, osso `#E8E0D0`, vermelho contido `#8C4A3C`.
Botões principais grandes, raio 999px; ações secundárias circulares (44px+).
Tipografia: títulos com presença cinematográfica, texto 16px/1.5,
alvos de toque ≥44px, contraste ≥4.5:1, movimento reduzido respeitado.

## Fases

1. **MVP navegável** (feito): design, ecrãs e interações com dados demo.
2. **Repo no GitHub + GitHub Pages**: publicar o protótipo.
3. **TMDB real**: chave do Will, pesquisa e detalhe com dados reais.
4. **Supabase**: contas (email/Google/Apple/Facebook), tracking guardado.
5. **Expo**: app Android/iOS a partir do mesmo design; APK de teste.
6. **Social**: feed, comentários, spoilers, estatísticas.
7. **Lojas**: Google Play (25 USD uma vez), App Store (99 USD/ano).

## Custos

Desenvolvimento, GitHub, Pages, Supabase free e TMDB: **0 €**.
Só as lojas cobram, e só quando formos publicar nelas.
