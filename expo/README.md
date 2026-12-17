# Binge Theory — Android/iOS (Expo)

Uma base de código para Android e iOS, com a mesma identidade da versão web.

## Testar no telemóvel (grátis, sem lojas)

1. Instala a app **Expo Go** no Android ou iPhone.
2. No computador, dentro desta pasta:
   ```bash
   npm install
   npx expo start
   ```
3. Lê o QR code com o Expo Go (Android) ou com a câmara (iPhone).
4. No app, vai a **Perfil**, cola a chave TMDB e explora em **Descobrir**.

## Gerar APK Android de teste (grátis)

```bash
npm install -g eas-cli
eas login
eas build -p android --profile preview
```

O EAS devolve um link para descarregar e instalar o APK.
Publicar na Google Play custa 25 USD uma vez; na App Store, 99 USD/ano
(conta Apple Developer). Até lá, Expo Go e APK interno chegam.

## Estado

Descobrir com TMDB real (tendências, pesquisa filmes/séries/pessoas,
detalhe com elenco, onde assistir e filmografia). Hoje/Social/Perfil
completo e login Supabase entram a seguir, reutilizando o mesmo backend.
