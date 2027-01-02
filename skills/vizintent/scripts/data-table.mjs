const escape = (value) => String(value).replace(/[&<>"']/g, s => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[s]));
const read = (row, k) => Object.hasOwn(row, k) ? row[k] ?? null : null;
/** A compact, independently scaled series. Missing observations break the line. */
export function inlineSparkline(values, label = 'Trend') {
    const numbers = values.filter((v) => v !== null);
    if (!numbers.length)
        return '<span aria-label="No observations">—</span>';
    if (values.length > 2048 || !numbers.every(Number.isFinite))
        throw Error('Use up to 2048 finite readings or nulls.');
    const max = Math.max(...numbers), min = Math.min(...numbers);
    const scale = Math.max(Math.abs(min), Math.abs(max)) || 1;
    let path = '', start = true, points = '';
    values.forEach((v, i) => {
        if (v === null) {
            start = true;
            return;
        }
        const x = values.length === 1 ? 60 : 4 + 112 * i / (values.length - 1);
        const y = max === min ? 16 : 28 - 24 * (v / scale - min / scale) / (max / scale - min / scale);
        const xy = x.toFixed(2) + ' ' + y.toFixed(2);
        path += (start ? 'M' : 'L') + xy;
        if (values[i + 1] == null)
            points += '<circle cx="' + x.toFixed(2) + '" cy="' + y.toFixed(2) + '" r="2.8" fill="currentColor"/>';
        start = false;
    });
    const text = escape(label + ' · ' + values.map(n => n ?? 'missing').join(', '));
    return '<svg class="vi-spark" role="img" aria-label="' + text + '" width="120" height="32" viewBox="0 0 120 32" xmlns="http://www.w3.org/2000/svg"><title>' + text + '</title><path d="' + path + '" stroke="currentColor" stroke-width="2" stroke-linecap="round" stroke-linejoin="round" fill="none"/>' + points + '</svg>';
}
/** A semantic HTML table. Bind data-sort and data-detail buttons in the host. */
export function renderDataTable(page, options) {
    const { columns, key, detail } = options;
    if (!columns.length)
        throw Error('Configure at least one column.');
    const headers = columns.map(c => {
        const label = escape(c.label);
        if ('series' in c)
            return '<th data-series scope="col">' + label + '</th>';
        const sort = page.query.sort?.column === c.field ? page.query.sort.direction : null;
        const name = escape(c.field);
        return '<th scope="col" data-field="' + name + '"' + (sort ? ' aria-sort="' + (sort === 'asc' ? 'ascending' : 'descending') + '"' : '') +
            '><button type="button" data-sort="' + name + '">' + label + ' <span aria-hidden="true">' + (sort === 'asc' ? '↑' : sort === 'desc' ? '↓' : '↕') + '</span></button></th>';
    }).join('');
    const body = page.rows.map(row => {
        const id = read(row, key);
        if (id === null)
            throw Error('Missing row key.');
        const cells = columns.map(c => {
            if ('series' in c) {
                const values = c.series.map(k => {
                    const v = read(row, k);
                    if (v !== null && typeof v !== 'number')
                        throw Error('Sparklines need numeric readings.');
                    return v;
                });
                return '<td data-series>' + inlineSparkline(values, c.label) + '</td>';
            }
            const v = read(row, c.field);
            let content = escape(c.format ? c.format(v, row) : v ?? '—');
            if (detail === c.field)
                content = '<button type="button" data-detail="' + escape(id) + '">' + content + '</button>';
            if (c.secondary)
                content += '<small>' + escape(read(row, c.secondary) ?? '') + '</small>';
            return '<td data-field="' + escape(c.field) + '">' + content + '</td>';
        }).join('');
        return '<tr>' + cells + '</tr>';
    }).join('');
    return '<table class="vi-table">' + (options.caption ? '<caption>' + escape(options.caption) + '</caption>' : '') +
        '<thead><tr>' + headers + '</tr></thead><tbody>' + (body || '<tr><td colspan="' + columns.length + '">No matching records.</td></tr>') + '</tbody></table>';
}
