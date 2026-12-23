const { GuildQueueEvent } = require('discord-player');
const ui = require('./ui');

const send = (queue, payload) => queue.metadata?.channel?.send(payload).catch((e) => console.error('[mensagem]', e.message));
const notify = (queue, embed) => send(queue, { embeds: [embed] });

// apaga o painel anterior para não encher o chat
async function clearPanel(queue) {
    const panel = queue.metadata?.message;
    if (!panel) return;
    queue.metadata.message = null;
    await panel.delete().catch(() => {});
}

module.exports = (player) => {
    const { events } = player;
    events.on(GuildQueueEvent.PlayerStart, async (queue, track) => {
        if (queue.repeatMode === 1 && queue.metadata.message) return; // loop da mesma música
        await clearPanel(queue);
        queue.metadata.message = await send(queue, { embeds: [ui.nowPlaying(queue, track)], components: ui.controls() });
    });
    events.on(GuildQueueEvent.PlayerSkip, (queue, track, reason) => {
        if (reason === 'ERR_NO_STREAM') notify(queue, ui.fail(`Não consegui tocar ${ui.link(track)}, pulando.`));
    });
    events.on(GuildQueueEvent.EmptyQueue, async (queue) => {
        await clearPanel(queue);
        notify(queue, ui.embed('🏁 A fila acabou.'));
    });
    events.on(GuildQueueEvent.EmptyChannel, (queue) => notify(queue, ui.embed('👋 Canal vazio, saindo.')));
    events.on(GuildQueueEvent.Disconnect, async (queue) => {
        await clearPanel(queue);
        notify(queue, ui.embed('🔌 Desconectado, fila limpa.'));
    });
    events.on(GuildQueueEvent.QueueDelete, clearPanel);
    events.on(GuildQueueEvent.Error, (queue, error) => {
        console.error('[fila]', error);
        notify(queue, ui.fail('Erro na conexão de voz.'));
    });
    events.on(GuildQueueEvent.PlayerError, (queue, error, track) => {
        console.error(`[player] ${track?.title}:`, error);
        notify(queue, ui.fail('Erro ao reproduzir a música.'));
    });
    player.on('error', (error) => console.error('[player]', error));
};
