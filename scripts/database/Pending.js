import { world, system } from "@minecraft/server";

class Pending {
    /**
     * 
     * @param {string} playerName 
     * @returns {number}
     */
    getPendingMoney(playerName) {
        return world.getDynamicProperty('pendingmoney:' + playerName) ?? 0;
    }
    /**
     * 
     * @param {string} playerName 
     * @param {number} amount 
     */
    setPendingMoney(playerName, amount) {
        world.setDynamicProperty(`pendingmoney:${playerName}`, Number(amount));
    }
    /**
     * 
     * @param {string} playerName 
     * @param {number} amount 
     */
    addPendingMoney(playerName, amount) {
        const money = Number(this.getPendingMoney(playerName));
        this.setPendingMoney(playerName, money + amount);
    }
    clearPendingMoney(playerName) {
        world.setDynamicProperty(`pendingmoney:${playerName}`, undefined);
    }
    removePendingMoney(playerName, amount) {
        const money = Number(this.getPendingMoney(playerName));
        this.setPendingMoney(playerName, money - amount);
    }
}

export default new Pending();