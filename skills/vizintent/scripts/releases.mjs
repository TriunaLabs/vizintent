import { z } from 'zod';
import { AccessDeniedError, bindPolicy, matchesScope } from './access-policy.mjs';
import { summarySource } from './summary.mjs';
import { endpointURL } from './transport.mjs';
import { ReleaseLimitError } from './release-limit.mjs';
export { ReleaseLimitError };
const ref = z.string().regex(/^[A-Za-z0-9_-]{1,96}$/);
const time = z.int().nonnegative();
const settings = z.strictObject({
    id: ref, opensAt: time, expiresAt: time, readers: z.array(ref).max(10000),
    readLimit: z.int().nonnegative(), exportLimit: z.int().nonnegative()
});
const invite = z.strictObject({ recipient: ref, expiresAt: time, baseURL: z.string().min(1).max(2048) });
function deny() { throw new AccessDeniedError(); }
// One counter per release, actor and operation. Links do not mint new allowances.
function localBudget() {
    const used = new Map();
    return ({ actor, action, limit }) => {
        const key = actor + ':' + action;
        const count = used.get(key) ?? 0;
        if (count >= limit)
            return false;
        used.set(key, count + 1);
        return true;
    };
}
/** Create once on a trusted host. Only the reader returned by open belongs in a handler. */
export async function createReportRelease(provider, options, signal) {
    const { reserve = localBudget(), audit, clock = Date.now, ...config } = options;
    const { id, opensAt, expiresAt, readers, readLimit, exportLimit } = settings.parse(config);
    if (typeof reserve !== 'function' || typeof clock !== 'function' || (audit !== undefined && typeof audit !== 'function'))
        deny();
    let last = -1;
    function now() {
        const t = clock();
        if (!Number.isSafeInteger(t) || t < last)
            deny();
        return last = t;
    }
    if (expiresAt <= opensAt || expiresAt <= now())
        deny();
    const audience = new Set(readers);
    const links = new Map();
    const source = summarySource(provider);
    const { dataset, revision } = source.policy;
    const snapshot = await source.read(signal);
    signal?.throwIfAborted();
    source.assertAccess();
    if (expiresAt <= now())
        deny();
    let revoked = false;
    function revoke() {
        revoked = true;
        links.clear();
    }
    function state() {
        if (revoked)
            return 'revoked';
        try {
            source.assertAccess();
            const t = now();
            return t < opensAt ? 'scheduled' : t >= expiresAt ? 'expired' : 'open';
        }
        catch {
            revoke();
            return 'revoked';
        }
    }
    function issueShare(input) {
        const link = invite.parse(input);
        const url = endpointURL(new URL(link.baseURL).href);
        if (url.search || !['scheduled', 'open'].includes(state()) || link.expiresAt > expiresAt ||
            link.expiresAt <= Math.max(opensAt, now()))
            deny();
        const key = crypto.randomUUID();
        url.hash = 'share=' + key;
        links.set(key, { recipient: link.recipient, expiresAt: link.expiresAt });
        return { id: key, url: url.href, expiresAt: link.expiresAt };
    }
    function open(resolve, shareId) {
        let reader;
        try {
            reader = bindPolicy({ policy: source.policy, resolve });
        }
        catch { /* Record failed bindings at the attempted operation. */ }
        const parsed = ref.safeParse(reader?.user.subject);
        const actor = parsed.success ? parsed.data : null;
        function check() {
            if (!reader || !actor)
                deny();
            reader.assertAccess();
            if (state() !== 'open' || reader.user.role !== source.role || !matchesScope(reader.scope, source.scope))
                deny();
            if (shareId === undefined) {
                if (!audience.has(actor))
                    deny();
            }
            else {
                const link = links.get(shareId);
                if (!link || link.recipient !== actor || link.expiresAt <= now())
                    deny();
            }
            return actor;
        }
        async function deliver(action, signal, prepare) {
            const startedAt = now();
            const requestId = crypto.randomUUID();
            const log = async (decision) => {
                try {
                    if (audit)
                        await audit({ requestId, releaseId: id, dataset, revision, actor, action, decision,
                            startedAt, durationMs: now() - startedAt });
                }
                catch {
                    deny();
                }
            };
            let decision = 'deny';
            let result;
            try {
                signal?.throwIfAborted();
                const viewer = check();
                const produce = prepare();
                const limit = action === 'read' ? readLimit : exportLimit;
                const ok = limit > 0 && await reserve({ releaseId: id, actor: viewer, action, limit, expiresAt });
                signal?.throwIfAborted();
                check();
                if (ok === false) {
                    decision = 'limit';
                    throw new ReleaseLimitError();
                }
                if (ok !== true)
                    deny();
                result = await produce();
                signal?.throwIfAborted();
                check();
            }
            catch {
                await log(signal?.aborted ? 'aborted' : decision);
                signal?.throwIfAborted();
                if (decision === 'limit')
                    throw new ReleaseLimitError();
                deny();
            }
            await log('allow');
            signal?.throwIfAborted();
            check();
            return result;
        }
        return {
            assertAccess() { check(); },
            summary(signal) {
                return deliver('read', signal, () => () => structuredClone(snapshot));
            },
            exportData(input, signal) {
                return deliver('export', signal, () => {
                    const encode = source.prepare(input);
                    return () => encode(snapshot);
                });
            }
        };
    }
    return { state, open, issueShare, revokeShare: key => links.delete(key), revoke };
}
