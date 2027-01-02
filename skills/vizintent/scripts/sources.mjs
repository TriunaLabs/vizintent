import { profile } from './profile.mjs';
export function tableSource(id, rows, label = id) {
    const copy = structuredClone(rows);
    return { id, label, read: () => structuredClone(copy) };
}
/** Fix addresses and credentials in the host. The model has no URL or query parameter. */
export function jsonSource({ id, url, label = id, headers, select, fetch: load = globalThis.fetch }) {
    const u = new URL(url);
    if (u.username || u.password || u.hash || !(u.protocol === 'https:' ||
        u.protocol === 'http:' && ['127.0.0.1', 'localhost', '[::1]'].includes(u.hostname)))
        throw Error('Use a fixed HTTPS or loopback JSON source.');
    return { id, label, async read(signal) {
            const response = await load(u.href, { headers: { accept: 'application/json', ...headers }, redirect: 'error',
                method: 'GET', cache: 'no-store', credentials: 'omit', referrerPolicy: 'no-referrer', signal });
            if (!response.ok || !response.body)
                throw Error('Source unavailable.');
            const reader = response.body.getReader(), decoder = new TextDecoder();
            let bytes = 0, text = '';
            try {
                while (true) {
                    const { done, value } = await reader.read();
                    if (done)
                        break;
                    bytes += value.length;
                    if (bytes > 2000000) {
                        await reader.cancel();
                        throw Error('JSON exceeds two megabytes.');
                    }
                    text += decoder.decode(value, { stream: true });
                }
            }
            finally {
                reader.releaseLock();
            }
            const payload = JSON.parse(text + decoder.decode());
            return select ? select(payload) : payload;
        } };
}
export function checkedRows(rows) {
    if (!Array.isArray(rows) || rows.length < 1 || rows.length > 500)
        throw Error('Expected between 1 and 500 rows.');
    let size = 0;
    for (const row of rows) {
        if (!row || typeof row !== 'object' || Array.isArray(row))
            throw Error('Expected flat records.');
        for (const [k, v] of Object.entries(row)) {
            if (k.length > 80 || !k.trim() || k !== k.trim() || /[\x00-\x1f]/.test(k) ||
                !(v === null || typeof v === 'boolean' || typeof v === 'number' && Number.isFinite(v) || typeof v === 'string' && v.length <= 1000))
                throw Error('Expected short column names and scalar cells.');
            size += k.length + String(v).length;
            if (size > 1000000)
                throw Error('Input is too large.');
        }
    }
    const fields = profile(rows).fields;
    if (fields.length > 24)
        throw Error('Use up to 24 columns.');
    return fields.map(({ name, type }) => ({ name, type }));
}
