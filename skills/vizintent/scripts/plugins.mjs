import { version as engineVersion } from './version.mjs';
import { z } from 'zod';
import { recommend, catalog, mappingCatalog, timeKey } from './index.mjs';
import { asRule, ruleId, runLint } from './lint.mjs';
import { specify, schema, validate, encode, decode } from './spec.mjs';
import { render, exportVisual } from './render.mjs';
import { checkContract, checkKeys, explorerDefinition, startExplorer } from './explorer.mjs';
import { profile } from './profile.mjs';
import { escapeText } from '#drawing';
// A small typed drawing vocabulary keeps markup and data separate, including
// across JSON round trips. Only installed code can define a renderer.
const num = z.number();
const color = z.string().regex(/^#(?:[0-9a-f]{3}|[0-9a-f]{6})$/i);
const key = z.string().min(1).optional();
const xy = { x: num, y: num };
const mark = z.discriminatedUnion('type', [
    z.strictObject({ key, type: z.literal('rect'), ...xy, width: num.nonnegative(), height: num.nonnegative(), fill: color }),
    z.strictObject({ key, type: z.literal('circle'), cx: num, cy: num, r: num.nonnegative(), fill: color }),
    z.strictObject({ key, type: z.literal('line'), x1: num, y1: num, x2: num, y2: num, stroke: color, strokeWidth: num.positive() }),
    z.strictObject({ key, type: z.literal('text'), ...xy, text: z.string(), fill: color, size: num.positive().optional(), anchor: z.enum(['start', 'middle', 'end']).optional() })
]);
const scene = z.strictObject({ height: num.positive(), marks: z.array(mark).min(1) });
function svg(plugin, ctx) {
    const { height, marks } = scene.parse(plugin.render(structuredClone(ctx)));
    const body = marks.map(m => {
        const attrs = Object.entries(m).filter(([k, v]) => v !== undefined && k !== 'type' && k !== 'text').map(([k, v]) => {
            const name = k === 'key' ? 'data-key' : k === 'anchor' ? 'text-anchor' : k === 'size' ? 'font-size' : k === 'strokeWidth' ? 'stroke-width' : k;
            return ' ' + name + '="' + escapeText(v) + '"';
        }).join('');
        return '<' + m.type + attrs + '>' + (m.type === 'text' ? escapeText(m.text) : '') + '</' + m.type + '>';
    }).join('');
    return '<svg xmlns="http://www.w3.org/2000/svg" role="img" viewBox="0 0 ' + ctx.width + ' ' + height + '" font-family="Arial,sans-serif">' + body + '</svg>';
}
function evaluate(plugin, ctx) {
    const bound = new Set();
    for (const [role, type] of Object.entries(plugin.accepts)) {
        const column = ctx.fields[role];
        if (!Object.hasOwn(ctx.fields, role) || !column?.trim())
            throw Error('Missing field ' + role);
        if (bound.has(column))
            throw Error('Duplicate binding ' + column);
        bound.add(column);
        if (ctx.rows && !ctx.rows.every(row => {
            const v = row[column];
            return Object.hasOwn(row, column) && (type === 'date' ? typeof v === 'string' && timeKey(v) !== undefined :
                typeof v === type && (type !== 'number' || Number.isFinite(v)) && (type !== 'string' || !!String(v).trim()));
        }))
            throw Error('Expected ' + type + ' in ' + column);
    }
    for (const fact of plugin.requires ?? [])
        if (!ctx.facts.includes(fact))
            throw Error('Missing fact ' + fact);
    if (plugin.explorer && ctx.rows)
        checkKeys(ctx.rows, ctx.fields[plugin.explorer.key]);
    const problems = plugin.validate?.(structuredClone(ctx));
    if (problems?.length)
        throw Error(problems.join(' '));
    const reason = plugin.recommend(structuredClone(ctx));
    if (!reason?.trim())
        throw Error('Plugin does not support this request.');
    return reason;
}
function planPlugin(plugin, request, rows) {
    const { id, family, title, version, caution } = plugin;
    const fields = Object.fromEntries(Object.keys(plugin.accepts).map(k => [k, request.fields ? request.fields[k] : k]));
    const ctx = { fields, rows, width: request.width ?? 760, facts: request.facts ?? [], intent: request.intent };
    const reason = evaluate(plugin, ctx);
    return schema.parse({
        schema: 'vizintent/1', engine: engineVersion, plugin: { id, version },
        ...(plugin.explorer ? { explorer: plugin.explorer } : {}),
        visualization: { family, id, title: request.title ?? title },
        data: { source: request.source ?? 'data', mode: rows ? 'observed' : 'metadata', ...(rows ? { rowCount: rows.length } : {}) },
        selection: { intent: request.intent ?? id, fields, facts: ctx.facts },
        encoding: fields, layout: { width: ctx.width, unit: request.unit ?? '', scale: request.scale ?? 'shared' },
        accessibility: { ...plugin.describe(structuredClone(ctx)), ...request.accessibility },
        decision: { reasons: [reason], alternatives: [], caution, warnings: rows ? [] : ['Verify the field types when records arrive.'] }
    });
}
const definition = z.strictObject({
    id: ruleId, version: z.string().trim().min(1), title: z.string().trim().min(1), family: z.enum(['charts', 'sparklines', 'diagrams', 'explorers']),
    explorer: explorerDefinition.optional(),
    accepts: z.record(z.string().regex(/^[a-zA-Z][\w-]*$/), z.enum(['number', 'boolean', 'string', 'date'])),
    requires: z.array(z.string().min(1)).optional(), caution: z.string().trim().min(1),
    recommend: z.function(), validate: z.function().optional(), describe: z.function(), render: z.function()
});
const preference = z.strictObject({
    id: ruleId, family: z.string().optional(), intent: z.string().optional(), visual: z.string().optional(),
    prefer: z.string().min(1), reason: z.string().trim().min(1)
});
/** Registrations belong to one engine. No global mutations or code in plans. */
export function createVizIntent() {
    const plugins = new Map();
    const rules = new Map();
    const preferences = new Map();
    const reserved = new Set([...catalog(), ...mappingCatalog()].map(r => r.id));
    function registerVisualization(plugin) {
        definition.parse(plugin);
        checkContract(plugin);
        if (!Object.keys(plugin.accepts).length)
            throw Error('Declare at least one field role.');
        if (plugins.has(plugin.id) || reserved.has(plugin.id))
            throw Error('Duplicate visualization ' + plugin.id);
        const id = plugin.id;
        const entry = { ...plugin, explorer: structuredClone(plugin.explorer), accepts: { ...plugin.accepts }, requires: [...plugin.requires ?? []] };
        plugins.set(id, entry);
        return () => plugins.get(id) === entry && plugins.delete(id);
    }
    function registerExplorer(plugin) {
        if (!plugin.explorer)
            throw Error('Declare an explorer contract.');
        return registerVisualization(plugin);
    }
    function registerRule(input) {
        const rule = asRule(input);
        if (rules.has(rule.id))
            throw Error('Duplicate rule ' + rule.id);
        rules.set(rule.id, rule);
        return () => rules.get(rule.id) === rule && rules.delete(rule.id);
    }
    function registerPreference(input) {
        const rule = preference.parse(input);
        if (preferences.has(rule.id))
            throw Error('Duplicate preference ' + rule.id);
        preferences.set(rule.id, rule);
        return () => preferences.get(rule.id) === rule && preferences.delete(rule.id);
    }
    function choose(input) {
        if (input.rows !== undefined && input.data !== undefined)
            throw Error('Choose data or rows.');
        if (input.family && input.intent || input.intent && input.mapping)
            throw Error('Conflicting selection modes.');
        if (input.facts && (!Array.isArray(input.facts) || !input.facts.every(f => typeof f === 'string')))
            throw Error('Expected an array of facts.');
        const { title, source, unit, width, scale, accessibility, diagram, data, rows: records, prefer, ...selection } = input;
        const rows = (data ?? records);
        if (rows !== undefined)
            profile(rows);
        const plans = new Map();
        const exclusions = [];
        const add = (key, plan) => plans.set(key, plan);
        if (input.family !== 'explorers') {
            const request = { ...selection, rows };
            try {
                const base = 'mapping' in request ? recommend(request) : recommend({ ...request, limit: 1000 });
                for (const candidate of [base.recommendation, ...base.alternatives]) {
                    if (!candidate)
                        continue;
                    const key = 'key' in candidate ? candidate.key : candidate.id;
                    add(key, specify({ ...request, title, source, unit, width, scale, accessibility, diagram: candidate.family === 'diagrams' ? diagram : undefined, prefer: key }));
                }
                for (const e of base.exclusions)
                    exclusions.push({ id: 'key' in e ? e.key : e.id, reasons: e.reasons });
            }
            catch (err) {
                if (input.mapping || plugins.size === 0)
                    throw err;
                exclusions.push({ id: 'core', reasons: [err.message] });
            }
        }
        if (!input.mapping)
            for (const key of [...plugins.keys()].sort()) {
                const plugin = plugins.get(key);
                if (input.family && plugin.family !== input.family)
                    continue;
                try {
                    add(key, planPlugin(plugin, input, rows));
                }
                catch (err) {
                    exclusions.push({ id: key, reasons: [err.message] });
                }
            }
        const original = plans.values().next().value;
        const keyFor = (id) => plans.get(id) ?? [...plans.values()].find(p => p.visualization.id === id);
        const policy = [...preferences.values()].find(r => (!r.family || r.family === original?.visualization.family) && (!r.visual || r.visual === original?.visualization.id) &&
            (!r.intent || r.intent === input.intent || original && 'intent' in original.selection && r.intent === original.selection.intent) && keyFor(r.prefer));
        const winner = prefer ? keyFor(prefer) : policy ? keyFor(policy.prefer) : original;
        if (diagram && (!input.mapping || winner?.visualization.family !== 'diagrams'))
            throw Error('Diagram options require a diagram mapping.');
        if (winner) {
            if (!prefer && policy)
                winner.decision.reasons.unshift(policy.id + ' — ' + policy.reason);
            winner.decision.alternatives = [...plans].filter(([, p]) => p !== winner).map(([key]) => key);
        }
        return { winner, plans, exclusions };
    }
    function makeSpec(input) {
        const { winner, exclusions } = choose(input);
        if (!winner)
            throw Error(input.prefer ? 'Ineligible preference ' + input.prefer + '. ' + (exclusions.find(e => e.id === input.prefer)?.reasons.join(' ') ?? '') : 'No eligible visual. Inspect the exclusions.');
        return winner;
    }
    function select(input) {
        const { winner, plans, exclusions } = choose(input);
        const candidate = (p) => ({ ...p.visualization, reasons: p.decision.reasons, mapping: p.encoding });
        return {
            status: winner ? 'recommended' : 'needs-input',
            recommendation: winner ? candidate(winner) : null,
            alternatives: [...plans.values()].filter(p => p !== winner).map(candidate), exclusions
        };
    }
    function pluginInput(spec, rows) {
        const s = spec.selection;
        return { fields: s.fields, rows: rows, facts: s.facts, width: spec.layout.width,
            intent: 'intent' in s && s.intent !== spec.plugin?.id ? s.intent : undefined };
    }
    function verify(value, rows) {
        const parsed = schema.safeParse(value);
        if (!parsed.success || !parsed.data.plugin)
            return validate(value, rows);
        const spec = parsed.data, plugin = plugins.get(parsed.data.plugin.id);
        const invalid = (message) => ({ valid: false, errors: [message] });
        if (!plugin || plugin.version !== parsed.data.plugin.version)
            return invalid('Missing plugin or version mismatch for ' + parsed.data.plugin.id);
        if (plugin.id !== spec.visualization.id || plugin.family !== spec.visualization.family || !('intent' in spec.selection))
            return invalid('Plugin and visualization disagree.');
        if (JSON.stringify(spec.explorer) !== JSON.stringify(explorerDefinition.optional().parse(plugin.explorer)))
            return invalid('Explorer contract mismatch.');
        const keys = Object.keys(plugin.accepts);
        if (keys.length !== Object.keys(spec.encoding).length || keys.length !== Object.keys(spec.selection.fields).length ||
            keys.some(k => !Object.hasOwn(spec.encoding, k) || spec.selection.fields[k] !== spec.encoding[k]))
            return invalid('Plugin field bindings disagree.');
        try {
            if (rows !== undefined)
                profile(rows);
            evaluate(plugin, pluginInput(spec, rows));
            return { valid: true, spec };
        }
        catch (err) {
            return invalid(err.message);
        }
    }
    function checked(value, rows) {
        const result = verify(value, rows);
        if (!result.valid)
            throw Error(result.errors.join(' '));
        return result.spec;
    }
    function draw(value, rows, options = {}) {
        if (!value.plugin)
            return render(value, rows, options);
        if (!rows?.length)
            throw Error('Provide records.');
        const spec = checked(value, rows);
        const body = svg(plugins.get(spec.plugin.id), { ...pluginInput(spec), rows: rows });
        return exportVisual(spec, rows, options.format ?? 'svg', body);
    }
    function explore(value, rows, options = {}) {
        if (!rows?.length)
            throw Error('Provide records to explore.');
        const spec = checked(value, rows);
        const plugin = spec.plugin && plugins.get(spec.plugin.id);
        if (!plugin?.explorer || !spec.explorer)
            throw Error('An interactive explorer plugin is required.');
        return startExplorer(spec, plugin, rows, (visible, view, opts) => {
            if (plugins.get(plugin.id) !== plugin)
                throw Error('Explorer is no longer registered.');
            const ctx = { ...pluginInput(spec), rows: visible, view };
            const problems = plugin.validate?.(structuredClone(ctx));
            if (problems?.length)
                throw Error(problems.join(' '));
            return exportVisual(spec, visible, opts.format ?? 'svg', svg(plugin, ctx));
        }, options);
    }
    const host = { validate: verify, render: draw };
    return {
        registerVisualization, registerExplorer, explore, registerRule, registerPreference,
        plugins: () => [...plugins.keys()].sort(),
        recommend: select, specify: makeSpec, validate: verify, render: draw,
        serialize: (spec, format = 'json') => encode(checked(spec), format),
        parseSpec: (input, format = 'yaml') => checked(decode(input, format)),
        lint: (value, rows, options = {}) => runLint(value, rows, { ...options, rules: [...rules.values(), ...options.rules ?? []] }, host),
        checkAccessibility: (value, rows, options = {}) => runLint(value, rows, options, host, true)
    };
}
