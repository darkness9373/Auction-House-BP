import { system, world } from '@minecraft/server';

class Money {
    getMoney(playerName) {
        return world.getDynamicProperty('money:' + playerName) ?? 0;
    }
    setMoney(player, amount) {
        system.run(() => {
            world.scoreboard.getObjective('money').setScore(player.scoreboardIdentity, amount);
        })
    }
    addMoney(player, amount) {
        system.run(() => {
            world.scoreboard.getObjective('money').addScore(player.scoreboardIdentity, amount);
        })
    }
    removeMoney(player, amount) {
        system.run(() => {
            world.scoreboard.getObjective('money').setScore(player.scoreboardIdentity, (world.scoreboard.getObjective('money').getScore(player.scoreboardIdentity) ?? 0) - amount);
        })
    }
    getAllMoney() {
        const prop = world.getDynamicPropertyIds();
        const allMoney = prop.filter(p => p.startsWith('money:'));
        const data = [];
        for (const id of allMoney) {
            data.push({
                name: id.replace('money:', ''),
                money: this.getMoney(id.replace('money:', ''))
            })
        }
        return data;
    }
}

export default new Money()