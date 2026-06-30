import { world, system, Player, ItemStack, PlatformType } from '@minecraft/server';
import { ChestFormData } from './extensions/forms';
import Extra from './database/Extra';
import { chat } from './database/Config';
import { ActionFormData } from '@minecraft/server-ui';
import { MobileFormData } from './extensions/mobile';

/**
 * @typedef {Object} AuctionOption
 * @property {string} name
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

/**
 * 
 * @param {Player} player 
 * @param {ItemStack} item 
 * @param {number} price 
 */
function addAuction(player, item, price) {
    const created = Date.now();
    const expired = created + 86400000;
    let itemName = Extra.formatName(item.typeId);
    if (item.nameTag?.length > 0) itemName = item.nameTag;
    /** @type {AuctionOption} */
    let data = {};
    data.name = player.name;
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
            return;
        }
        if (r.selection === 1) {
            openAuction(player, page, search);
            player.setDynamicProperty('ui-option', 'Chest')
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
export function openAuction(player, page = 1, search = '') {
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
        form.button(i, `${amount}${auc.item.name}`, ['-+------------------------+-', click, chat(auc).data.price, chat(auc).data.seller, chat(auc).data.expire], auc.item.typeId, auc.item.amount, 0, false);
    }
    if (page > 1) {
        form.button(48, '§6Previous Page', [], 'minecraft:paper');
    }
    if (list.length > (45 * page) && pageItems.length === 45) {
        form.button(50, '§6Next Page', [], 'minecraft:paper');
    }
    form.pattern([
        '_________',
        '_________',
        '_________',
        '_________',
        '_________',
        '____r____'
    ], {
        r: {
            itemName: '§6Refresh', texture: 'minecraft:nether_star'
        }
    })
    form.show(player).then(r => {
        if (r.canceled) return;
        if (r.selection === 49) return openAuction(player, page, search);
        if (r.selection === 50) return openAuction(player, page + 1, search);
        if (r.selection === 48) return openAuction(player, page - 1, search);
        const selected = pageItems[r.selection];
        auctionDetail(player, selected, page, search);
    })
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
    form.title()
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
        form.button({
            text: `${amount}${auc.item.name}\n§r§1${auc.name} §r| §2${Extra.formatCurrency(auc.price)}\n§rExpire: ${Extra.secToTime((auc.expiredAt - Date.now()) / 1000)}`,
            icon: auc.item.typeId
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