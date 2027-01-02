import { createSummaryAdapter } from './summary.mjs';
import { rowDownload } from './downloads.mjs';
import { bindAccess, AccessDeniedError } from './access-policy.mjs';
import { Worker } from 'node:worker_threads';
import { z } from 'zod';
import { dataQuerySchema } from './data-explorer.mjs';
import { validateDataPage } from './query.mjs';
const id = z.string().regex(/^[a-zA-Z_][a-zA-Z0-9_]{0,79}$/).refine(k => !['constructor', 'prototype', '__proto__'].includes(k));
const list = z.array(id).max(64).refine(a => new Set(a).size === a.length);
const options = z.strictObject({
    file: z.string().min(1), table: id, key: id, columns: list, levels: list.optional(), facets: list.optional(),
    search: list.optional(), measures: list.optional(), scope: z.record(id, z.union([z.string(), z.number()])).optional(),
    maxGroups: z.int().min(1).max(1000).optional(), timeoutMs: z.int().positive().max(300000).optional()
});
/** The host fixes the database, scope and projection. Every query uses one read-only worker. */
export function sqliteProvider(config) {
    const { access, ...database } = config;
    let spec = options.parse(database);
    if (spec.scope && Object.keys(spec.scope).length === 0)
        throw Error('Empty provider scope.');
    const guard = 'access' in config ? bindAccess(spec, access) : undefined;
    if (guard) {
        const { columns, levels, facets, search, measures, scope } = guard.plan;
        const names = new Set([...spec.columns, ...Object.keys(access.policy.fields), ...Object.keys(spec.scope ?? {}), ...Object.keys(scope)]);
        if (new Set([...names].map(k => k.toLowerCase())).size !== names.size)
            throw new AccessDeniedError();
        for (const [k, v] of Object.entries(scope)) {
            if (spec.scope && Object.hasOwn(spec.scope, k) && spec.scope[k] !== v)
                throw new AccessDeniedError();
        }
        spec = options.parse({ ...spec, columns, levels, facets, search, measures, scope: { ...spec.scope, ...scope } });
    }
    const { key, columns, levels = [], facets = [], measures = [], search = [] } = spec;
    for (const name of [key, ...levels, ...facets, ...measures, ...search]) {
        if (!columns.includes(name))
            throw Error('Unbound provider column.');
    }
    async function execute(input, signal) {
        signal?.throwIfAborted();
        const q = dataQuerySchema.parse(input);
        if ((q.sort && !columns.includes(q.sort.column)) || q.path.length > levels.length ||
            (q.search.trim() && !search.length) || Object.keys(q.ranges).some(k => !measures.includes(k)) ||
            Object.keys(q.filters).some(k => !facets.includes(k)) ||
            Object.values(q.filters).flat().length > 500)
            throw Error('Unsupported query field or size.');
        return workerTask({ spec, query: q, masks: guard?.plan.masks }, spec.timeoutMs, signal, m => validateDataPage(m, q));
    }
    async function run(input, signal, operation) {
        signal?.throwIfAborted();
        if (!guard) {
            if (operation !== 'query')
                throw new AccessDeniedError();
            return execute(input, signal);
        }
        try {
            const q = dataQuerySchema.parse(input);
            guard.check(q, operation);
            const page = await execute(q, signal);
            signal?.throwIfAborted();
            return guard.complete(page, operation);
        }
        catch {
            signal?.throwIfAborted();
            if (operation === 'file')
                throw new AccessDeniedError();
            return guard.reject(operation);
        }
    }
    return { exportData: rowDownload(guard, run), query: (q, signal) => run(q, signal, 'query'), assertAccess: () => guard?.assertAccess(),
        exportPage: async (q, signal) => (await run(q, signal, 'export')).rows };
}
function workerTask(workerData, timeoutMs, signal, validate) {
    return new Promise((resolve, reject) => {
        const worker = new Worker(new URL('./query-worker.mjs', import.meta.url), {
            workerData, execArgv: []
        });
        const abort = () => finish(signal?.reason ?? new Error('Query cancelled.'));
        let done = false;
        function finish(error, page) {
            if (done)
                return;
            done = true;
            signal?.removeEventListener('abort', abort);
            clearTimeout(timer);
            void worker.terminate();
            if (error || !page)
                reject(error ?? new Error('SQLite query failed.'));
            else
                resolve(page);
        }
        const timer = setTimeout(() => finish(new DOMException('SQLite query timed out.', 'TimeoutError')), timeoutMs ?? 30000);
        worker.once('error', () => finish(Error('SQLite worker failed. Check Node and database support.')));
        worker.once('exit', () => finish(Error('SQLite worker stopped.')));
        worker.once('message', message => {
            if (message?.overflow)
                return finish(Error('Group limit exceeded. Use a narrower filter.'));
            try {
                finish(undefined, validate(message));
            }
            catch {
                finish(Error('SQLite query failed. Check the configured view and bindings.'));
            }
        });
        signal?.addEventListener('abort', abort, { once: true });
    });
}
const summaryOptions = options.pick({ table: true, file: true, scope: true, timeoutMs: true, maxGroups: true });
export function sqliteSummaryProvider(config) {
    const { access, ...db } = config;
    const fixed = summaryOptions.parse(db);
    if (fixed.scope && !Object.keys(fixed.scope).length)
        throw new AccessDeniedError();
    const provider = createSummaryAdapter(access, (plan, signal) => {
        const names = new Set([...Object.keys(access.policy.fields), ...Object.keys(plan.scope), ...Object.keys(fixed.scope ?? {})]);
        if (new Set([...names].map(k => k.toLowerCase())).size !== names.size)
            throw new AccessDeniedError();
        for (const k of [plan.groupBy, plan.subject, ...plan.measures, ...Object.keys(plan.scope)])
            id.parse(k);
        for (const [k, v] of Object.entries(plan.scope)) {
            if (fixed.scope && Object.hasOwn(fixed.scope, k) && fixed.scope[k] !== v)
                throw new AccessDeniedError();
        }
        const spec = { ...fixed, scope: { ...fixed.scope, ...plan.scope } };
        return workerTask({ spec, summary: plan }, spec.timeoutMs, signal, result => {
            if (!Array.isArray(result))
                throw new AccessDeniedError();
            return result;
        });
    });
    return { ...provider, async summary(signal) { return provider.summary(signal); } };
}
