// Diagnóstico: valida dependências, extratores e comandos sem precisar de token
const { Client, GatewayIntentBits, ApplicationCommandManager } = require('discord.js');
const { Player } = require('discord-player');
const { DefaultExtractors } = require('@discord-player/extractor');
const { YoutubeExtractor } = require('discord-player-youtubei');
const { commands } = require('../src/interactions');
require('../src/ui').controls();

(async () => {
    const player = new Player(new Client({ intents: [GatewayIntentBits.Guilds, GatewayIntentBits.GuildVoiceStates] }));
    await player.extractors.register(YoutubeExtractor, {});
    await player.extractors.loadMulti(DefaultExtractors);
    console.log(player.scanDeps());
    require('@snazzah/davey');
    for (const c of commands.values()) {
        if (!/^[\w-]{1,32}$/.test(c.name) || c.description.length > 100) throw new Error(`Comando inválido: ${c.name}`);
        ApplicationCommandManager.transformCommand({ name: c.name, description: c.description, options: c.options });
    }
    console.log(`OK: ${commands.size} comandos, ${player.extractors.size} extratores`);
    process.exit(0);
})().catch((e) => { console.error(e); process.exit(1); });
