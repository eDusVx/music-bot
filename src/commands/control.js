const ms = require('ms');
const { ApplicationCommandOptionType: Type, PermissionFlagsBits, ChannelType } = require('discord.js');
const { QueueRepeatMode, AudioFilters } = require('discord-player');
const { actions } = require('../actions');
const ui = require('../ui');
const config = require('../config');

// comandos que apenas chamam uma ação
const simple = (name, description, action = name, extra = {}) => ({
    name, description, voice: true, queue: true, ...extra,
    run: (inter, queue) => actions[action](inter, queue),
});

const FILTERS = ['bassboost', 'bassboost_high', '8D', 'nightcore', 'vaporwave', 'lofi', 'karaoke', 'tremolo', 'vibrato',
    'reverse', 'treble', 'normalizer', 'surrounding', 'earrape', 'fadein'].filter((f) => f in AudioFilters.filters);

const position = [{ name: 'position', description: 'Posição na fila', type: Type.Integer, required: true, minValue: 1, autocomplete: true }];

const positionAutocomplete = (inter, queue) => {
    const typed = String(inter.options.getFocused()).toLowerCase();
    const choices = (queue?.tracks.toArray() ?? [])
        .map((t, i) => ({ name: ui.cut(`${i + 1}. ${t.title}`, 100), value: i + 1 }))
        .filter((c) => c.name.toLowerCase().includes(typed));
    return inter.respond(choices.slice(0, 25));
};

const byPosition = (name, description, apply, message) => ({
    name, description, voice: true, queue: true, options: position, autocomplete: positionAutocomplete,
    run(inter, queue) {
        const track = queue.tracks.at(inter.options.getInteger('position') - 1);
        if (!track) return inter.editReply({ embeds: [ui.fail('Não há música nessa posição.')] });
        apply(queue, track);
        return inter.editReply({ embeds: [ui.ok(`${message}: ${ui.link(track)}`)] });
    },
});

module.exports = [
    simple('skip', 'Pula a música atual'),
    simple('back', 'Volta para a música anterior'),
    simple('pause', 'Pausa a música'),
    simple('resume', 'Continua a música'),
    simple('stop', 'Para tudo e limpa a fila'),
    simple('shuffle', 'Embaralha a fila'),
    simple('save', 'Envia a música atual na sua DM', 'save', { voice: false }),
    simple('lyrics', 'Mostra a letra da música atual', 'lyrics', { voice: false }),
    simple('nowplaying', 'Mostra o que está tocando', 'np', { voice: false }),
    simple('queue', 'Mostra a fila', 'queue', { voice: false }),
    {
        name: 'volume', description: 'Ajusta o volume', voice: true, queue: true,
        options: [{ name: 'volume', description: 'De 0 a 100', type: Type.Integer, required: true, minValue: 0, maxValue: config.maxVolume }],
        run: (inter, queue) => actions.setVolume(inter, queue, inter.options.getInteger('volume')),
    },
    {
        name: 'loop', description: 'Modo de repetição', voice: true, queue: true,
        options: [{
            name: 'action', description: 'Modo', type: Type.Integer, required: true,
            choices: [
                { name: 'Desligado', value: QueueRepeatMode.OFF },
                { name: 'Música', value: QueueRepeatMode.TRACK },
                { name: 'Fila', value: QueueRepeatMode.QUEUE },
                { name: 'Autoplay', value: QueueRepeatMode.AUTOPLAY },
            ],
        }],
        run: (inter, queue) => actions.setLoop(inter, queue, inter.options.getInteger('action')),
    },
    {
        name: 'seek', description: 'Vai para um ponto da música', voice: true, queue: true,
        options: [{ name: 'time', description: 'Ex.: 1:30, 90s, 2m', type: Type.String, required: true }],
        async run(inter, queue) {
            const input = inter.options.getString('time').trim();
            const time = /^\d+(:\d{1,2}){1,2}$/.test(input)
                ? input.split(':').reduce((total, part) => total * 60 + Number(part), 0) * 1000
                : ms(input);
            const { durationMS, live } = queue.currentTrack;
            if (live || !Number.isFinite(time) || time < 0 || time >= durationMS)
                return inter.editReply({ embeds: [ui.fail('Tempo inválido para essa música.')] });
            const success = await queue.node.seek(time);
            return inter.editReply({ embeds: [success ? ui.ok(`Fui para **${input}**`) : ui.fail('Não consegui avançar.')] });
        },
    },
    {
        name: 'filter', description: 'Liga ou desliga um efeito de áudio', voice: true, queue: true,
        options: [{
            name: 'filter', description: 'Efeito', type: Type.String, required: true,
            choices: [{ name: 'desligar todos', value: 'off' }, ...FILTERS.map((f) => ({ name: f, value: f }))],
        }],
        async run(inter, queue) {
            const filter = inter.options.getString('filter');
            if (filter === 'off') await queue.filters.ffmpeg.setFilters(false);
            else await queue.filters.ffmpeg.toggle(filter);
            const active = queue.filters.ffmpeg.getFiltersEnabled();
            return inter.editReply({ embeds: [ui.ok(`Filtros ativos: **${active.join(', ') || 'nenhum'}**`)] });
        },
    },
    byPosition('jump', 'Toca uma música da fila, mantendo as outras', (q, t) => q.node.jump(t), 'Pulando para'),
    byPosition('skipto', 'Pula até uma música, descartando as anteriores', (q, t) => q.node.skipTo(t), 'Pulando até'),
    byPosition('remove', 'Remove uma música da fila', (q, t) => q.removeTrack(t), 'Removida'),
    {
        name: 'clear', description: 'Limpa a fila', voice: true, queue: true,
        run(inter, queue) {
            queue.tracks.clear();
            return inter.editReply({ embeds: [ui.ok('Fila limpa')] });
        },
    },
    {
        name: 'history', description: 'Últimas músicas tocadas', queue: 'any',
        run(inter, queue) {
            const list = queue.history.tracks.toArray().slice(0, 15).map((t, i) => `\`${i + 1}.\` ${ui.link(t)}`);
            return inter.editReply({ embeds: [ui.embed(list.join('\n') || 'Nada ainda.').setTitle('🕘 Histórico')] });
        },
    },
    {
        name: 'controller', description: 'Envia o painel de controle para um canal', permissions: PermissionFlagsBits.ManageMessages,
        private: true,
        options: [{ name: 'channel', description: 'Canal de texto', type: Type.Channel, required: true, channelTypes: [ChannelType.GuildText] }],
        async run(inter) {
            const channel = inter.options.getChannel('channel');
            const card = ui.embed('Use os botões abaixo para controlar a música.').setTitle('🎛️ Painel de controle').setFooter({ text: config.footer });
            const icon = inter.guild.iconURL({ size: 512 });
            if (icon) card.setThumbnail(icon);
            await channel.send({ embeds: [card], components: ui.controls() });
            return inter.editReply({ embeds: [ui.ok(`Painel enviado em ${channel}`)] });
        },
    },
];
