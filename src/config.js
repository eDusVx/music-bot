require('dotenv').config({ quiet: true });

module.exports = {
    // TOKEN + FINAL mantém compatibilidade com o .env antigo (FINAL é opcional)
    token: (process.env.TOKEN || '') + (process.env.FINAL || ''),
    guildId: process.env.GUILD_ID || null, // preenchido = comandos aparecem na hora nesse servidor
    port: Number(process.env.PORT) || 8000,
    youtubeCookie: process.env.YOUTUBE_COOKIE || undefined,
    status: 'Enzo 👍',
    footer: 'Enzo ❤️',
    color: 0x5865f2,
    volume: 75,
    maxVolume: 100,
    djRole: '', // nome do cargo de DJ; vazio = todos podem usar tudo
    djCommands: ['stop', 'clear', 'skip', 'skipto', 'jump', 'remove', 'volume', 'filter'],
    queueOptions: {
        leaveOnEmpty: true,
        leaveOnEmptyCooldown: 300_000,
        leaveOnEnd: true,
        leaveOnEndCooldown: 300_000,
        selfDeaf: true,
        disableEqualizer: true,
        disableBiquad: true,
        disableResampler: true,
        leaveOnEmpty: true
    },
};
