import { ReleaseLimitError } from './release-limit.mjs';
import { z } from 'zod';
import { AccessDeniedError } from './access-policy.mjs';
import { validateSummary } from './summary.mjs';
import { parseDownload, describe, maxBytes } from './downloads.mjs';
import { endpointURL, media, json, isJSON, readText } from './transport.mjs';
export { createSummaryProvider, createSummaryExplorer, createSummaryAdapter, validateSummary } from './summary.mjs';
const headers = { 'cache-control': 'private, no-store', 'x-content-type-options': 'nosniff', 'referrer-policy': 'no-referrer' };
const error = (status) => Response.json({ error: status === 429 ? 'Report limit reached' : status === 403 ? 'Access denied' : 'Invalid request' }, { status, headers });
const read = z.strictObject({ schema: z.literal('vizintent-summary/1') });
const download = z.strictObject({ schema: z.literal('vizintent-export/1'), request: z.unknown() });
function handle(resolve, respond) {
    return async (request) => {
        if (request.method !== 'POST')
            return error(405);
        if (!isJSON(request.headers))
            return error(415);
        let source;
        try {
            source = await resolve(request);
        }
        catch {
            return error(403);
        }
        if (!source)
            return error(403);
        let input;
        try {
            input = await json(request.body, 65536);
        }
        catch {
            return error(400);
        }
        try {
            request.signal.throwIfAborted();
            return await respond(source, input, request.signal);
        }
        catch (e) {
            return error(e instanceof ReleaseLimitError ? 429 : 403);
        }
    };
}
export function createSummaryHandler(resolve) {
    return handle(resolve, async (provider, input, signal) => {
        if (!read.safeParse(input).success)
            return error(400);
        const result = validateSummary(await provider.summary(signal));
        signal.throwIfAborted();
        provider.assertAccess();
        return Response.json(result, { headers });
    });
}
export function createExportHandler(resolve) {
    return handle(resolve, async (provider, input, signal) => {
        let request;
        try {
            request = parseDownload(download.parse(input).request);
        }
        catch {
            return error(400);
        }
        if (!provider.exportData || !provider.assertAccess)
            return error(403);
        const file = await provider.exportData(request, signal);
        const expected = describe(request.format, !request.query);
        if (file.contentType !== expected.contentType || file.filename !== expected.filename ||
            new TextEncoder().encode(file.body).length > maxBytes)
            return error(403);
        signal.throwIfAborted();
        provider.assertAccess();
        return new Response(file.body, { headers: { ...headers, 'content-type': expected.contentType,
                'content-disposition': 'attachment; filename="' + expected.filename + '"',
                'content-security-policy': "default-src 'none'; sandbox" } });
    });
}
async function post({ url, fetch: send = globalThis.fetch, headers, credentials = 'same-origin' }, body, signal) {
    const response = await send(endpointURL(url).href, { method: 'POST', body: JSON.stringify(body), signal, credentials, cache: 'no-store',
        redirect: 'error', headers: { ...headers, 'content-type': media } });
    signal?.throwIfAborted();
    if (response.status === 429)
        throw new ReleaseLimitError();
    if (!response.ok)
        throw new AccessDeniedError();
    return response;
}
export function httpSummaryProvider(options) {
    return { async summary(signal) {
            const response = await post(options, { schema: 'vizintent-summary/1' }, signal);
            if (!isJSON(response.headers))
                throw new AccessDeniedError();
            const data = await json(response.body, maxBytes);
            signal?.throwIfAborted();
            return validateSummary(data);
        } };
}
export async function requestExport(options, input, signal) {
    const request = parseDownload(input);
    const result = await post(options, { schema: 'vizintent-export/1', request }, signal);
    const file = describe(request.format, !request.query);
    if (result.headers.get('content-type') !== file.contentType ||
        result.headers.get('content-disposition') !== 'attachment; filename="' + file.filename + '"')
        throw new AccessDeniedError();
    const body = await readText(result.body, maxBytes);
    signal?.throwIfAborted();
    return { ...file, body };
}
