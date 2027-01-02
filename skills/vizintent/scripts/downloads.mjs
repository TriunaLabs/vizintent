import { z } from 'zod';
import { AccessDeniedError, fileFormat } from './access-policy.mjs';
import { dataQuerySchema } from './data-explorer.mjs';
const types = { json: 'application/json', csv: 'text/csv', yaml: 'application/yaml', html: 'text/html', svg: 'image/svg+xml' };
export const maxBytes = 4 * 1024 * 1024;
export function describe(format, summary) {
    return { filename: 'vizintent-' + (summary ? 'summary' : 'records') + '.' + format, contentType: types[format] + '; charset=utf-8' };
}
export function parseDownload(request) {
    return z.strictObject({ format: fileFormat, query: dataQuerySchema.optional(), all: z.boolean().optional() }).parse(request);
}
const escape = (s) => String(s).replace(/[&<>"']/g, k => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[k]));
const bytes = (s) => new TextEncoder().encode(s).length;
function csv(value) {
    const text = String(value ?? '');
    // Fail closed rather than mutating spreadsheet values or trusting CSV quoting.
    if (typeof value === 'string' && (/^[\s\p{Cf}]*[=+@\-＝＋－＠]/u.test(text) || /[\u0000-\u001f\u007f]/.test(text)))
        throw new AccessDeniedError();
    return '"' + text.replaceAll('"', '""') + '"';
}
export async function makeFile(format, columns, rows, report) {
    const summary = !!report;
    const metadata = describe(format, summary);
    const withheld = report?.status === 'partial' || report?.status === 'suppressed';
    const notice = withheld ? 'Small groups and protective exclusions withheld. No totals released.' :
        !rows.length ? 'No matching data.' : '';
    const title = summary ? 'Group summary' : 'Authorized records';
    const fields = summary ? ['Disclosure', ...columns] : columns;
    const cells = rows.map(row => [...summary ? ['Released'] : [], ...columns.map(k => row[k] ?? null)]);
    if (summary && notice)
        cells.push([withheld ? 'Withheld' : 'Empty', ...columns.map(() => null)]);
    let body = '';
    if (format === 'json')
        body = JSON.stringify(report ?? rows, null, 2);
    if (format === 'yaml') {
        const { stringify } = await import('#documents');
        body = stringify(report ?? rows, { lineWidth: 0, aliasDuplicateObjects: false });
    }
    if (format === 'csv')
        body = [fields, ...cells].map(r => r.map(csv).join(',')).join('\r\n') + '\r\n';
    const label = (v) => v === null ? '—' : escape(v);
    if (format === 'html') {
        body = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta http-equiv="Content-Security-Policy" content="default-src \'none\'"><title>' + title + '</title></head><body><main><h1>' + title + '</h1>' +
            (notice ? '<p>' + notice + '</p>' : '') + '<table><caption>Authorized values · — means unavailable</caption><thead><tr>' +
            fields.map(k => '<th scope="col">' + escape(k) + '</th>').join('') + '</tr></thead><tbody>' +
            cells.map(r => '<tr>' + r.map(v => '<td>' + label(v) + '</td>').join('') + '</tr>').join('') + '</tbody></table></main></body></html>';
    }
    if (format === 'svg') {
        if (cells.length > 100 || fields.length > 16)
            throw new AccessDeniedError();
        const matrix = [fields, ...cells];
        const widths = fields.map((_, i) => Math.max(110, ...matrix.map(r => String(r[i] ?? '').length * 14 + 32)));
        const width = Math.max(740, widths.reduce((a, b) => a + b, 40)), height = 112 + matrix.length * 34;
        if (width > 8192)
            throw new AccessDeniedError();
        body = '<svg xmlns="http://www.w3.org/2000/svg" role="img" aria-labelledby="title desc" viewBox="0 0 ' + width + ' ' + height + '" font-family="sans-serif" font-size="14" fill="#18352d"><title id="title">' + title + '</title><desc id="desc">' +
            notice + ' ' + matrix.map(r => r.map(label).join(' · ')).join(' / ') + '</desc><rect width="100%" height="100%" fill="white"/><text x="20" y="32" font-size="22" font-weight="700">' + title + '</text><text x="20" y="58">' + (notice || '— means unavailable') + '</text>' +
            matrix.map((r, i) => {
                let x = 20;
                return '<g transform="translate(0 ' + (78 + i * 34) + ')"><rect width="100%" height="34" fill="' + (!i ? '#d8eee6' : i % 2 ? '#f5f9f7' : 'white') + '"/>' +
                    r.map((v, j) => { const offset = x; x += widths[j]; return '<text x="' + offset + '" y="22">' + label(v) + '</text>'; }).join('') + '</g>';
            }).join('') + '</svg>';
        if (/[\u0000-\u0008\u000b\u000c\u000e-\u001f\ud800-\udfff\ufffe\uffff]/u.test(body))
            throw new AccessDeniedError();
    }
    if (!body || bytes(body) > maxBytes)
        throw new AccessDeniedError();
    return { ...metadata, body };
}
/** No caller-supplied rows, filenames or policy. Never use a cached page as the export source. */
export function rowDownload(guard, execute) {
    return async (request, signal) => {
        if (!guard)
            throw new AccessDeniedError();
        try {
            signal?.throwIfAborted();
            guard.assertAccess();
            const { query, format, all } = parseDownload(request);
            const grant = guard.files;
            if (!query || !grant?.formats.includes(format) || all && !grant.bulk || query.selected !== null)
                throw new AccessDeniedError();
            const limit = Math.min(500, grant.maxRows);
            const rows = [];
            const keys = new Set();
            let expected, size = 0;
            for (let index = 1;; index++) {
                signal?.throwIfAborted();
                guard.assertAccess();
                const q = all ? { ...query, page: index, pageSize: limit } : query;
                const page = await execute(q, signal, 'file');
                if (all && (page.matched > grant.maxRows || expected !== undefined && expected !== page.matched || page.query.page !== index))
                    throw new AccessDeniedError();
                expected = page.matched;
                if (rows.length + page.rows.length > grant.maxRows)
                    throw new AccessDeniedError();
                for (const row of page.rows) {
                    const key = row[guard.plan.key];
                    if ((typeof key !== 'number' && typeof key !== 'string') || !String(key).trim() || keys.has(String(key)))
                        throw new AccessDeniedError();
                    keys.add(String(key));
                    const approved = Object.fromEntries(guard.exported.map(k => [k, row[k]]));
                    size += bytes(JSON.stringify(approved));
                    if (size > maxBytes)
                        throw new AccessDeniedError();
                    rows.push(approved);
                }
                if (!all || index >= page.pages)
                    break;
            }
            if (all && rows.length !== expected)
                throw new AccessDeniedError();
            const file = await makeFile(format, guard.exported, rows);
            signal?.throwIfAborted();
            guard.assertAccess();
            guard.report('export', 'allow');
            guard.assertAccess();
            return file;
        }
        catch {
            signal?.throwIfAborted();
            return guard.reject('export');
        }
    };
}
