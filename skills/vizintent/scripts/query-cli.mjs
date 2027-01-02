#!/usr/bin/env node
import { createServer } from 'node:http';
import { mkdtempSync, readFileSync, rmSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { version } from './version.mjs';
import { orderCount, orderFields, orderLevels, sampleOrder } from './orders.mjs';
import { sqliteProvider } from './query-sqlite.mjs';
import { createQueryHandler } from './query.mjs';
const args = process.argv.slice(2);
if (args[0] === '--version') {
    console.log(version);
    process.exit(0);
}
if (args[0] === '--help') {
    console.log('vizintent-query [--port 4190] · Run a local, synthetic one-million-order SQLite demo on Node 22.13+.');
    process.exit(0);
}
const port = args.length === 0 ? 4190 : Number(args[1]);
if ((args.length && (args.length !== 2 || args[0] !== '--port')) || !Number.isInteger(port) || port < 1 || port > 65535)
    throw Error('Usage: vizintent-query [--port 4190]');
const [major, minor] = process.versions.node.split('.').map(Number);
if (major < 22 || (major === 22 && minor < 13))
    throw Error('Use Node 22.13+ for the SQLite demo.');
const { DatabaseSync } = await import('node:sqlite');
const directory = mkdtempSync(join(tmpdir(), 'vizintent-orders-'));
const file = join(directory, 'demo.db');
process.once('exit', () => {
    try {
        rmSync(directory, { recursive: true, force: true });
    }
    catch { /* A worker may still be releasing its file handle. */ }
});
console.log('Preparing 1,000,000 synthetic orders in a temporary SQLite database…');
const db = new DatabaseSync(file);
try {
    db.exec('CREATE TABLE orders(id INTEGER PRIMARY KEY, month INTEGER, region TEXT, channel TEXT, product TEXT, units INTEGER, revenue INTEGER); BEGIN');
    const insert = db.prepare('INSERT INTO orders VALUES (?,?,?,?,?,?,?)');
    for (let i = 1; i <= orderCount; i++) {
        const r = sampleOrder(i);
        insert.run(r.id, r.month, r.region, r.channel, r.product, r.units, r.revenue);
    }
    db.exec('COMMIT; CREATE INDEX order_revenue ON orders(revenue DESC,id); CREATE INDEX order_path ON orders(region,channel,product,month,units,revenue); CREATE INDEX order_month ON orders(channel,month,region,product,revenue,units)');
}
finally {
    db.close();
}
const origin = 'http://127.0.0.1:' + port;
const provider = sqliteProvider({ file, table: 'orders', key: 'id', columns: orderFields, levels: orderLevels,
    measures: ['revenue', 'units'], facets: [...orderLevels, 'month'], search: ['id'] });
const handle = createQueryHandler(() => provider);
const js = readFileSync(new URL('../../../runtime/query-ui.mjs', import.meta.url));
const css = readFileSync(new URL('../../../examples/queries.css', import.meta.url));
const html = '<!doctype html><html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width, initial-scale=1"><title>VizIntent · Query Explorer</title><link rel="stylesheet" href="/queries.css"><script type="module" src="/queries.js"></script></head><body class="vq-standalone"><main id="queryPanel"></main></body></html>';
let slots = 0;
const server = createServer(async (req, res) => {
    function send(status, body, kind = 'application/json') {
        res.writeHead(status, { 'Content-Type': kind + '; charset=utf-8', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
            'Content-Security-Policy': "default-src 'self'; style-src 'self' 'unsafe-inline'; frame-ancestors 'none'; base-uri 'none'; form-action 'none'" });
        res.end(body);
    }
    if (req.headers.host !== '127.0.0.1:' + port)
        return send(403, '{}');
    if (req.method === 'GET') {
        if (req.url === '/')
            return send(200, html, 'text/html');
        if (req.url === '/queries.js')
            return send(200, js, 'text/javascript');
        if (req.url === '/queries.css')
            return send(200, css, 'text/css');
        if (req.url === '/favicon.ico')
            return send(204, '');
        return send(404, '{}');
    }
    if (req.method !== 'POST' || req.url !== '/api/query' || req.headers.origin !== origin)
        return send(403, '{}');
    if (slots >= 4)
        return send(429, '{}');
    slots++;
    const controller = new AbortController();
    res.on('close', () => controller.abort());
    try {
        let length = 0;
        const chunks = [];
        for await (const chunk of req) {
            length += chunk.length;
            if (length > 65536)
                return send(413, '{}');
            chunks.push(chunk);
        }
        const response = await handle(new Request(origin + '/api/query', { method: 'POST', signal: controller.signal,
            headers: { 'content-type': req.headers['content-type'] ?? '' }, body: Buffer.concat(chunks).toString('utf8') }));
        if (!res.destroyed)
            send(response.status, await response.text());
    }
    catch {
        if (!res.destroyed)
            send(400, '{}');
    }
    finally {
        slots--;
    }
});
server.listen(port, '127.0.0.1', () => console.log('VizIntent ' + version + ' · ' + origin + '/ · Press Ctrl+C to stop.'));
for (const signal of ['SIGINT', 'SIGTERM'])
    process.once(signal, () => server.close());
