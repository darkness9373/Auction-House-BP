import { Container, ItemStack, world } from "@minecraft/server";

class Extra {
    /**
     * 
     * @param {number} value 
     */
    metricNumber(value) {
        const types = ['', 'k', 'M', 'B', 'T', 'Quad', 'Quin', 'Sext', 'Sept', 'Oct', 'Non', 'Dec']
        const selectType = (Math.log10(value) / 3) | 0;
        if (selectType == 0) return value;
        let scaled = value / Math.pow(10, selectType * 3)
        return scaled.toFixed(1) + types[selectType]
    }
    /**
     * 
     * @param {string} id 
     */
    formatName(id) {
        const exeptions = ['of', 'the', 'and', 'or', 'to']

        return id
            .split(':').pop()
            .replace(/_/g, " ")
            .split(' ')
            .map((word, index) => {
                if (index !== 0 && exeptions.includes(word)) {
                    return word;
                }
                return word.charAt(0).toUpperCase() + word.slice(1)
            })
            .join(' ')
    }
    /**
     * 
     * @param {number} seconds
     */
    convertTime(seconds) {
        let day = Math.floor(seconds / 86400)
        seconds %= 86400
        let h = Math.floor(seconds / 3600)
        seconds %= 3600
        let m = Math.floor(seconds / 60)
        let s = seconds % 60

        let second = this.pad(s)
        let minute = this.pad(m)
        let hour = this.pad(h)

        return { day, hour, minute, second }
    }
    /**
     * 
     * @param {number} seconds 
     */
    secToTime(seconds) {
        const day = Math.floor(seconds / 86400);
        const hour = Math.floor((seconds % 86400) / 3600);
        const minute = Math.floor((seconds % 3600) / 60);
        const second = Math.floor(seconds % 60);
        if (day > 0) {
            return `${day} day ${this.pad(hour)}h ${this.pad(minute)}m ${this.pad(second)}s`;
        }
        if (hour > 0) {
            return `${this.pad(hour)}h ${this.pad(minute)}m ${this.pad(second)}s`;
        }
        if (minute > 0) {
            return `${this.pad(minute)}m ${this.pad(second)}s`;
        }
        return `${this.pad(second)}s`;
    }
    pad(num) {
        return String(num).padStart(2, '0')
    }
    numToRoman(num) {
        const roman = [
            [50, 'L'],
            [40, 'XL'],
            [10, 'X'],
            [9, 'IX'],
            [5, 'V'],
            [4, 'IV'],
            [1, 'I']
        ]
        let result = '';
        for (const [value, symbol] of roman) {
            while (num >= value) {
                result += symbol;
                num -= value
            }
        }
        return result;
    }
    /**
     * 
     * @param {Container} container 
     * @param {string} typeId 
     * @param {number} amount 
     * @param {(item: ItemStack) => void} [modify] 
     * @returns {ItemStack[]}
     */
    addItemAmount(container, typeId, amount, modify) {
        const leftovers = [];
        while (amount > 0) {
            const stack = new ItemStack(typeId);
            const give = Math.min(amount, stack.maxAmount);
            stack.amount = give;
            if (modify) {
                modify(stack);
            }
            const leftover = container.addItem(stack);
            if (leftover) leftovers.push(leftover);
            amount -= give;
        }
        return leftovers;
    }
    /**
     * 
     * @param {number} value
     */
    formatCurrency(value, separator = '.') {
        const currency = world.getDynamicProperty('currency') ?? '$'
        return `${currency}${String(value).replace(/\B(?=(\d{3})+(?!\d))/g, separator)}`;
    }
}

export default new Extra();