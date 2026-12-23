const { EmbedBuilder, ActionRowBuilder, ButtonBuilder, ButtonStyle, escapeMarkdown } = require('discord.js');
const { QueueRepeatMode } = require('discord-player');
const config = require('./config');

const PAGE_SIZE = 10;
const LOOP_LABEL = {
    [QueueRepeatMode.OFF]: 'Desligado',
    [QueueRepeatMode.TRACK]: '🔂 Música',
    [QueueRepeatMode.QUEUE]: '🔁 Fila',
    [QueueRepeatMode.AUTOPLAY]: '♾️ Autoplay',
};

const cut = (text, max) => (text.length > max ? `${text.slice(0, max - 1)}…` : text);
const link = (track) => {
    const title = escapeMarkdown(cut(track.title, 70).replace(/[[\]]/g, ''));
    return track.url ? `[${title}](${track.url})` : title;
};
const embed = (description, color = config.color) => new EmbedBuilder().setColor(color).setDescription(description);
const ok = (text) => embed(`✅ ${text}`, 0x57f287);
const fail = (text) => embed(`❌ ${text}`, 0xed4245);

function nowPlaying(queue, track = queue.currentTrack) {
    const next = queue.tracks.at(0);
    const card = new EmbedBuilder()
        .setColor(config.color)
        .setAuthor({ name: queue.node.isPaused() ? '⏸️ Pausado' : '🎶 Tocando agora' })
        .setDescription(`### ${link(track)}\n${escapeMarkdown(track.author || 'Desconhecido')}\n\n${queue.node.createProgressBar() ?? ''}`)
        .addFields(
            { name: 'Duração', value: track.live ? '🔴 Ao vivo' : track.duration || '?', inline: true },
            { name: 'Volume', value: `${queue.node.volume}%`, inline: true },
            { name: 'Loop', value: LOOP_LABEL[queue.repeatMode], inline: true },
            { name: 'Pedida por', value: track.requestedBy ? `<@${track.requestedBy.id}>` : 'Autoplay', inline: true },
            { name: 'A seguir', value: next ? link(next) : 'Nada na fila', inline: true },
        )
        .setFooter({ text: config.footer });
    if (track.thumbnail) card.setThumbnail(track.thumbnail);
    return card;
}

const button = (id, emoji, style = ButtonStyle.Secondary) =>
    new ButtonBuilder().setCustomId(`p:${id}`).setEmoji(emoji).setStyle(style);

function controls(paused = false) {
    return [
        new ActionRowBuilder().addComponents(
            button('back', '⏮️'),
            button('toggle', paused ? '▶️' : '⏸️', ButtonStyle.Primary),
            button('skip', '⏭️'),
            button('stop', '⏹️', ButtonStyle.Danger),
            button('loop', '🔁'),
        ),
        new ActionRowBuilder().addComponents(
            button('voldown', '🔉'),
            button('volup', '🔊'),
            button('shuffle', '🔀'),
            button('queue', '📜'),
            button('lyrics', '🎤'),
        ),
        new ActionRowBuilder().addComponents(button('np', '🔄'), button('save', '💾', ButtonStyle.Success)),
    ];
}

function queuePage(queue, page = 0) {
    const tracks = queue.tracks.toArray();
    const pages = Math.max(1, Math.ceil(tracks.length / PAGE_SIZE));
    const current = Math.min(Math.max(page, 0), pages - 1);
    const lines = tracks
        .slice(current * PAGE_SIZE, (current + 1) * PAGE_SIZE)
        .map((t, i) => `\`${current * PAGE_SIZE + i + 1}.\` ${link(t)} · ${t.duration}`);
    const card = embed(`**Agora:** ${link(queue.currentTrack)}\n\n${lines.join('\n') || 'Nada na fila.'}`)
        .setTitle('📜 Fila')
        .setFooter({ text: `Página ${current + 1}/${pages} • ${tracks.length} música(s) • ${queue.durationFormatted} • Loop: ${LOOP_LABEL[queue.repeatMode]}` });
    const nav = new ActionRowBuilder().addComponents(
        new ButtonBuilder().setCustomId(`q:${current - 1}`).setEmoji('◀️').setStyle(ButtonStyle.Secondary).setDisabled(current === 0),
        new ButtonBuilder().setCustomId(`q:${current + 1}`).setEmoji('▶️').setStyle(ButtonStyle.Secondary).setDisabled(current >= pages - 1),
    );
    return { embeds: [card], components: pages > 1 ? [nav] : [] };
}

module.exports = { cut, link, embed, ok, fail, nowPlaying, controls, queuePage, LOOP_LABEL };
