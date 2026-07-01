import { world, system, Player, ItemStack, PlatformType, EnchantmentType } from '@minecraft/server';
import { ChestFormData } from './extensions/forms';
import Extra from './database/Extra';
import { chat, msg } from './database/Config';
import { ActionFormData } from '@minecraft/server-ui';
import { MobileFormData } from './extensions/mobile';
import Money from './database/Money';

/**
 * @typedef {Object} AuctionOption
 * @property {string} name
 * @property {string} status
 * @property {number} id
 * @property {number} playerId
 * @property {number} price
 * @property {AuctionItem} item
 * @property {number} createdAt
 * @property {number} expiredAt
 */

/**
 * @typedef {Object} AuctionItem
 * @property {string} name
 * @property {string} typeId
 * @property {number} amount
 * @property {ItemEnchant[]} enchant
 * @property {ItemDurability} durability
 */

/**
 * @typedef {Object} ItemDurability
 * @property {number} damage
 * @property {number} max
 */

/**
 * @typedef {Object} ItemEnchant
 * @property {string} id
 * @property {number} level
 */

const SavedAuction = new Map();

world.afterEvents.worldLoad.subscribe(() => {
    const auctionData = world.getDynamicPropertyIds().filter(e => e.startsWith('auction:'));
    if (auctionData.length <= 0) return;
    for (const auc of auctionData) {
        if (SavedAuction.has(auc)) continue;
        const data = world.getDynamicProperty(auc);
        if (!data) continue;
        SavedAuction.set(auc);
    }
})

system.runInterval(() => {
    /** @type {AuctionOption[]} */
    let list = [...SavedAuction.values()]
    for (const auc of list) {
        if (auc.status === 'sold') continue;
        if (auc.expiredAt < Date.now()) {
            auc.status = 'expired'
            SavedAuction.set(`auction:${auc.id}`, auc);
        }
    }
}, 20)

/**
 * 
 * @param {Player} player 
 * @param {ItemStack} item 
 * @param {number} price 
 */
function addAuction(player, item, price) {
    const created = Date.now();
    const expired = created + 20000;
    let itemName = Extra.formatName(item.typeId);
    if (item.nameTag?.length > 0) itemName = item.nameTag;
    /** @type {AuctionOption} */
    let data = {};
    data.name = player.name;
    data.status = 'active'
    data.createdAt = created;
    data.expiredAt = expired;
    data.id = created;
    data.price = price;
    data.playerId = player.id;
    data.item = {};
    data.item.name = itemName;
    data.item.typeId = item.typeId;
    data.item.amount = item.amount;
    let enchant = null;
    let durability = null;
    const en = item.getComponent('enchantable');
    const du = item.getComponent('durability');
    if (en) {
        enchant = [];
        for (const enc of en.getEnchantments()) {
            enchant.push({
                id: enc.type.id,
                level: enc.level
            })
        }
        data.item.enchant = enchant;
    }
    if (du) {
        durability = {
            damage: du.damage,
            max: du.maxDurability
        }
        data.item.durability = durability;
    }
    const inv = player.getComponent('inventory').container;
    //inv.setItem(player.selectedSlotIndex, undefined);
    world.sendMessage(msg.auction_announcement(data));
    SavedAuction.set(`auction:${created}`, data);
}

export function AHOption(player) {
    const form = new ActionFormData();
    form.title('Auction House Option');
    form.button('UI Mode');
    form.show(player).then(r => {
        if (r.canceled) return;
        if (r.selection === 0) {
            const mode = new ActionFormData();
            mode.title('UI Mode');
            mode.button('Normal UI');
            mode.button('Chest UI');
            mode.show(player).then(r => {
                if (r.canceled) return;
                if (r.selection === 0) {
                    return player.setDynamicProperty('ui-option', 'Normal')
                }
                if (r.selection === 1) {
                    return player.setDynamicProperty('ui-option', 'Chest')
                }
            })
        }
    })
}

/**
 * 
 * @param {Player} player 
 * @param {number} page 
 * @param {string} search 
 */
function mobileSelectMode(player, page = 1, search = '') {
    const option = player.getDynamicProperty('ui-option');
    if (option) {
        if (option === 'Normal') return openAuctionMobile(player, page, search);
        if (option === 'Chest') return openAuction(player, page, search);
        return;
    }
    const form = new ActionFormData();
    form.title('Select');
    form.body('Select UI Mode (selected UI will be saved)');
    form.button('Normal UI');
    form.button('Chest UI');
    form.show(player).then(r => {
        if (r.canceled) return;
        if (r.selection === 0) {
            openAuctionMobile(player, page, search);
            player.setDynamicProperty('ui-option', 'Normal');
            player.sendMessage('Set UI to Normal Mode, you can change by typing §a/ahoption §rin the command');
            return;
        }
        if (r.selection === 1) {
            openAuction(player, page, search);
            player.setDynamicProperty('ui-option', 'Chest')
            player.sendMessage('Set UI to Chest Mode, you can change by typing §a/ahoption §rin the command');
            return;
        };
    })
}

/**
 * 
 * @param {Player} player 
 * @param {number} page 
 * @param {string} search 
 */
export function openAuction(player, page = 1, search = '', sort = 'all') {
    const deviceType = player.clientSystemInfo.platformType === PlatformType.Mobile;
    if (deviceType) return mobileSelectMode(player, page, search);
    const option = player.getDynamicProperty('ui-option');
    if (option && option === 'Normal') return openAuctionMobile(player, page, search);
    const query = search.toLowerCase();
    /** @type {AuctionOption[]} */
    let list = [...SavedAuction.values()];
    if (query.length > 0) {
        list = list.filter(q =>
            q.name.toLowerCase().includes(query) ||
            q.item.typeId.toLowerCase().includes(query) ||
            q.item.name.toLowerCase().includes(query)
        )
    }
    if (sort !== 'all') {
        if (sort === 'highest') {
            list = list.sort((a, b) => b.price - a.price);
        }
        if (sort === 'lowest') {
            list = list.sort((a, b) => a.price - b.price);
        }
        if (sort === 'endsoon') {
            list = list.sort((a, b) => a.expiredAt - b.expiredAt);
        }
        if (sort === 'alphabet') {
            list = list.sort((a, b) => a.item.name.localeCompare(b.item.name));
        }
    }
    list = list.filter(e => e.status === 'active')
    const showSearch = query.length > 0 ? query.length > 9 ? ` ${query.slice(0, 6)}...` : ` ${query}` : ''
    const maxPage = Math.max(1, Math.ceil(list.length / 45));
    const start = (page - 1) * 45;
    const pageItems = list.slice(start, start + 45);
    const form = new ChestFormData('54');
    form.title(`Auction House (${page}/${maxPage})${showSearch}`);
    for (let i = 0; i < pageItems.length; i++) {
        const auc = pageItems[i];
        if (!auc) continue;
        const click = auc.playerId === player.id ? chat().ownAuction : chat().purchaseText;
        const amount = auc.item.amount > 1 ? `x${auc.item.amount} ` : ''
        const enchant = chat(auc).data.enchant ? [...chat(auc).data.enchant] : [];
        const durability = chat(auc).data.durability ? chat(auc).data.durability : 0;
        form.button(i, `${amount}${auc.item.name}`, [...enchant, '-+------------------------+-', click, chat(auc).data.price, chat(auc).data.seller, chat(auc).data.expire], auc.item.typeId, auc.item.amount, durability, enchant.length === 0 ? false : true);
    }
    if (page > 1) {
        form.button(48, '§6§oPrevious Page', [], 'textures/ui/arrow_left');
    }
    if (list.length > (45 * page) && pageItems.length === 45) {
        form.button(50, '§6§oNext Page', [], 'textures/ui/arrow_right');
    }
    let filter = [...chat().filter[sort]];
    form.pattern([
        '_________',
        '_________',
        '_________',
        '_________',
        '_________',
        'cse_r___h'
    ], {
        r: {
            itemName: '§6§oRefresh', texture: 'minecraft:nether_star'
        },
        h: {
            itemName: '§6§oYour Auction', texture: 'minecraft:hopper'
        },
        c: {
            itemName: '§6§oExpired Items', texture: 'minecraft:compass'
        },
        s: {
            itemName: '§o§6Sort', texture: 'minecraft:paper', itemDesc: [
                ...filter
            ]
        },
        e: {
            itemName: '§6§oSearch', texture: 'minecraft:oak_sign'
        }
    })
    form.show(player).then(r => {
        if (r.canceled) return;
        if (r.selection === 49) return openAuction(player, page, search, sort);
        if (r.selection === 50) return openAuction(player, page + 1, search, sort);
        if (r.selection === 48) return openAuction(player, page - 1, search, sort);
        if (r.selection === 46) {
            if (sort === 'all') {
                return openAuction(player, page, search, 'highest');
            }
            if (sort === 'highest') {
                return openAuction(player, page, search, 'lowest');
            }
            if (sort === 'lowest') {
                return openAuction(player, page, search, 'endsoon');
            }
            if (sort === 'endsoon') {
                return openAuction(player, page, search, 'alphabet');
            }
            if (sort === 'alphabet') {
                return openAuction(player, page, search, 'all');
            }
        }
        if (r.selection === 45) return expireItems(player, page, search, sort);
        const selected = pageItems[r.selection];
        if (!selected) return player.sendMessage(msg.not_valid);
        if (selected.status === 'expired') return player.sendMessage(msg.seller_expired);
        if (selected.status === 'sold') return;
        auctionDetail(player, selected, page, search);
    })
}

/**
 * 
 * @param {Player} player 
 * @param {number} page 
 * @param {string} search 
 * @param {string} sort 
 */
function expireItems(player, page, search, sort, exPage = 1) {
    /** @type {AuctionOption[]} */
    let list = [...SavedAuction.values()];
    list.filter(f =>
        f.name === player.name ||
        f.status === 'expired'
    )
    const maxPage = Math.max(1, Math.ceil(list.length / 18));
    const start = (exPage - 1) * 18;
    const pageItems = list.slice(start, start + 18);
    const form = new ChestFormData('27');
    form.title(`Your Expire Item (${exPage}/${maxPage})`);
    for (let i = 0; i < pageItems.length; i++) {
        const sl = pageItems[i];
        if (!sl) continue;
        let enchant = [];
        if (sl.item.enchant) {
            enchant = sl.item.enchant.map(e => ` §7${Extra.formatName(e.id)} ${Extra.numToRoman(Number(e.level))}`)
        }
        form.button(i, `${sl.item.amount > 1 ? `x${sl.item.amount} ` : ''}${sl.item.name}`, [...enchant, '-+------------------------+-', '   §8[§a!§8] §7Click to retrieve this item'], sl.item.typeId, sl.item.amount)
    }
    if (exPage > 1) {
        form.button(21, '§o§6Previous Page', [], 'textures/ui/arrow_left');
    }
    if (list.length > (18 * exPage) && pageItems.length === 18) {
        form.button(23, '§o§6Next Page', [], 'textures/ui/arrow_right');
    }
    form.pattern([
        '_________',
        '_________',
        'b________'
    ], {
        b: {
            itemName: '§6§oBack', texture: 'minecraft:barrier'
        }
    })
    form.show(player).then(r => {
        if (r.canceled) return;
        if (r.selection === 18) return openAuction(player, page, search, sort);
        if (r.selection === 21) return expireItems(player, page, search, sort, exPage - 1);
        if (r.selection === 23) return expireItems(player, page, search, sort, exPage + 1);
        const selected = pageItems[r.selection];
        if (!selected) return player.sendMessage(msg.not_valid);
        const inv = player.getComponent('inventory').container;
        addItem(player, selected);
        SavedAuction.delete(`auction:${selected.id}`)
    })
}

/**
 * 
 * @param {Player} player 
 * @param {AuctionOption} data 
 */
function addItem(player, data) {
    const inv = player.getComponent('inventory').container;
    const leftovers = Extra.addItemAmount(inv, data.item.typeId, data.item.amount, stack => {
        if (data.item.durability) {
            stack.getComponent('durability').damage = data.item.durability.damage;
        }
        if (data.item.enchant?.length > 0) {
            for (const enc of data.item.enchant) {
                stack.getComponent('enchantable').addEnchantment({
                    level: enc.level,
                    type: new EnchantmentType(enc.id)
                })
            }
        }
    })
    for (const item of leftovers) {
        player.dimension.spawnItem(item, player.location);
    }
}

/**
 * 
 * @param {Player} player 
 * @param {number} page 
 * @param {string} search 
 * @param {AuctionOption} data 
 */
function auctionDetail(player, data, page, search) {
    const form = new ChestFormData('27');
    form.title('Item Auction');
    const amount = data.item.amount > 1 ? `x${data.item.amount} ` : ''
    const enchant = chat(data).data.enchant ? [...chat(data).data.enchant] : [];
    const durability = chat(data).data.durability ? chat(data).data.durability : 0;
    form.button(13, `${amount}${data.item.name}`, [...enchant, '-+------------------------+-'], data.item.typeId, data.item.amount, durability, enchant.length === 0 ? false : true);
    form.pattern([
        'bbbbbbbbb',
        'bbrb_bgbb',
        'bbbbbbbbb'
    ], {
        g: {
            itemName: '§a§oBuy',
            texture: 'textures/blocks/glass_lime'
        },
        r: {
            itemName: '§c§oCancel',
            texture: 'textures/blocks/glass_red'
        },
        b: {
            texture: 'textures/blocks/glass_black',
            itemName: ''
        }
    })
    form.show(player).then(r => {
        if (r.canceled) return;
        if (r.selection === 11) return openAuction(player, page, search);
        if (r.selection === 15) {
            const money = Money.getMoney(player.name);
            if (money < data.price) return
        }
    })
}

/**
 * 
 * @param {Player} player 
 * @param {number} page 
 * @param {string} search 
 */
function openAuctionMobile(player, page = 1, search = '') {
    const query = search.toLowerCase();
    /** @type {AuctionOption[]} */
    let list = [...SavedAuction.values()];
    if (query.length > 0) {
        list = list.filter(q =>
            q.name.toLowerCase().includes(query) ||
            q.item.typeId.toLowerCase().includes(query) ||
            q.item.name.toLowerCase().includes(query)
        )
    }
    const showSearch = query.length > 0 ? query.length > 9 ? ` ${query.slice(0, 6)}...` : ` ${query}` : ''
    const maxPage = Math.max(1, Math.ceil(list.length / 20));
    const start = (page - 1) * 20;
    const pageItems = list.slice(start, start + 20);
    let externalButton = 1;
    const form = new MobileFormData();
    form.title(`Auction House (${page}/${maxPage})`);
    form.button({
        text: 'Refresh'
    })
    if (page > 1) {
        form.button({
            text: '§6§lPrevious Page'
        })
        externalButton++
    }
    if (pageItems.length === 20 && list.length > (20 * page)) {
        form.button({
            text: '§6§lNext Page'
        })
        externalButton++
    }
    {
        form.button({
            text: 'Sort'
        })
        externalButton++
    }
    {
        form.button({
            text: 'Search'
        })
        externalButton++
    }
    {
        form.button({
            text: 'Category'
        })
        externalButton++
    }
    for (const auc of pageItems) {
        const amount = auc.item.amount > 1 ? `x${auc.item.amount} ` : ''
        const enchant = auc.item.enchant.length > 0 ? true : false;
        form.button({
            text: `${amount}${auc.item.name}\n§r§1${auc.name} §r| §2${Extra.formatCurrency(auc.price)}\n§rExpire: ${Extra.secToTime((auc.expiredAt - Date.now()) / 1000)}`,
            icon: auc.item.typeId,
            enchanted: enchant
        })
    }
    form.show(player).then(r => {
        if (r.canceled) return;
        const selected = pageItems[r.selection - externalButton];
        if (r.selection === 0) return openAuctionMobile(player, page, search);
        if (page === 1 && list.length > (20 * page) && pageItems.length === 20 && r.selection === 1) return openAuctionMobile(player, page + 1, search); //next
        if (page > 1 && list.length > (20 * page) && pageItems.length === 20 && r.selection === 2) return openAuctionMobile(player, page + 1, search); //next
        if (page > 1 && r.selection === 1) return openAuctionMobile(player, page - 1, search); //prev
        if (externalButton === 5) {
            if (r.selection === 2) return console.warn('Sort');
            if (r.selection === 3) return console.warn('Search');
            if (r.selection === 4) return console.warn('Category');
        }
        if (externalButton === 6) {
            if (r.selection === 3) return console.warn('Sort');
            if (r.selection === 4) return console.warn('Search');
            if (r.selection === 5) return console.warn('Category');
        }
        mobileDetail(player, page, search, selected);
    })
}

/**
 * 
 * @param {Player} player 
 * @param {number} page 
 * @param {string} search 
 * @param {AuctionOption} data 
 */
function mobileDetail(player, page = 1, search = '', data) {
    const form = new ActionFormData();
    form.title('Item Detail');
    form.body(`Item Name: ${data.item.name}\nAmount: ${data.item.amount}\nSeller: §b${data.name}\n§rPrice: §a${Extra.formatCurrency(data.price)}\n§rExpired in: §c${Extra.secToTime((data.expiredAt - Date.now()) / 1000)}`);
    form.button('§l§aBuy');
    form.button('§l§cCancel');
    form.show(player).then(r => {
        if (r.canceled) return;
        if (r.selection === 1) return openAuctionMobile(player, page, search);
    })
}

/**
 * 
 * @param {Player} player 
 * @param {number} price 
 */
export function sellItem(player, price) {
    const inv = player.getComponent('inventory')?.container;
    if (!inv) return;
    const item = inv.getItem(player.selectedSlotIndex);
    if (!item) return;
    if (isNaN(price)) return;
    addAuction(player, item, price);
}

/**
 * 
 * @param {Player} player 
 */
export function testCommand(player) {
    for (let i = 0; i < 50; i++) {
        system.runTimeout(() => {
            const item = new ItemStack('minecraft:paper', i + 1);
            addAuction(player, item, i + 1);
        }, i + 1)
    }
}