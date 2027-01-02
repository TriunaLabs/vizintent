import { z } from 'zod';
import { AccessDeniedError, bindPolicy, fileFormat, matchesScope } from './access-policy.mjs';
import { makeFile } from './downloads.mjs';
const field = z.string().min(1).max(128).refine(k => !['__proto__', 'prototype', 'constructor', 'subjects', 'Disclosure'].includes(k));
const label = z.string().min(1).max(256).refine(s => !!s.trim());
const measure = z.strictObject({ subjects: z.int().nonnegative(), sum: z.number().nullable() });
const buckets = z.array(z.strictObject({ label, subjects: z.int().positive(), measures: z.record(field, measure) })).max(1000);
const summarySchema = z.strictObject({
    schema: z.literal('vizintent-summary/1'), status: z.enum(['empty', 'complete', 'partial', 'suppressed']),
    groupBy: field, measures: z.array(field).max(12), minSubjects: z.int().min(2).max(1000000),
    groups: z.array(z.strictObject({ label, subjects: z.int().positive(), sums: z.record(field, z.number().nullable()) })).max(1000)
});
function deny() { throw new AccessDeniedError(); }
function exact(o, keys) {
    return Object.keys(o).length === keys.length && keys.every(k => Object.hasOwn(o, k));
}
export function validateSummary(input) {
    try {
        const r = summarySchema.parse(input);
        if (new Set([r.groupBy, ...r.measures]).size !== r.measures.length + 1 ||
            new Set(r.groups.map(g => g.label)).size !== r.groups.length ||
            (!!r.groups.length) !== ['complete', 'partial'].includes(r.status))
            deny();
        for (const g of r.groups)
            if (g.subjects < r.minSubjects || !exact(g.sums, r.measures))
                deny();
        return r;
    }
    catch {
        deny();
    }
}
function authorize(access) {
    const binding = bindPolicy(access);
    const { role, policy, scope, can } = binding;
    const report = role.summary;
    if (!report || !can('aggregate') || role.actions.some(a => a !== 'aggregate' && a !== 'export') ||
        role.masks || role.download?.columns || role.download?.bulk)
        deny();
    const { subject, groupBy, measures } = report;
    if (!['pii', 'private'].includes(policy.fields[subject] ?? '') || subject === policy.tenant)
        deny();
    const columns = [groupBy, ...measures];
    if (new Set(columns).size !== columns.length || columns.length !== role.columns.length ||
        columns.some(k => !field.safeParse(k).success || !role.columns.includes(k) || policy.fields[k] !== 'public' || Object.hasOwn(scope, k)))
        deny();
    return { ...binding, plan: { ...report, scope } };
}
// Only this function can turn intermediate stats into a releasable summary.
function release(plan, raw) {
    const { minSubjects, groupBy, measures } = plan;
    const checked = buckets.parse(raw);
    const groups = [];
    const seen = new Set();
    for (const b of checked) {
        if (seen.has(b.label) || !exact(b.measures, measures))
            deny();
        seen.add(b.label);
        let safe = b.subjects >= minSubjects;
        for (const stat of Object.values(b.measures)) {
            if (stat.subjects > b.subjects || (stat.subjects === 0) !== (stat.sum === null))
                deny();
            if (stat.subjects > 0 && stat.subjects < minSubjects)
                safe = false;
        }
        if (safe)
            groups.push({ label: b.label, subjects: b.subjects, sums: Object.fromEntries(measures.map(k => [k, b.measures[k].sum])) });
    }
    const hidden = checked.length - groups.length;
    // Never release a lone suppressed bucket alongside all its siblings.
    groups.sort((a, b) => a.label < b.label ? -1 : a.label > b.label ? 1 : 0);
    if (hidden === 1 && groups.length) {
        const smallest = Math.min(...groups.map(g => g.subjects));
        groups.splice(groups.findIndex(g => g.subjects === smallest), 1);
    }
    const status = !checked.length ? 'empty' : !hidden ? 'complete' : groups.length ? 'partial' : 'suppressed';
    return validateSummary({ schema: 'vizintent-summary/1', status, groupBy, measures, minSubjects, groups });
}
const sources = new WeakMap();
export function summarySource(provider) {
    return sources.get(provider?.assertAccess) ?? deny();
}
function protectedReport(access, load) {
    const grant = authorize(access);
    const { plan, assertAccess, report, reject } = grant;
    const begin = (signal) => {
        signal?.throwIfAborted();
        assertAccess();
        return load(structuredClone(plan), signal);
    };
    function finish(raw, signal) {
        signal?.throwIfAborted();
        assertAccess();
        const result = release(plan, raw);
        report('query', 'allow');
        assertAccess();
        return result;
    }
    function summary(signal) {
        try {
            const raw = begin(signal);
            if (Array.isArray(raw))
                return finish(raw, signal);
            return Promise.resolve(raw).then(data => finish(data, signal)).catch(() => {
                signal?.throwIfAborted();
                return reject('query');
            });
        }
        catch {
            signal?.throwIfAborted();
            return reject('query');
        }
    }
    function prepare(input) {
        const { format } = z.strictObject({ format: fileFormat }).parse(input);
        const grantFile = grant.role.download;
        if (!grant.can('export') || !grantFile?.formats.includes(format))
            deny();
        return (result) => {
            if (result.groups.length > grantFile.maxRows)
                deny();
            const rows = result.groups.map(g => ({ [plan.groupBy]: g.label, subjects: g.subjects, ...g.sums }));
            return makeFile(format, [plan.groupBy, 'subjects', ...plan.measures], rows, result);
        };
    }
    async function exportData(input, signal) {
        try {
            const encode = prepare(input);
            const result = release(plan, await begin(signal));
            signal?.throwIfAborted();
            assertAccess();
            const file = await encode(result);
            signal?.throwIfAborted();
            assertAccess();
            report('export', 'allow');
            assertAccess();
            return file;
        }
        catch {
            signal?.throwIfAborted();
            return reject('export');
        }
    }
    sources.set(assertAccess, { policy: grant.policy, role: grant.user.role, scope: plan.scope, assertAccess, read: summary, prepare });
    return { summary, assertAccess, exportData };
}
/** The backend is trusted to apply the complete fixed scope and count distinct contributors. */
export function createSummaryAdapter(access, execute) {
    return protectedReport(access, execute);
}
function collect(records, plan) {
    const result = new Map();
    let idType;
    for (const record of records) {
        if (!matchesScope(record, plan.scope))
            continue;
        const read = (k) => Object.hasOwn(record, k) ? record[k] : null;
        const key = read(plan.groupBy), id = read(plan.subject);
        if (typeof key !== 'string' || !key.trim() || key.length > 256)
            deny();
        if (typeof id === 'string' ? !id.trim() : typeof id !== 'number' || !Number.isSafeInteger(id))
            deny();
        idType ??= typeof id;
        if (idType !== typeof id)
            deny();
        const subject = id;
        let g = result.get(key);
        if (!g) {
            if (result.size >= 1000)
                deny();
            g = { subjects: new Set(), values: new Map(plan.measures.map(k => [k, { ids: new Set(), sum: 0 }])) };
            result.set(key, g);
        }
        // Distinct sets only need to distinguish a threshold for each non-null measure.
        g.subjects.add(subject);
        for (const [k, stat] of g.values) {
            const v = read(k);
            if (v == null)
                continue;
            if (typeof v !== 'number' || !Number.isFinite(v))
                deny();
            if (stat.ids.size < plan.minSubjects)
                stat.ids.add(subject);
            stat.sum += v;
        }
    }
    return [...result].map(([label, g]) => ({ label, subjects: g.subjects.size, measures: Object.fromEntries([...g.values].map(([k, v]) => [k, { subjects: v.ids.size, sum: v.ids.size ? v.sum : null }])) }));
}
export function createSummaryProvider(records, access) {
    const provider = protectedReport(access, plan => collect(records, plan));
    return { ...provider, summary: (signal) => provider.summary(signal) };
}
/** A deliberately separate Explorer with no row, drill, search or restore API. */
export function createSummaryExplorer(records, access) {
    const provider = createSummaryProvider(records, access);
    return { snapshot: () => provider.summary(), exportData: provider.exportData, assertAccess: provider.assertAccess };
}
