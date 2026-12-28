globalThis.typeIs = (value, kind) => {
    if (kind === "table") return typeof value === "object" && value !== null;
    return typeof value === kind;
};
globalThis.pairs = (value) => ({
    *[Symbol.iterator]() {
        if (Array.isArray(value)) {
            for (let index = 0; index < value.length; index += 1) yield [index + 1, value[index]];
            return;
        }
        for (const key of Object.keys(value)) yield [key, value[key]];
    },
});
globalThis.math = { floor: Math.floor, max: Math.max, min: Math.min };
Object.defineProperty(Array.prototype, "size", { value() { return this.length; }, configurable: true });
Object.defineProperty(Object.prototype, "size", { value() { return Array.isArray(this) ? this.length : Object.keys(this).length; }, configurable: true });
