import { diagramOptions } from './diagram.mjs';
import { explorerDefinition } from './explorer.mjs';
import { z } from 'zod';
import { parseDocument, stringify } from '#documents';
import { catalog, mappingCatalog, recommend, vocabulary, mappingFacts } from './index.mjs';
import { profile } from './profile.mjs';
const text = z.string().min(1).regex(/\S/);
const fields = z.record(text, text);
const a11y = z.strictObject({ shortDescription: text, longDescription: text });
export const schema = z.strictObject({
    schema: z.literal('vizintent/1'),
    engine: text,
    diagram: diagramOptions.optional(),
    explorer: explorerDefinition.optional(),
    plugin: z.strictObject({ id: text, version: text }).optional(),
    visualization: z.strictObject({
        family: z.enum(['charts', 'diagrams', 'sparklines', 'alternatives', 'explorers']),
        id: text, title: text
    }),
    data: z.strictObject({
        source: text, mode: z.enum(['metadata', 'observed']),
        rowCount: z.int().nonnegative().optional()
    }),
    selection: z.union([
        z.strictObject({ intent: text, fields, facts: z.array(text) }),
        z.strictObject({ mapping: text, fields, facts: z.array(text) })
    ]),
    encoding: fields,
    layout: z.strictObject({ width: z.int().min(300).max(4096), unit: z.string(), scale: z.enum(['shared', 'independent']) }),
    accessibility: a11y,
    decision: z.strictObject({
        reasons: z.array(text).min(1), alternatives: z.array(text), warnings: z.array(text), caution: text
    })
});
export const specSchema = z.toJSONSchema(schema, { target: 'draft-2020-12' });
export function summary(p, fields) {
    if (!p || !('rowCount' in p))
        return p;
    if (!Number.isSafeInteger(p.rowCount) || p.rowCount < 0 || !Array.isArray(p.fields))
        throw Error('Invalid data profile.');
    const out = {};
    for (const [key, name] of Object.entries(fields)) {
        const f = p.fields.find(column => column.name === name);
        if (!f)
            throw Error('Unknown profile field ' + name);
        if (f.missing)
            out.hasMissing = true;
        if (key === 'category') {
            if (f.distinct)
                out.categoryCount = f.distinct;
            if (f.maxLength)
                out.maxLabelLength = f.maxLength;
        }
        if (key === 'series' && f.distinct)
            out.seriesCount = f.distinct;
        if (key === 'time' && f.distinct)
            out.timeCount = f.distinct;
        if (key === 'value' && Number(f.min) < 0)
            out.hasNegative = true;
    }
    return out;
}
function describe(name, title, fields, override) {
    const { time, value, category, series, from, to, step, owner, order, target, low, high, stdDev, threshold, critical } = fields;
    let detail = Object.entries(fields).map(([k, v]) => k + ' uses ' + v).join(', ');
    if (time && value) {
        detail = value + ' by ' + time + (series ? ', grouped by ' + series : '');
        if (target)
            detail += ', compared with ' + target;
        if (low && high)
            detail += ', with a band between ' + low + ' and ' + high;
        if (stdDev)
            detail += ', with one standard deviation (' + stdDev + ') on either side of the mean';
        if (threshold)
            detail += ', with threshold ' + threshold + (critical ? ' and critical limit ' + critical : '');
    }
    else if (category && value)
        detail = value + ' by ' + category + (series ? ', grouped by ' + series : '');
    else if (step)
        detail = step + (order ? ' ordered by ' + order : '') + (owner ? ', grouped by ' + owner : '');
    else if (from && to)
        detail = 'connections from ' + from + ' to ' + to;
    return {
        shortDescription: override?.shortDescription ?? (title === name ? name : title + ' · ' + name),
        longDescription: override?.longDescription ?? name + (detail ? ' showing ' + detail : ' showing the supplied records') + '.'
    };
}
export function specify(input) {
    if (!input || typeof input !== 'object')
        throw TypeError('Expected a visualization request.');
    const { diagram, title, source = 'data', accessibility, width = 760, unit = '', scale = 'shared', data, rows, profile: p, ...options } = input;
    if (data !== undefined && rows !== undefined)
        throw Error('Use data or rows once.');
    const records = (data ?? rows);
    if (records && p !== undefined)
        throw Error('Use records or profile once.');
    if (records)
        profile(records);
    const result = options.mapping !== undefined
        ? recommend({ ...options, rows: records })
        : recommend({ ...options, rows: records, profile: summary(p, options.fields ?? {}) });
    const best = result.recommendation;
    if (!best)
        throw Error(result.question ?? 'Insufficient evidence.');
    if (options.prefer && options.prefer !== best.id && (!('key' in best) || options.prefer !== best.key))
        throw Error('The requested visual is ineligible for these data.');
    if (diagram !== undefined && (!options.mapping || best.family !== 'diagrams'))
        throw Error('Diagram options require a diagram mapping.');
    const selection = 'intent' in result
        ? { intent: result.intent, fields: result.fields, facts: options.facts ?? [] }
        : { mapping: result.recommendation.shape, fields: best.mapping, facts: options.facts ?? [] };
    const used = Object.fromEntries(Object.entries(selection.fields).filter(([, v]) => Object.values(best.mapping).includes(v)));
    const rowCount = records?.length ?? (p && 'rowCount' in p ? p.rowCount : undefined);
    return schema.parse({
        schema: 'vizintent/1', engine: result.version, ...(diagram === undefined ? {} : { diagram }),
        visualization: { family: best.family, id: best.id, title: title ?? best.title },
        data: { source, mode: records ? 'observed' : 'metadata', ...(rowCount === undefined ? {} : { rowCount }) },
        selection, encoding: best.mapping, layout: { width, unit, scale },
        accessibility: describe(best.title, title ?? best.title, used, accessibility),
        decision: {
            reasons: best.reasons.map(r => typeof r === 'string' ? r : r.reason),
            alternatives: result.alternatives.map(c => 'key' in c ? c.key : c.id),
            warnings: result.warnings, caution: best.caution
        }
    });
}
// Check editable specs against the catalog too. Re-evaluate all evidence when
// binding new rows so a stale spec cannot silently switch to another visual.
export function validate(value, rows) {
    const parsed = schema.safeParse(value);
    if (!parsed.success)
        return { valid: false, errors: parsed.error.issues.map(e => e.path.join('.') + ' ' + e.message) };
    const spec = parsed.data;
    if (spec.explorer && !spec.plugin)
        return { valid: false, errors: ['Missing explorer plugin.'] };
    if (spec.plugin)
        return { valid: false, errors: ['Use a registry with ' + spec.plugin.id + ' version ' + spec.plugin.version + ' registered.'] };
    const { selection: s, visualization: { id, family }, encoding } = spec;
    const invalid = (message) => ({ valid: false, errors: [message] });
    const matches = (fields) => Object.keys(fields).length === Object.keys(encoding).length &&
        Object.entries(fields).every(([k, v]) => Object.hasOwn(encoding, k) && encoding[k] === v);
    try {
        if (spec.diagram && (family !== 'diagrams' || !('mapping' in s)))
            return invalid('Diagram options require a diagram mapping.');
        if ('mapping' in s) {
            const rule = mappingCatalog().find(r => r.id === id && r.shape === s.mapping && r.family === family);
            if (!rule || rule.facts.some(f => !s.facts.includes(f)) || s.facts.some(f => !Object.hasOwn(mappingFacts(), f))
                || !matches(s.fields) || !matches(Object.fromEntries(Object.keys(rule.fields).map(k => [k, s.fields[k]]))))
                return invalid('Invalid mapping, facts or encoding.');
        }
        else {
            const rule = catalog().find(r => r.id === id && r.family === family && Object.hasOwn(r.intents, s.intent));
            const { roles, facts } = vocabulary();
            if (!rule || Object.keys(s.fields).some(k => !roles.some(r => r === k)) || s.facts.some(f => !facts.some(v => v === f)))
                return invalid('Unknown visual, intent, role or fact.');
            const bindings = {};
            for (const [channel, role] of Object.entries(rule.mapping)) {
                const name = s.fields[role.replace(/\?$/, '')];
                if (name)
                    bindings[channel] = name;
                else if (!role.endsWith('?'))
                    return invalid('Missing required role ' + role);
            }
            if (!matches(bindings))
                return invalid('Encoding disagrees with field bindings.');
        }
        if (rows !== undefined) {
            profile(rows);
            const selected = recommend({ ...s, rows, prefer: id }).recommendation;
            if (!selected || selected.id !== id || !matches(selected.mapping))
                return invalid('The visual is ineligible for these rows.');
        }
        return { valid: true, spec };
    }
    catch (error) {
        return invalid(error.message);
    }
}
function checked(value) {
    const result = validate(value);
    if (!result.valid)
        throw TypeError(result.errors.join('\n'));
    return result.spec;
}
export function serialize(spec, format = 'json') {
    return encode(checked(spec), format);
}
export function encode(value, format) {
    if (format === 'json')
        return JSON.stringify(value, null, 2);
    if (format === 'yaml' || format === 'yml')
        return stringify(value, { lineWidth: 0, aliasDuplicateObjects: false });
    throw Error('Expected json, yaml or yml.');
}
export function parseSpec(input, format = 'yaml') {
    return checked(decode(input, format));
}
export function decode(input, format) {
    if (typeof input !== 'string' || input.length > 1_000_000)
        throw Error('Expected a spec of at most 1,000,000 characters.');
    if (format === 'json')
        return JSON.parse(input);
    if (format !== 'yml' && format !== 'yaml')
        throw Error('Expected json, yaml or yml.');
    // YAML 1.2 also accepts JSON. Reject aliases, duplicate keys and custom tags.
    const doc = parseDocument(input, { schema: 'core', resolveKnownTags: false });
    if (doc.errors.length || doc.warnings.length)
        throw doc.errors[0] ?? doc.warnings[0];
    return doc.toJS({ maxAliasCount: 0 });
}
