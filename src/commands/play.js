const { ApplicationCommandOptionType: Type, ActionRowBuilder, StringSelectMenuBuilder, ComponentType } = require('discord.js');
const { useMainPlayer, useQueue } = require('discord-player');
const ui = require('../ui');
const config = require('../config');

const query = [{ name: 'song', description: 'Nome ou link da música/playlist', type: Type.String, required: true, autocomplete: true }];

async function autocomplete(inter) {
    const value = inter.options.getFocused().trim();
    if (value.length < 3 || /^https?:/i.test(value)) return inter.respond([]);
    const result = await useMainPlayer().search(value, { requestedBy: inter.user });
    return inter.respond(
        result.tracks.slice(0, 8).map((t) => ({
            name: ui.cut(`${t.title} • ${t.author} (${t.duration})`, 100),
            value: t.url.length <= 100 ? t.url : ui.cut(t.title, 100),
        })),
    );
}

function play(inter, what) {
    return useMainPlayer().play(inter.member.voice.channel, what, {
        requestedBy: inter.user,
        nodeOptions: { ...config.queueOptions, volume: config.volume, metadata: { channel: inter.channel } },
    });
}

const added = (track, playlist) =>
    playlist
        ? ui.ok(`Playlist **${ui.cut(playlist.title, 100)}** adicionada (${playlist.tracks.length} músicas)`)
        : ui.ok(`Adicionada: ${ui.link(track)} · ${track.duration}`);

module.exports = [
    {
        name: 'play',
        description: 'Toca uma música ou playlist',
        voice: true,
        options: query,
        autocomplete,
        async run(inter) {
            const result = await useMainPlayer().search(inter.options.getString('song'), { requestedBy: inter.user });
            if (!result.hasTracks()) return inter.editReply({ embeds: [ui.fail('Nada encontrado.')] });
            const { track } = await play(inter, result);
            return inter.editReply({ embeds: [added(track, result.playlist)] });
        },
    },
    {
        name: 'playnext',
        description: 'Coloca uma música para tocar em seguida',
        voice: true,
        options: query,
        autocomplete,
        async run(inter) {
            const result = await useMainPlayer().search(inter.options.getString('song'), { requestedBy: inter.user });
            if (!result.hasTracks()) return inter.editReply({ embeds: [ui.fail('Nada encontrado.')] });
            const track = result.tracks[0];
            const queue = useQueue(inter.guildId);
            if (queue?.currentTrack) queue.insertTrack(track, 0);
            else await play(inter, track);
            return inter.editReply({ embeds: [ui.ok(`A seguir: ${ui.link(track)}`)] });
        },
    },
    {
        name: 'search',
        description: 'Busca e deixa você escolher a música',
        voice: true,
        options: [{ name: 'song', description: 'O que procurar', type: Type.String, required: true }],
        async run(inter) {
            const result = await useMainPlayer().search(inter.options.getString('song'), { requestedBy: inter.user });
            if (!result.hasTracks()) return inter.editReply({ embeds: [ui.fail('Nada encontrado.')] });
            const tracks = result.tracks.slice(0, 10);
            const menu = new StringSelectMenuBuilder()
                .setCustomId('search')
                .setPlaceholder('Escolha uma música')
                .addOptions(tracks.map((t, i) => ({ label: ui.cut(t.title, 100), description: ui.cut(`${t.author} • ${t.duration}`, 100), value: String(i) })));
            const message = await inter.editReply({
                embeds: [ui.embed(tracks.map((t, i) => `\`${i + 1}.\` ${ui.link(t)}`).join('\n')).setTitle('🔎 Resultados')],
                components: [new ActionRowBuilder().addComponents(menu)],
            });
            try {
                const choice = await message.awaitMessageComponent({
                    componentType: ComponentType.StringSelect,
                    filter: (i) => i.user.id === inter.user.id,
                    time: 30_000,
                });
                await choice.deferUpdate();
                if (!inter.member.voice.channel) return inter.editReply({ embeds: [ui.fail('Você saiu do canal de voz.')], components: [] });
                const track = tracks[Number(choice.values[0])];
                await play(inter, track);
                return inter.editReply({ embeds: [added(track)], components: [] });
            } catch (error) {
                if (error.code !== 'InteractionCollectorError') throw error;
                return inter.editReply({ embeds: [ui.fail('A busca expirou.')], components: [] });
            }
        },
    },
];
