import { z } from 'zod';
import { dataQuery, dataQuerySchema } from './data-explorer.mjs';
export { dataQuery, dataQuerySchema, createDataProvider } from './data-explorer.mjs';
const count = z.int().nonnegative();
const scalar = z.union([z.string(), z.number(), z.boolean()]);
const name = z.string().min(1).refine(s => !['__proto__', 'constructor', 'prototype'].includes(s));
const row = z.record(name, scalar.nullable());
const totals = {
    sums: z.record(name, z.number()),
    aggregates: z.record(name, z.strictObject({
        count, sum: z.number(), min: z.number().nullable(), max: z.number().nullable(), mean: z.number().nullable()
    })).optional()
};
const pageSchema = z.strictObject({
    query: dataQuerySchema, total: count, matched: count, pages: count, rows: z.array(row).max(500),
    level: z.string().nullable(), groups: z.array(z.strictObject({ value: scalar, count, ...totals })),
    selected: row.nullable(), ...totals
});
/** Check the shape, scope and effective page before accepting an asynchronous response. */
export function validateDataPage(result, request) {
    const page = pageSchema.parse(result);
    const pages = Math.ceil(page.matched / request.pageSize);
    const index = Math.min(request.page, Math.max(pages, 1));
    const expected = { ...request, page: index, selected: page.selected === null ? null : request.selected };
    const ordered = (_key, value) => value && typeof value === 'object' && !Array.isArray(value)
        ? Object.fromEntries(Object.entries(value).sort(([a], [b]) => a < b ? -1 : a > b ? 1 : 0)) : value;
    if (page.matched > page.total || page.pages !== pages ||
        page.rows.length !== Math.min(request.pageSize, page.matched - (index - 1) * request.pageSize) ||
        (page.selected !== null && (request.selected === null || !page.matched)) ||
        JSON.stringify(expected, ordered) !== JSON.stringify(page.query, ordered) ||
        (page.level === null ? page.groups.length > 0 : page.groups.reduce((a, g) => a + g.count, 0) !== page.matched))
        throw Error('Query response does not match request.');
    return page;
}
/** A single-reader session. Abort superseded requests, including providers that ignore signals. */
export function createQuerySession(provider, { initial = {}, timeoutMs = 30000 } = {}) {
    if (!Number.isInteger(timeoutMs) || timeoutMs < 1 || timeoutMs > 300000)
        throw Error('Invalid query timeout.');
    const first = dataQuery(initial);
    let desired = first;
    let current;
    let active;
    function cancel() {
        active?.abort();
        active = undefined;
        desired = current?.query ?? first;
    }
    async function run(input) {
        const q = dataQuerySchema.parse(input);
        active?.abort();
        const controller = active = new AbortController();
        const { signal } = controller;
        desired = q;
        const timer = setTimeout(() => controller.abort(new DOMException('Query timed out.', 'TimeoutError')), timeoutMs);
        const stopped = new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
        try {
            const request = Promise.resolve().then(() => {
                signal.throwIfAborted();
                return provider.query(structuredClone(q), signal);
            });
            const page = validateDataPage(await Promise.race([request, stopped]), q);
            signal.throwIfAborted();
            current = page;
            desired = page.query;
            return structuredClone(page);
        }
        catch (error) {
            if (active === controller)
                desired = current?.query ?? first;
            throw error;
        }
        finally {
            clearTimeout(timer);
            if (active === controller)
                active = undefined;
        }
    }
    function update(patch) {
        const restart = ['pageSize', 'search', 'sort', 'path', 'filters', 'ranges'].some(k => Object.hasOwn(patch, k));
        return run({ ...desired, ...restart ? { page: 1, selected: null } : {}, ...patch });
    }
    return {
        update, restore: run, refresh: () => run(desired), reset: () => run(first), cancel,
        pending: () => !!active, save: () => structuredClone(desired), snapshot: () => structuredClone(current),
        page: (page) => update({ page, selected: null }),
        pageSize: (pageSize) => update({ pageSize }),
        sort: (column, direction = 'asc') => update({ sort: { column, direction } }),
        search: (search) => update({ search }),
        filter: (column, values) => {
            const filters = { ...desired.filters, [column]: [...values] };
            if (!values.length)
                delete filters[column];
            return update({ filters });
        },
        async drill(value) {
            if (active || !current?.groups.some(g => g.value === value))
                throw Error('Choose a group in the completed page.');
            return update({ path: [...current.query.path, value] });
        },
        async back(depth = Math.max(0, desired.path.length - 1)) {
            if (!Number.isInteger(depth) || depth < 0 || depth > desired.path.length)
                throw Error('Invalid depth.');
            return update({ path: desired.path.slice(0, depth) });
        },
        select: (value) => update({ selected: value == null ? null : String(value) })
    };
}
const media = 'application/json';
const version = 'vizintent-query/1';
async function json(body, limit) {
    if (!body)
        throw Error('Empty query message.');
    const reader = body.getReader();
    const decoder = new TextDecoder();
    let bytes = 0, text = '';
    try {
        for (;;) {
            const { done, value } = await reader.read();
            if (done)
                break;
            bytes += value.byteLength;
            if (bytes > limit) {
                await reader.cancel();
                throw Error('Query message exceeds size limit.');
            }
            text += decoder.decode(value, { stream: true });
        }
        return JSON.parse(text + decoder.decode());
    }
    finally {
        reader.releaseLock();
    }
}
function isJSON(h) {
    return h.get('content-type')?.split(';')[0]?.trim().toLowerCase() === media;
}
export function httpProvider({ url, headers, credentials = 'same-origin', fetch: send = globalThis.fetch }) {
    const endpoint = new URL(url, globalThis.location?.href);
    if (endpoint.username || endpoint.password || endpoint.hash ||
        !(endpoint.protocol === 'https:' || endpoint.protocol === 'http:' && ['localhost', '127.0.0.1', '[::1]'].includes(endpoint.hostname)))
        throw Error('Choose an HTTPS or loopback endpoint.');
    return { async query(input, signal) {
            const query = dataQuerySchema.parse(input);
            const response = await send(endpoint.href, { method: 'POST', signal, credentials, cache: 'no-store', redirect: 'error',
                headers: { ...headers, accept: media, 'content-type': media }, body: JSON.stringify({ schema: version, query }) });
            if (!response.ok || !isJSON(response.headers))
                throw Error('Query endpoint failed (' + response.status + ').');
            const result = await json(response.body, 8 * 1024 * 1024);
            if (result?.schema !== version)
                throw Error('Unsupported response schema.');
            return validateDataPage(result.page, query);
        } };
}
/** Resolve a new authorized scope for each request. Returning null denies the entire query. */
export function createQueryHandler(resolve) {
    const envelope = z.strictObject({ schema: z.literal(version), query: dataQuerySchema });
    return async (request) => {
        const reply = (status, value) => Response.json(value, { status, headers: {
                'cache-control': 'no-store', 'x-content-type-options': 'nosniff'
            } });
        if (request.method !== 'POST')
            return reply(405, { error: 'POST required' });
        if (!isJSON(request.headers))
            return reply(415, { error: 'JSON required' });
        let provider;
        try {
            provider = await resolve(request);
        }
        catch {
            return reply(403, { error: 'Access denied' });
        }
        if (!provider)
            return reply(403, { error: 'Access denied' });
        let query;
        try {
            query = envelope.parse(await json(request.body, 65536)).query;
        }
        catch {
            return reply(400, { error: 'Invalid query' });
        }
        try {
            request.signal.throwIfAborted();
            const result = await provider.query(structuredClone(query), request.signal);
            return reply(200, { schema: version, page: validateDataPage(result, query) });
        }
        catch {
            return reply(422, { error: 'Query unavailable' });
        }
    };
}
