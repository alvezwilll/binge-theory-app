# After Credits

Rede social leve e fluida para cinéfilos e novos cinéfilos acompanharem filmes e séries:
o que já viram, o que estão a ver, próximos episódios, listas, notas, comentários,
amigos e onde assistir a cada título.

Inspirado nas funções de tracking que os utilizadores do TV Time conheciam,
com identidade visual própria: paleta cinematográfica dessaturada associada ao
cinema de Christopher Nolan (carvão, azul-petróleo, teal, âmbar e osso),
botões grandes com bordas muito arredondadas e botões pequenos circulares.

## Estado

MVP navegável (protótipo web mobile-first) em `index.html`, `styles.css` e `app.js`.
Os dados são de demonstração. A arquitetura de produção está em
[`docs/ARQUITETURA.md`](docs/ARQUITETURA.md).

## Como abrir

Abre `index.html` no navegador, ou serve a pasta:

```bash
python3 -m http.server 8000
```

Depois abre `http://localhost:8000`.

## Stack gratuita planeada

- **App iOS + Android:** Expo / React Native (uma base de código, gratuita).
  Primeiro Android (APK de teste gratuito); iOS via Expo Go no início e,
  para App Store/TestFlight, conta Apple Developer (99 USD/ano — custo da Apple,
  não evitável). Google Play: 25 USD uma vez.
- **Backend, base de dados e login:** Supabase (plano gratuito) —
  email/senha, Google, Apple e Facebook. Login com Instagram não é oferecido
  pela Meta como método geral de autenticação; entra via Facebook.
- **Dados de filmes/séries:** TMDB API (gratuita com chave de programador) —
  elenco, realizadores, equipa, sinopses, imagens e onde assistir
  (watch providers por país). A nota IMDb não tem API gratuita oficial;
  mostramos a nota TMDB e a nota da comunidade After Credits, e ligamos à página IMDb.
- **Código e publicação web:** GitHub + GitHub Pages (gratuitos em repo público).

Nenhuma chave secreta vai para o repositório. Ver `.env.example`.
