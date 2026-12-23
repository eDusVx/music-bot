const ui = require('../ui');

module.exports = [
    {
        name: 'help', description: 'Lista todos os comandos',
        run(inter, _queue, commands) {
            const list = [...commands.values()].map((c) => `\`/${c.name}\` — ${c.description}`);
            return inter.editReply({ embeds: [ui.embed(list.join('\n')).setTitle('📖 Comandos')] });
        },
    },
    {
        name: 'ping', description: 'Mostra a latência do bot',
        run(inter) {
            const api = Date.now() - inter.createdTimestamp;
            return inter.editReply({ embeds: [ui.embed(`🏓 Gateway: **${Math.round(inter.client.ws.ping)}ms** · Resposta: **${api}ms**`)] });
        },
    },
];
