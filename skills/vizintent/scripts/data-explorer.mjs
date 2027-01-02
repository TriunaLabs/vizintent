import { rowDownload } from './downloads.mjs';
import { AccessDeniedError, bindAccess, matchesScope, projectRow } from './access-policy.mjs';
import { z } from 'zod';
const field = z.string().min(1).refine(s => s.trim() === s && !['__proto__', 'prototype', 'constructor'].includes(s));
const scalar = z.union([z.string(), z.number(), z.boolean()]);
const sort = z.strictObject({ column: field, direction: z.enum(['asc', 'desc']) });
const range = z.strictObject({ min: z.number().optional(), max: z.number().optional() })
    .refine(r => r.min === undefined || r.max === undefined || r.min <= r.max, 'Reversed range.');
export const dataQuerySchema = z.strictObject({
    page: z.int().positive(), pageSize: z.int().min(1).max(500), sort: sort.nullable(),
    search: z.string().max(500), filters: z.record(field, z.array(scalar)), ranges: z.record(field, range),
    path: z.array(scalar), selected: z.string().nullable()
});
export function dataQuery(patch = {}) {
    return dataQuerySchema.parse({ page: 1, pageSize: 25, sort: null, search: '', filters: {}, ranges: {}, path: [], selected: null, ...patch });
}
function unique(names) {
    if (new Set(names).size !== names.length)
        throw Error('Duplicate column in a field list.');
    return names.map(name => field.parse(name));
}
const collator = new Intl.Collator('en', { numeric: true, sensitivity: 'base' });
function compare(a, b) {
    if (typeof a === 'number' && typeof b === 'number')
        return a - b;
    if (typeof a !== typeof b)
        return typeof a < typeof b ? -1 : 1;
    return collator.compare(String(a), String(b));
}
/** Cache just the most recent filtered population and ordering, never every page. */
export function createDataProvider(records, config) {
    const guard = 'access' in config ? bindAccess(config, config.access) : undefined;
    let source;
    try {
        if (guard) {
            const { plan } = guard;
            const authorized = records.filter(r => matchesScope(r, plan.scope)).map(r => projectRow(r, plan));
            source = localProvider(authorized, plan);
        }
        else
            source = localProvider(records, config);
    }
    catch (error) {
        if (guard)
            throw new AccessDeniedError();
        throw error;
    }
    function run(input, signal, operation) {
        signal?.throwIfAborted();
        if (!guard) {
            if (operation !== 'query')
                throw new AccessDeniedError();
            return source.query(input, signal);
        }
        try {
            const q = dataQuerySchema.parse(input);
            guard.check(q, operation);
            return guard.complete(source.query(q, signal), operation);
        }
        catch {
            if (operation === 'file')
                throw new AccessDeniedError();
            return guard.reject(operation);
        }
    }
    return {
        exportData: rowDownload(guard, run),
        query: (q, signal) => run(q, signal, 'query'),
        exportPage: (q, signal) => run(q, signal, 'export').rows,
        assertAccess: () => guard?.assertAccess()
    };
}
function localProvider(records, config) {
    const key = config.key;
    const columns = unique(config.columns);
    const measures = unique(config.measures ?? []);
    const facets = unique(config.facets ?? []);
    const levels = unique(config.levels ?? []);
    const search = unique(config.search ?? []);
    const bound = new Set(columns);
    const numeric = new Set(measures);
    const required = new Set([...levels, key]);
    for (const name of [key, ...measures, ...levels, ...facets, ...search])
        if (!bound.has(name))
            throw Error('Unbound column ' + name);
    const ids = new Set();
    const rows = [];
    const terms = [];
    for (const record of records) {
        const row = {};
        for (const name of columns) {
            const v = Object.hasOwn(record, name) ? record[name] : null;
            if (v == null) {
                if (required.has(name))
                    throw Error('Missing key or level in ' + name);
                row[name] = null;
                continue;
            }
            if (typeof v === 'number' ? !Number.isFinite(v) : numeric.has(name) || typeof v !== 'string' && typeof v !== 'boolean')
                throw Error('Invalid scalar or measure in ' + name);
            row[name] = v;
        }
        const id = String(row[key]);
        if (!id.trim() || typeof row[key] === 'boolean' || ids.has(id))
            throw Error('Expected a unique numeric or text key.');
        ids.add(id);
        rows.push(row);
        if (search.length)
            terms.push(search.map(c => row[c] ?? '').join('\n').toLowerCase());
    }
    const empty = () => Object.fromEntries(measures.map(k => [k, 0]));
    const stats = () => Object.fromEntries(measures.map(k => [k, { count: 0, sum: 0, mean: null, min: null, max: null }]));
    function add(s, value) {
        s.sum += value;
        s.count++;
        s.min = Math.min(s.min ?? value, value);
        s.max = Math.max(s.max ?? value, value);
    }
    function population(q) {
        if (q.path.length > levels.length)
            throw Error('Too many drill levels.');
        const facetsInUse = Object.entries(q.filters).map(([k, values]) => {
            if (!facets.includes(k))
                throw Error('Unknown facet ' + k);
            return { key: k, set: new Set(values) };
        });
        const ranges = Object.entries(q.ranges);
        for (const [k] of ranges)
            if (!numeric.has(k))
                throw Error('Unknown measure ' + k);
        const needle = q.search.trim().toLowerCase();
        if (needle && !search.length)
            throw Error('No searchable columns.');
        const level = levels[q.path.length] ?? null;
        const groups = new Map();
        const sums = empty(), aggregates = stats();
        const matches = [];
        for (let i = 0; i < rows.length; i++) {
            const row = rows[i];
            if (needle && !terms[i].includes(needle))
                continue;
            if (q.path.some((v, n) => row[levels[n]] !== v))
                continue;
            if (facetsInUse.some(({ key, set }) => set.size && !set.has(row[key])))
                continue;
            if (ranges.some(([k, r]) => {
                const n = row[k];
                return typeof n !== 'number' || r.min !== undefined && n < r.min || r.max !== undefined && n > r.max;
            }))
                continue;
            matches.push(row);
            let group;
            if (level) {
                const value = row[level];
                group = groups.get(value);
                if (!group) {
                    group = { value, count: 0, sums: empty(), aggregates: stats() };
                    groups.set(value, group);
                }
                group.count++;
            }
            for (const k of measures) {
                const v = row[k];
                if (typeof v !== 'number')
                    continue;
                add(aggregates[k], v);
                if (group)
                    add(group.aggregates[k], v);
            }
        }
        for (const totals of [{ aggregates, sums }, ...groups.values()]) {
            for (const k of measures) {
                const value = totals.aggregates[k];
                if (!Number.isFinite(value.sum))
                    throw Error('Non-finite aggregate.');
                value.mean = value.count ? value.sum / value.count : null;
                totals.sums[k] = value.sum;
            }
        }
        return { matches, level, groups: [...groups.values()], sums, aggregates };
    }
    let cached;
    let lastScope = '', lastSort = '', ordered = [];
    function query(input, signal) {
        signal?.throwIfAborted();
        const q = dataQuerySchema.parse(input);
        const { search, filters, ranges, path, sort } = q;
        if (sort && !bound.has(sort.column))
            throw Error('Unknown sort column.');
        const scope = JSON.stringify({ search, filters, ranges, path });
        if (!cached || scope !== lastScope) {
            cached = population(q);
            lastScope = scope;
            lastSort = '';
        }
        const { matches, groups, sums, level, aggregates } = cached;
        const order = JSON.stringify(sort);
        if (lastSort !== order) {
            ordered = sort ? [...matches].sort((l, r) => {
                const a = l[sort.column], b = r[sort.column];
                if (a == null || b == null)
                    return a == null ? (b == null ? 0 : 1) : -1;
                return (sort.direction === 'desc' ? -1 : 1) * compare(a, b);
            }) : matches;
            lastSort = order;
        }
        const pages = Math.ceil(ordered.length / q.pageSize);
        q.page = Math.min(q.page, Math.max(1, pages));
        const start = (q.page - 1) * q.pageSize;
        const selected = q.selected === null ? null : matches.find(r => String(r[key]) === q.selected) ?? null;
        if (!selected)
            q.selected = null;
        return structuredClone({ query: q, total: rows.length, matched: matches.length, pages, level, groups, sums, aggregates,
            rows: ordered.slice(start, start + q.pageSize), selected });
    }
    return { query };
}
/** Local controller. Changing the population or sort starts at page one. */
export function createDataExplorer(records, config) {
    const provider = createDataProvider(records, config);
    const initial = dataQuery({ pageSize: config.pageSize ?? 25, sort: config.sort ?? null });
    let current = provider.query(initial);
    const snapshot = () => { provider.assertAccess(); return structuredClone(current); };
    function restore(input) {
        current = provider.query(input);
        return snapshot();
    }
    function update(patch) {
        const restart = ['search', 'filters', 'ranges', 'path', 'sort', 'pageSize'].some(k => Object.hasOwn(patch, k));
        return restore({ ...current.query, ...restart ? { page: 1, selected: null } : {}, ...patch });
    }
    return {
        snapshot, save: () => snapshot().query, restore, update,
        exportPage: () => provider.exportPage(current.query),
        exportData: (input, signal) => provider.exportData({ ...input, query: { ...current.query, selected: null } }, signal),
        reset: () => restore(initial),
        page: (page) => update({ page, selected: null }),
        pageSize: (pageSize) => update({ pageSize }),
        sort: (column, direction = 'asc') => update({ sort: { column, direction } }),
        search: (search) => update({ search }),
        filter(column, values) {
            const filters = { ...current.query.filters, [column]: [...values] };
            if (!values.length)
                delete filters[column];
            return update({ filters });
        },
        range(column, min, max) {
            const ranges = { ...current.query.ranges, [column]: { min, max } };
            if (min === undefined && max === undefined)
                delete ranges[column];
            return update({ ranges });
        },
        drill(value) {
            provider.assertAccess();
            if (!current.groups.some(g => g.value === value))
                throw Error('Select a visible group.');
            return update({ path: [...current.query.path, value] });
        },
        back: (depth = Math.max(0, current.query.path.length - 1)) => {
            if (!Number.isInteger(depth) || depth < 0 || depth > current.query.path.length)
                throw Error('Invalid drill depth.');
            return update({ path: current.query.path.slice(0, depth) });
        },
        select: (value) => update({ selected: value == null ? null : String(value) })
    };
}
export { renderDataTable, inlineSparkline } from './data-table.mjs';
