// Lógica compartilhada entre slash commands e botões
const { AttachmentBuilder, MessageFlags, escapeMarkdown } = require('discord.js');
const { useMainPlayer, QueueRepeatMode } = require('discord-player');
const ui = require('./ui');
const config = require('./config');

const say = (inter, payload) => inter.editReply(payload.data ? { embeds: [payload] } : payload);

const actions = {
    skip(inter, queue) {
        const { title } = queue.currentTrack;
        queue.node.skip();
        return say(inter, ui.ok(`Pulei **${escapeMarkdown(title)}**`));
    },
    async back(inter, queue) {
        if (!queue.history.previousTrack) return say(inter, ui.fail('Não há música anterior.'));
        await queue.history.previous(true);
        return say(inter, ui.ok('Voltando para a música anterior'));
    },
    pause(inter, queue) {
        queue.node.setPaused(true);
        return say(inter, ui.ok('Pausado'));
    },
    resume(inter, queue) {
        queue.node.setPaused(false);
        return say(inter, ui.ok('Tocando novamente'));
    },
    toggle(inter, queue) {
        return queue.node.isPaused() ? actions.resume(inter, queue) : actions.pause(inter, queue);
    },
    stop(inter, queue) {
        queue.delete();
        return say(inter, ui.ok('Parei e limpei a fila'));
    },
    shuffle(inter, queue) {
        if (!queue.tracks.size) return say(inter, ui.fail('A fila está vazia.'));
        queue.tracks.shuffle();
        return say(inter, ui.ok(`Embaralhei ${queue.tracks.size} música(s)`));
    },
    setVolume(inter, queue, value) {
        const volume = Math.min(config.maxVolume, Math.max(0, value));
        queue.node.setVolume(volume);
        return say(inter, ui.ok(`Volume em **${volume}%**`));
    },
    volup: (inter, queue) => actions.setVolume(inter, queue, queue.node.volume + 10),
    voldown: (inter, queue) => actions.setVolume(inter, queue, queue.node.volume - 10),
    setLoop(inter, queue, mode) {
        queue.setRepeatMode(mode);
        return say(inter, ui.ok(`Loop: **${ui.LOOP_LABEL[mode]}**`));
    },
    loop(inter, queue) {
        const order = [QueueRepeatMode.OFF, QueueRepeatMode.TRACK, QueueRepeatMode.QUEUE, QueueRepeatMode.AUTOPLAY];
        return actions.setLoop(inter, queue, order[(order.indexOf(queue.repeatMode) + 1) % order.length]);
    },
    queue: (inter, queue) => inter.editReply(ui.queuePage(queue)),
    np: (inter, queue) => inter.editReply({ embeds: [ui.nowPlaying(queue)] }),
    async save(inter, queue) {
        try {
            await inter.user.send({ embeds: [ui.embed(`💾 ${ui.link(queue.currentTrack)}\n${escapeMarkdown(queue.currentTrack.author)}`)] });
            return say(inter, ui.ok('Enviei na sua DM'));
        } catch {
            return say(inter, ui.fail('Não consegui te mandar DM. Verifique suas configurações de privacidade.'));
        }
    },
    async lyrics(inter, queue) {
        const track = queue.currentTrack;
        // remove "(Official Video)", "[Lyrics]" etc. para achar a letra
        const title = track.title.replace(/[([][^)\]]*[)\]]/g, '').split('|')[0].trim();
        const author = track.author.replace(/ - Topic$|VEVO$/i, '').trim();
        const player = useMainPlayer();
        let results = await player.lyrics.search({ q: title.includes(' - ') ? title : `${title} ${author}` });
        if (!results?.length) results = await player.lyrics.search({ q: title });
        const found = results?.find((r) => r.plainLyrics);
        if (!found) return say(inter, ui.fail('Não encontrei a letra dessa música.'));
        const text = found.plainLyrics;
        const card = ui.embed(ui.cut(escapeMarkdown(text), 4000)).setTitle(ui.cut(`🎤 ${found.trackName} — ${found.artistName}`, 256));
        const files = text.length > 3900 ? [new AttachmentBuilder(Buffer.from(text), { name: 'letra.txt' })] : [];
        return inter.editReply({ embeds: [card], files });
    },
};

// Ações que só fazem sentido com música tocando e as que podem ser vistas de fora da call
const PUBLIC_ACTIONS = new Set(['queue', 'np', 'lyrics', 'save']);
const PRIVATE_REPLY = MessageFlags.Ephemeral;

function checkAccess(inter, name, needsVoice) {
    if (config.djRole && config.djCommands.includes(name) && !inter.member.roles.cache.some((r) => r.name === config.djRole))
        return `Só quem tem o cargo **${config.djRole}** pode fazer isso.`;
    if (!needsVoice) return null;
    const channel = inter.member.voice.channel;
    if (!channel) return 'Entre em um canal de voz primeiro.';
    const mine = inter.guild.members.me.voice.channelId;
    if (mine && mine !== channel.id) return 'Você precisa estar no mesmo canal de voz que eu.';
    return null;
}

module.exports = { actions, checkAccess, PUBLIC_ACTIONS, PRIVATE_REPLY };
