// Polyfill kecil untuk WebView Android lama yang dipakai kiosk.
const w = window as unknown as Record<string, any>;
const o = Object as any;
const p = Promise as any;

if (typeof w.queueMicrotask !== 'function') {
    w.queueMicrotask = (callback: () => void) => {
        Promise.resolve().then(callback);
    };
}

if (typeof o.hasOwn !== 'function') {
    o.hasOwn = (object: object, property: PropertyKey): boolean =>
        Object.prototype.hasOwnProperty.call(object, property);
}

if (typeof w.structuredClone !== 'function') {
    w.structuredClone = (value: unknown) => JSON.parse(JSON.stringify(value));
}

if (w.crypto && typeof w.crypto.randomUUID !== 'function') {
    w.crypto.randomUUID = () => {
        const bytes = new Uint8Array(16);
        w.crypto.getRandomValues(bytes);
        bytes[6] = (bytes[6] & 0x0f) | 0x40;
        bytes[8] = (bytes[8] & 0x3f) | 0x80;
        const hex = Array.from(bytes as Uint8Array, (byte) => byte.toString(16).padStart(2, '0')).join('');

        return `${hex.slice(0, 8)}-${hex.slice(8, 12)}-${hex.slice(12, 16)}-${hex.slice(16, 20)}-${hex.slice(20)}`;
    };
}

if (typeof p.allSettled !== 'function') {
    p.allSettled = (values: Iterable<unknown>) =>
        Promise.all(
            Array.from(values).map((value) =>
                Promise.resolve(value).then(
                    (result) => ({ status: 'fulfilled', value: result }),
                    (reason) => ({ status: 'rejected', reason }),
                ),
            ),
        );
}
