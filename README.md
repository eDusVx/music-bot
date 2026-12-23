# Music Bot 2.0

Bot de música para Discord (discord.js 14 + discord-player 7).

## Como rodar
1. Instale o Node.js 22.12 ou mais novo.
2. `npm ci`
3. Copie `.env.example` para `.env` e preencha o `TOKEN`.
4. `npm run check` (diagnóstico) e depois `npm start`.

No Windows, instalar o yt-dlp (`winget install yt-dlp`) dá um plano B para tocar do YouTube.

Com Docker: `docker compose up -d --build`.
No Fly.io: `fly secrets set TOKEN=...` e `fly deploy`.

## Permissões do bot
Convide com os escopos `bot` e `applications.commands`: Ver canais, Enviar mensagens, Inserir links, Anexar arquivos, Conectar e Falar.

## Configuração
Volume, cargo de DJ, cores e tempo para sair do canal ficam em `src/config.js`.
