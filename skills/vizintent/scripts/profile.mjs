import { timeKey } from './index.mjs';
export function profile(rows) {
    if (!Array.isArray(rows) || !rows.length)
        throw new TypeError('Provide a nonempty array of records.');
    const columns = new Map();
    for (const row of rows) {
        if (!row || typeof row !== 'object' || Array.isArray(row) ||
            ![Object.prototype, null].includes(Object.getPrototypeOf(row)))
            throw new TypeError('Expected flat records.');
        for (const [name, value] of Object.entries(row)) {
            if (!name.trim() || ['__proto__', 'constructor', 'prototype'].includes(name))
                throw new TypeError('Invalid column name.');
            if (!columns.has(name))
                columns.set(name, {
                    values: new Set(), stats: { name, type: 'empty', distinct: 0, missing: rows.length }
                });
            if (value == null || typeof value === 'string' && !value.trim())
                continue;
            const { stats, values } = columns.get(name);
            let type;
            if (typeof value === 'string')
                type = timeKey(value) === undefined ? 'string' : 'temporal';
            else if (typeof value === 'boolean')
                type = 'boolean';
            else if (typeof value === 'number' && Number.isFinite(value))
                type = 'number';
            else
                throw new TypeError('Expected a finite number, text, boolean or null in ' + name + '.');
            values.add(value);
            stats.distinct = values.size;
            stats.missing--;
            if (stats.type === 'empty')
                stats.type = type;
            if (type !== stats.type) {
                stats.type = 'mixed';
                delete stats.min;
                delete stats.max;
                delete stats.mean;
                delete stats.maxLength;
            }
            else if (typeof value === 'number') {
                stats.min = Math.min(Number(stats.min ?? value), value);
                stats.max = Math.max(Number(stats.max ?? value), value);
                const n = rows.length - stats.missing;
                stats.mean = (stats.mean ?? 0) * ((n - 1) / n) + value / n;
            }
            else if (type === 'temporal') {
                if (!stats.min || timeKey(value) < timeKey(stats.min))
                    stats.min = String(value);
                if (!stats.max || timeKey(value) > timeKey(stats.max))
                    stats.max = String(value);
            }
            else if (typeof value === 'string')
                stats.maxLength = Math.max(stats.maxLength ?? 0, value.length);
        }
    }
    if (!columns.size)
        throw new TypeError('Provide at least one column.');
    return { rowCount: rows.length, fields: Array.from(columns.values(), c => c.stats) };
}
