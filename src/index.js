const http = require('node:http');
const { Client, GatewayIntentBits, Events, ActivityType } = require('discord.js');
const { Player } = require('discord-player');
const { DefaultExtractors } = require('@discord-player/extractor');
const { YoutubeExtractor } = require('discord-player-youtubei');
const config = require('./config');
const { handle, commands } = require('./interactions');
const registerPlayerEvents = require('./playerEvents');

if (!config.token) {
    console.error('Defina TOKEN no arquivo .env (veja .env.example).');
    process.exit(1);
}

const client = new Client({
    intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates],
    allowedMentions: { parse: [] },
});
const player = new Player(client);
registerPlayerEvents(player);
if (process.env.DEBUG) player.on('debug', console.log).events.on('debug', (_q, message) => console.log(message));

client.on(Events.InteractionCreate, handle);
client.once(Events.ClientReady, async () => {
    client.user.setActivity(config.status, { type: ActivityType.Listening });
    const data = [...commands.values()].map(({ name, description, options, permissions }) => ({
        name, description, options,
        defaultMemberPermissions: permissions,
        dmPermission: false,
    }));
    await client.application.commands.set(data, config.guildId ?? undefined);
    console.log(`Logado como ${client.user.tag} com ${data.length} comandos`);
});

// healthcheck para hospedagens (Fly, Render etc.)
const server = http.createServer((_req, res) => {
    res.writeHead(client.isReady() ? 200 : 503).end(client.isReady() ? 'ok' : 'starting');
});

async function shutdown() {
    server.close();
    await player.destroy().catch(() => {});
    await client.destroy();
    process.exit(0);
}
process.once('SIGINT', shutdown);
process.once('SIGTERM', shutdown);
process.on('unhandledRejection', (error) => console.error('[unhandledRejection]', error));

(async () => {
    // extratores carregados antes do login: nenhum comando chega sem eles
    await player.extractors.register(YoutubeExtractor, { cookie: config.youtubeCookie });
    await player.extractors.loadMulti(DefaultExtractors);
    server.listen(config.port);
    await client.login(config.token);
})().catch((error) => {
    console.error('Falha ao iniciar:', error);
    process.exit(1);
});
