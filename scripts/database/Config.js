import Extra from "./Extra";

/**
 * @typedef {Object} ChatOutput
 * @property {string} ownAuction
 * @property {string} purchaseText
 * @property {OutputData} data
 * @property {Filter} filter
 */

/**
 * @typedef {Object} Filter
 * @property {string[]} all
 * @property {string[]} highest
 * @property {string[]} lowest
 * @property {string[]} endsoon
 * @property {string[]} alphabet
 */

/**
 * @typedef {Object} OutputData
 * @property {string} price
 * @property {string} seller
 * @property {string} expire
 * @property {string[]} enchant
 * @property {number} durability
 */

/**
 * 
 * @param {import("../auction").AuctionOption} auc 
 * @returns {ChatOutput}
 */
export function chat(auc) {
    const now = Date.now();
    let output = {};
    output.data = {};
    output.ownAuction = '   §8[§c!§8] §cThis is your own listing.§r';
    output.purchaseText = '   §8[§a!§8] §aClick to purchase this item.§r';
    output.filter = {}
    output.filter.all = [
        '--------------------',
        '§aClick to switch',
        '',
        '§b> All',
        '§7 Highest Price',
        '§7 Lowest Price',
        '§7 Ending Soon',
        '§7 Alphabetic'
    ]
    output.filter.highest = [
        '--------------------',
        '§aClick to switch',
        '',
        '§7 All',
        '§b> Highest Price',
        '§7 Lowest Price',
        '§7 Ending Soon',
        '§7 Alphabetic'
    ]
    output.filter.lowest = [
        '--------------------',
        '§aClick to switch',
        '',
        '§7 All',
        '§7 Highest Price',
        '§b> Lowest Price',
        '§7 Ending Soon',
        '§7 Alphabetic'
    ]
    output.filter.endsoon = [
        '--------------------',
        '§aClick to switch',
        '',
        '§7 All',
        '§7 Highest Price',
        '§7 Lowest Price',
        '§b> Ending Soon',
        '§7 Alphabetic'
    ]
    output.filter.alphabet = [
        '--------------------',
        '§aClick to switch',
        '',
        '§7 All',
        '§7 Highest Price',
        '§7 Lowest Price',
        '§7 Ending Soon',
        '§b> Alphabetic'
    ]
    if (auc) {
        output.data.price = `     §r* Price: §b${Extra.formatCurrency(auc.price)}§r`;
        output.data.seller = `     §r* Seller: §b${auc.name}§r`;
        output.data.expire = `     §r* Remaining: §b${Extra.secToTime((auc.expiredAt - now) / 1000)}§r`;
        if (auc.item.enchant) {
            let enchant = [...auc.item.enchant];
            output.data.enchant = enchant.map(e => ` §r§7${Extra.formatName(e.id)} ${Extra.numToRoman(Number(e.level))}`);
        }
        if (auc.item.durability) {
            const remain = auc.item.durability.max - auc.item.durability.damage;
            if (auc.item.durability.damage === 0) {
                output.data.durability = 0
            } else {
                output.data.durability = Math.max(1, Math.ceil((remain / (auc.item.durability.max - 1)) * 99));
            }
        }
    }
    return output;
}

export const msg = {
    already_sold: '§cThis item is already been sold',
    expired: '§cThe item is no longer on auction',
    not_exist: '§cThis item has been removed!',
    not_enough_money: "§cYou don't have enough money to buy this item!",
    own_auction: "This is your own auction! You cannot buy it.",
    purchase_auction: (auc) => `§eYou purchased ${auc.item.name} from §7${auc.name}§e\'s auction`,
    auction_announcement: (data) => `§6[Auction] §7${data.name}§e is selling ${data.item.name}§e x${data.item.amount} for ${Extra.formatCurrency(data.price)}`,
    seller_expired: '§cThis item has expired, check §6§oExpired Items§r§c to retrieve it.',
    not_valid: '§cThis item is not valid'
}