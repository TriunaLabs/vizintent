import { projectRow } from './access-policy.mjs';
import { parentPort, workerData } from 'node:worker_threads';
import { DatabaseSync } from 'node:sqlite';
const { spec, query: q, masks, summary: report } = workerData;
const { key, levels = [], measures = [], search = [], columns, scope = {}, maxGroups = 250 } = spec;
// Only identifiers validated against the server configuration reach this function.
const col = (k) => '"' + k + '"';
const table = col(spec.table);
const db = new DatabaseSync(spec.file, { readOnly: true, allowExtension: false, enableDoubleQuotedStringLiterals: false });
const values = [];
const where = [];
function bind(v) {
    values.push(typeof v === 'boolean' ? Number(v) : v);
    return '?';
}
function predicate() { return where.length ? ' WHERE ' + where.join(' AND ') : ''; }
function begin() {
    db.exec('PRAGMA query_only=ON; BEGIN');
    for (const [k, v] of Object.entries(scope)) {
        const field = col(k);
        if (masks || report) {
            // SQLite column affinity and NOCASE must not broaden a trusted identity match.
            const types = typeof v === 'string' ? "('text')" : "('integer','real')";
            where.push('typeof(' + field + ') IN ' + types + ' AND ' + field + ' COLLATE BINARY = ' + bind(v));
        }
        else
            where.push(field + ' = ' + bind(v));
    }
}
function grouped(plan) {
    begin();
    const group = col(plan.groupBy) + ' COLLATE BINARY';
    const subject = col(plan.subject) + ' COLLATE BINARY';
    const invalid = "typeof(" + subject + ") NOT IN ('text','integer') OR trim(" + subject + ",char(9,10,11,12,13,32))='' OR (typeof(" + subject + ")='integer' AND (" + subject + ">9007199254740991 OR " + subject + " < -9007199254740991))";
    const parts = [group + ' AS bucket', 'MIN(typeof(' + subject + ')) AS lowType', 'MAX(typeof(' + subject + ')) AS highType', 'COUNT(DISTINCT ' + subject + ') AS n', 'MAX(CASE WHEN ' + invalid + ' THEN 1 ELSE 0 END) AS invalid'];
    for (const [i, k] of plan.measures.entries()) {
        const value = col(k);
        parts.push('COUNT(DISTINCT CASE WHEN ' + value + ' IS NOT NULL THEN ' + subject + ' END COLLATE BINARY) AS c' + i, 'SUM(' + value + ') AS s' + i, "MAX(CASE WHEN typeof(" + value + ") NOT IN ('null','integer','real') THEN 1 ELSE 0 END) AS bad" + i);
    }
    const results = db.prepare('SELECT ' + parts.join(',') + ' FROM ' + table + predicate() + ' GROUP BY ' + group + ' LIMIT ?').all(...values, maxGroups + 1);
    if (results.length > maxGroups)
        throw Error('Group limit.');
    return results.map(row => {
        if (row.invalid || row.lowType !== row.highType || row.lowType !== results[0]?.lowType || plan.measures.some((_, i) => row['bad' + i]))
            throw Error('Invalid data.');
        return { label: row.bucket, subjects: row.n, measures: Object.fromEntries(plan.measures.map((k, i) => [k, { subjects: row['c' + i], sum: row['s' + i] }])) };
    });
}
function pagination() {
    begin();
    const total = db.prepare('SELECT COUNT(*) AS n FROM ' + table + predicate()).get(...values).n;
    for (const [k, items] of Object.entries(q.filters)) {
        if (items.length)
            where.push(col(k) + ' IN (' + items.map(bind).join(',') + ')');
    }
    for (const [k, { min, max }] of Object.entries(q.ranges)) {
        where.push(col(k) + ' IS NOT NULL');
        if (min !== undefined)
            where.push(col(k) + ' >= ' + bind(min));
        if (max !== undefined)
            where.push(col(k) + ' <= ' + bind(max));
    }
    for (const [i, v] of q.path.entries())
        where.push(col(levels[i]) + ' = ' + bind(v));
    if (q.search.trim()) {
        where.push('(' + search.map(k => 'instr(lower(CAST(' + col(k) + ' AS TEXT)),lower(' + bind(q.search.trim()) + '))>0').join(' OR ') + ')');
    }
    const from = ' FROM ' + table + predicate();
    const stats = ['COUNT(*) AS n', ...measures.flatMap((k, i) => ['COUNT', 'SUM', 'MIN', 'MAX', 'AVG'].map(fn => fn + '(' + col(k) + ') AS ' + fn + i))].join(', ');
    function summary(row) {
        const sums = {}, aggregates = {};
        measures.forEach((k, i) => {
            const sum = Number(row['SUM' + i] ?? 0);
            sums[k] = sum;
            aggregates[k] = { sum, count: Number(row['COUNT' + i]), min: row['MIN' + i],
                max: row['MAX' + i], mean: row['AVG' + i] };
        });
        return { sums, aggregates };
    }
    const totals = db.prepare('SELECT ' + stats + from).get(...values);
    const matched = Number(totals.n);
    const level = levels[q.path.length] ?? null;
    const groups = [];
    if (level) {
        const group = col(level);
        const found = db.prepare('SELECT ' + group + ' AS bucket,' + stats + from + ' GROUP BY ' + group + ' ORDER BY ' + group + ' LIMIT ?')
            .all(...values, maxGroups + 1);
        if (found.length > maxGroups)
            return { overflow: true };
        for (const row of found)
            groups.push({ value: row.bucket, count: row.n, ...summary(row) });
    }
    const pages = Math.ceil(matched / q.pageSize);
    q.page = Math.min(q.page, Math.max(1, pages));
    const select = 'SELECT ' + columns.map(col).join(',') + from;
    const order = q.sort ? col(q.sort.column) + (q.sort.direction === 'desc' ? ' DESC' : ' ASC') + ' NULLS LAST, ' : '';
    const rows = db.prepare(select + ' ORDER BY ' + order + col(key) + ' ASC LIMIT ? OFFSET ?')
        .all(...values, q.pageSize, (q.page - 1) * q.pageSize);
    const selected = q.selected === null ? null : db.prepare(select + (where.length ? ' AND ' : ' WHERE ') +
        'CAST(' + col(key) + ' AS TEXT) = ? LIMIT 1').get(...values, q.selected) ?? null;
    if (!selected)
        q.selected = null;
    const release = (row) => masks ? projectRow(row, { columns, masks }) : row;
    return { total, matched, pages, rows: rows.map(release), query: q, groups, level, ...summary(totals),
        selected: selected ? release(selected) : null };
}
try {
    parentPort.postMessage(report ? grouped(report) : pagination());
}
catch {
    parentPort.postMessage(null);
}
finally {
    db.close();
}
