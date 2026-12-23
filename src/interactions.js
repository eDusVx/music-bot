const { useQueue } = require('discord-player');
const { actions, checkAccess, PUBLIC_ACTIONS, PRIVATE_REPLY } = require('./actions');
const ui = require('./ui');

const commands = new Map(
    ['play', 'control', 'core'].flatMap((file) => require(`./commands/${file}`)).map((c) => [c.name, c]),
);

const deny = (inter, text) => inter.reply({ embeds: [ui.fail(text)], flags: PRIVATE_REPLY });

async function onCommand(inter) {
    const command = commands.get(inter.commandName);
    if (!command) return deny(inter, 'Comando desconhecido.');
    if (command.permissions && !inter.memberPermissions.has(command.permissions)) return deny(inter, 'Você não tem permissão para isso.');
    const denied = checkAccess(inter, command.name, command.voice);
    if (denied) return deny(inter, denied);

    const queue = useQueue(inter.guildId);
    if (command.queue && (!queue || (command.queue !== 'any' && !queue.currentTrack))) return deny(inter, 'Não tem nada tocando.');

    await inter.deferReply(command.private || command.name === 'save' ? { flags: PRIVATE_REPLY } : {});
    return command.run(inter, queue, commands);
}

async function onButton(inter) {
    const [type, value] = inter.customId.split(':');
    const queue = useQueue(inter.guildId);
    if (type === 'q') {
        if (!queue?.currentTrack) return deny(inter, 'Não tem nada tocando.');
        return inter.update(ui.queuePage(queue, Number(value)));
    }
    if (type !== 'p' || !Object.hasOwn(actions, value)) return; // menus e botões antigos

    const name = { toggle: 'pause', volup: 'volume', voldown: 'volume' }[value] ?? value;
    const denied = checkAccess(inter, name, !PUBLIC_ACTIONS.has(value));
    if (denied) return deny(inter, denied);
    if (!queue?.currentTrack) return deny(inter, 'Não tem nada tocando.');

    await inter.deferReply({ flags: PRIVATE_REPLY });
    await actions[value](inter, queue);

    // atualiza o painel "tocando agora" para refletir o novo estado
    const panel = queue.metadata?.message;
    if (panel && !queue.deleted && queue.currentTrack && ['toggle', 'loop', 'volup', 'voldown', 'np', 'shuffle'].includes(value))
        await panel.edit({ embeds: [ui.nowPlaying(queue)], components: ui.controls(queue.node.isPaused()) }).catch(() => {});
}

async function handle(inter) {
    if (!inter.inCachedGuild()) return;
    try {
        if (inter.isAutocomplete()) await commands.get(inter.commandName)?.autocomplete?.(inter, useQueue(inter.guildId));
        else if (inter.isChatInputCommand()) await onCommand(inter);
        else if (inter.isButton()) await onButton(inter);
    } catch (error) {
        if (inter.isAutocomplete()) return; // expirou: o usuário continuou digitando
        console.error(`[interação ${inter.commandName ?? inter.customId}]`, error);
        const payload = { embeds: [ui.fail('Algo deu errado. Tente novamente.')] };
        const send = inter.deferred || inter.replied ? inter.followUp(payload) : inter.reply({ ...payload, flags: PRIVATE_REPLY });
        await send.catch(() => {});
    }
}

module.exports = { handle, commands };
