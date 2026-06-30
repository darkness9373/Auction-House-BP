import Extra from "./Extra";

/**
 * @typedef {Object} ChatOutput
 * @property {string} ownAuction
 * @property {string} purchaseText
 * @property {OutputData} data
 */

/**
 * @typedef {Object} OutputData
 * @property {string} price
 * @property {string} seller
 * @property {string} expire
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
    output.ownAuction = '   §8[§c!§8] §cThis is your own auction.§r';
    output.purchaseText = '   §8[§a!§8] §aClick to purchase this item.§r';
    if (auc) {
        output.data.price = `     §r* Price: §b${Extra.formatCurrency(auc.price)}§r`;
        output.data.seller = `     §r* Seller: §b${auc.name}§r`;
        output.data.expire = `     §r* Remaining: §b${Extra.secToTime((auc.expiredAt - now) / 1000)}§r`
    }
    return output;
}