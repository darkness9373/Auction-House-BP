import { Container } from '@minecraft/server';
import { ActionFormData } from '@minecraft/server-ui';
import { typeIdToDataId, typeIdToID } from './typeIds.js';
import { custom_content, custom_content_keys, number_of_custom_items } from './constants.js';

class MobileFormData {
    #titleText;
    #buttonArray;
    constructor() {
        this.#titleText = '';
        this.#buttonArray = [];
    }
    title(text) {
        this.#titleText = String(text ?? '');
        return this;
    }
    button({
        text = '',
        icon = '',
        enchanted = false
    } = {}) {
        if (icon.length <= 0) {
            this.#buttonArray.push({
                text: String(text),
                icon: '',
                enchanted: false
            })
            return this;
        }
        const targetTexture = custom_content_keys.has(icon) ? custom_content[icon]?.texture : icon;
        const ID = typeIdToDataId.get(targetTexture) ?? typeIdToID.get(targetTexture)
        this.#buttonArray.push({
            text: String(text),
            icon: ID === undefined ? targetTexture : ((ID + (ID < 256 ? 0 : number_of_custom_items)) * 65536) + (enchanted ? 32768 : 0)
        })
        return this;
    }
    getTitle() {
        return this.#titleText;
    }
    getButtons() {
        return [...this.#buttonArray];
    }
    getButton(index) {
        return this.#buttonArray[index];
    }
    get length() {
        return this.#buttonArray.length;
    }
    static encodeButton(button) {
        return `enc#${button.enchanted ? 1 : 0}icon#${button.icon}`;
    }
    static decodeButton(encoded) {
        try {
            const data = JSON.parse(encoded);
            return {
                text: data.t ?? '',
                icon: data.i ?? ''
            }
        } catch {
            return {
                text: '',
                icon: ''
            }
        }
    }
    show(player) {
        const form = new ActionFormData();
        form.title('§m§o§b§i§l§e§r' + this.#titleText);
        for (const button of this.#buttonArray) {
            form.button(button.text, `${button.icon}`);
        }
        return form.show(player);
    }
}

export { MobileFormData }