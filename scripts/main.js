import { system, Player, CustomCommandParamType, world } from '@minecraft/server';
import { AHOption, openAuction, sellItem, testCommand } from './auction';
import Extra from './database/Extra';
import Money from './database/Money';

system.beforeEvents.startup.subscribe(data => {
    data.customCommandRegistry.registerEnum('drk:action', [
        'add', 'set', 'remove'
    ])
    data.customCommandRegistry.registerCommand({
        name: 'drk:ah',
        description: 'Open Auction House',
        permissionLevel: 0,
        cheatsRequired: false
    }, (origin) => {
        const player = origin.sourceEntity;
        if (!(player instanceof Player)) return;
        system.run(() => openAuction(player));
    })
    data.customCommandRegistry.registerCommand({
        name: 'drk:ahsearch',
        description: 'Open Auction House with search filter',
        permissionLevel: 0,
        cheatsRequired: false,
        mandatoryParameters: [
            {
                name: 'query',
                type: CustomCommandParamType.String
            }
        ]
    }, (origin, query) => {
        const player = origin.sourceEntity;
        if (!(player instanceof Player)) return;
        system.run(() => openAuction(player, 1, query));
    })
    data.customCommandRegistry.registerCommand({
        name: 'drk:ahsell',
        description: 'Sell the item you are holding in hand',
        permissionLevel: 0,
        cheatsRequired: false,
        mandatoryParameters: [
            {
                name: 'price',
                type: CustomCommandParamType.Integer
            }
        ]
    }, (origin, price) => {
        const player = origin.sourceEntity;
        if (!(player instanceof Player)) return;
        system.run(() => sellItem(player, price));
    })
    data.customCommandRegistry.registerCommand({
        name: 'drk:money',
        description: 'Money',
        permissionLevel: 2,
        cheatsRequired: false,
        mandatoryParameters: [
            {
                name: 'target',
                type: CustomCommandParamType.PlayerSelector
            },
            {
                name: 'drk:action',
                type: CustomCommandParamType.Enum
            },
            {
                name: 'amount',
                type: CustomCommandParamType.Integer
            }
        ]
    }, (origin, targets, action, amount) => {
        const player = origin.sourceEntity;
        if (!(player instanceof Player)) return;
        system.run(() => {
            for (const target of targets) {
                switch (action) {
                    case 'add':
                        Money.addMoney(target, amount)
                        break;
                    case 'set':
                        Money.setMoney(target, amount)
                        break;
                    case 'remove':
                        Money.removeMoney(target, amount)
                        break;
                }
            }
        })
    })
    data.customCommandRegistry.registerCommand({
        name: 'drk:getmoney',
        description: 'Get money',
        permissionLevel: 2,
        cheatsRequired: false
    }, (origin, amount) => {
        const player = origin.sourceEntity;
        if (!(player instanceof Player)) return;
        system.run(() => {
            const value = Money.getAllMoney()
            for (const i of value) {
                console.warn(i.name + ': ' + i.money)
            }
        });
    })
    data.customCommandRegistry.registerCommand({
        name: 'drk:test',
        description: 'Test Command',
        permissionLevel: 2,
        cheatsRequired: false
    }, (origin, amount) => {
        const player = origin.sourceEntity;
        if (!(player instanceof Player)) return;
        system.run(() => {
            testCommand(player);
        });
    })
    data.customCommandRegistry.registerCommand({
        name: 'drk:ahoption',
        description: 'Test Command',
        permissionLevel: 2,
        cheatsRequired: false
    }, (origin, amount) => {
        const player = origin.sourceEntity;
        if (!(player instanceof Player)) return;
        system.run(() => {
            AHOption(player);
        });
    })
})

system.runInterval(() => {
    for (const player of world.getPlayers()) {
        const money = world.scoreboard.getObjective('money').getScore(player.scoreboardIdentity) ?? 0;
        const database = Money.getMoney(player.name);
        if (money > database || money < database) {
            world.setDynamicProperty('money:' + player.name, money);
        }
    }
}, 40)

world.afterEvents.playerSpawn.subscribe(data => {
    const player = data.player;
    if (!data.initialSpawn) return;
    system.run(() => {
        try {
            const score = world.scoreboard.getObjective('money').hasParticipant(player);
        } catch {
            world.getDimension('overworld').runCommand(`scoreboard players set "${player.name}" money 0`)
        }
    })
})