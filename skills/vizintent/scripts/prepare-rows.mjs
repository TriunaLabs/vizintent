import { timeKey } from './index.mjs';
function ensure(condition, message) {
    if (!condition)
        throw Error(message);
}
function filter(rows, plan, context) {
    const { filterColumn: key, operator: op, value } = plan;
    if (op === 'none') {
        ensure(!key && !value, 'Specify a comparison for the filter.');
        return rows;
    }
    const type = context.columns.find(c => c.name === key)?.type;
    const prior = context.previous?.plan;
    const repeated = prior?.filterColumn === key && prior.value === value && prior.operator === op;
    const literal = value.toLowerCase().replace(/[.*+?^${}()|[\]\\]/g, '\\$&');
    const present = new RegExp('(?:^|[^\\p{L}\\p{N}_.+-])' + literal + '(?=$|[^\\p{L}\\p{N}_]|\\.$)', 'u').test(context.question.toLowerCase());
    ensure(type && value.trim() && (repeated || present), 'Name the filter column and exact value in your question.');
    ensure(op === 'eq' || type === 'number', 'Use equality for a text filter.');
    const n = Number(value);
    if (type === 'number')
        ensure(Number.isFinite(n), 'Provide a finite filter value.');
    const selected = rows.filter(r => {
        const v = Object.hasOwn(r, key) ? r[key] : null;
        if (v == null)
            return false;
        if (op === 'eq')
            return typeof v === 'number' ? v === n : String(v).toLowerCase() === value.toLowerCase();
        return typeof v === 'number' && (op === 'gt' ? v > n : op === 'gte' ? v >= n : op === 'lt' ? v < n : v <= n);
    });
    ensure(selected.length, 'No rows matched. Try a different filter.');
    return selected;
}
/** Work only with validated field references. Project away columns unrelated to the visual. */
export function prepareRows(rows, plan, context) {
    const { dimension: d, measure: m, view, aggregate } = plan;
    const type = (key) => context.columns.find(c => c.name === key)?.type;
    const filtered = filter(rows, plan, context);
    ensure(!d || type(d), 'Choose an existing dimension.');
    ensure(!m || type(m), 'Choose an existing measure.');
    ensure(!d || d !== m, 'Choose distinct columns.');
    const finish = (req) => ({ req, matched: filtered.length });
    function project(keys) {
        return filtered.map(row => Object.fromEntries(keys.map(k => [k, Object.hasOwn(row, k) ? row[k] : null])));
    }
    if (view === 'steps' || view === 'handoffs' || view === 'connections') {
        ensure(d && (view === 'steps' || m) && aggregate === 'none', 'Choose the diagram fields without aggregation.');
        if (view === 'connections')
            return finish({ family: 'diagrams', fields: { from: d, to: m }, rows: project([d, m]) });
        const keys = view === 'steps' ? [d] : [d, m];
        const order = type('order') === 'number' && !keys.includes('order') ? 'order' : undefined;
        let index = 'position';
        while (keys.includes(index))
            index += '_';
        return finish({ family: 'diagrams', fields: { step: d, order: order ?? index, ...view === 'handoffs' ? { owner: m } : {} },
            rows: order ? project([...keys, order]).sort((a, b) => Number(a[order]) - Number(b[order])) :
                project(keys).map((r, i) => ({ ...r, [index]: i + 1 })) });
    }
    ensure(aggregate === 'count' || type(m) === 'number', 'Choose a numeric measure.');
    if (view === 'distribution') {
        ensure(aggregate === 'none' && !d, 'Use individual observations for a distribution.');
        return finish({ family: 'charts', fields: { value: m }, facts: ['observations'], rows: project([m]) });
    }
    ensure(d, 'Choose a grouping, time or horizontal column.');
    if (view === 'relationship') {
        ensure(type(d) === 'number' && aggregate === 'none', 'Choose two numeric columns without grouping.');
        return finish({ family: 'charts', fields: { x: d, y: m }, rows: project([d, m]) });
    }
    const category = view === 'compare' || view === 'rank';
    const fields = category ? { category: d } : { time: d };
    if (!category)
        ensure(['number', 'temporal'].includes(type(d)), 'Use a numeric period or an ISO date for time.');
    if (view === 'monitor') {
        ensure(aggregate === 'none', 'Use unaggregated rows for monitoring.');
        for (const role of ['target', 'threshold', 'critical', 'low', 'high', 'stdDev']) {
            const col = context.columns.find(c => c.type === 'number' && c.name !== m && c.name !== d && c.name.toLowerCase() === role.toLowerCase());
            if (col)
                fields[role] = col.name;
        }
        ensure(Object.keys(fields).length > 1, 'Include a target, threshold, range or standard deviation.');
    }
    let data;
    let metric = m;
    if (aggregate !== 'none') {
        metric = aggregate === 'count' ? 'count' : aggregate + '_' + m;
        while (metric === d)
            metric += '_';
        const groups = new Map();
        for (const row of filtered) {
            const key = row[d], v = row[m];
            ensure(key != null && String(key).trim(), 'Choose a dimension with complete labels.');
            const group = groups.get(key) ?? { count: 0, total: 0 };
            if (aggregate === 'count')
                group.count++;
            else if (typeof v === 'number') {
                group.count++;
                group.total += v;
            }
            groups.set(key, group);
        }
        data = Array.from(groups, ([key, { count, total }]) => ({
            [d]: key, [metric]: aggregate === 'count' ? count : count === 0 ? null : aggregate === 'mean' ? total / count : total
        }));
        ensure(data.every(r => r[metric] == null || Number.isFinite(r[metric])), 'The grouped result is too large.');
    }
    else
        data = project([...Object.values(fields), m]);
    fields.value = metric;
    if (!category) {
        const times = data.map(row => timeKey(row[d]));
        ensure(!times.includes(undefined) && new Set(times).size === times.length, 'Use one observation per time or ask for totals or averages.');
        data.sort((a, b) => timeKey(a[d]) - timeKey(b[d]));
    }
    else {
        ensure(data.every(r => r[d] != null && String(r[d]).trim()), 'Choose a dimension with complete labels.');
        data = data.map(row => ({ ...row, [d]: String(row[d]) }));
        ensure(new Set(data.map(r => r[d])).size === data.length, 'Ask for a sum, mean or count by group.');
        if (view === 'rank')
            data.sort((a, b) => Number(b[metric] ?? -Infinity) - Number(a[metric] ?? -Infinity));
    }
    return finish({ ...category ? { intent: view } : { family: view === 'sparkline' ? 'sparklines' : 'charts' }, fields, rows: data });
}
export function summarize({ fields, rows }) {
    if (fields.step)
        return rows.length + ' steps' + (fields.owner ? ' across ' + new Set(rows.map(r => r[fields.owner])).size + ' owners' : '') + '.';
    if (fields.from)
        return rows.length + ' connections.';
    if (fields.x)
        return rows.length + ' observations of ' + fields.x + ' and ' + fields.y + '.';
    const metric = fields.value, label = metric.replace(/^(sum|mean)_/, '$1 of ');
    const valid = rows.filter(r => Number.isFinite(r[metric]));
    const values = valid.map(r => Number(r[metric]));
    const fmt = (n) => new Intl.NumberFormat('en-US', { maximumSignificantDigits: 6 }).format(n);
    if (!valid.length)
        return 'No numeric observations.';
    const max = Math.max(...values);
    if (fields.category) {
        const best = valid.filter(r => r[metric] === max).map(r => r[fields.category]);
        return best.slice(0, 3).join(', ') + (best.length > 3 ? ' and ' + (best.length - 3) + ' more' : '') + ' had the highest ' + label + ' at ' + fmt(max) + '.';
    }
    if (fields.time)
        return 'From ' + valid[0][fields.time] + ' to ' + valid.at(-1)[fields.time] + ', ' + label + ' went from ' + fmt(values[0]) + ' to ' + fmt(values.at(-1)) + '.';
    return values.length + ' observations of ' + label + ' ranged from ' + fmt(Math.min(...values)) + ' to ' + fmt(max) + '.';
}
