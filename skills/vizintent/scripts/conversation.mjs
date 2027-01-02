import { specify } from './spec.mjs';
import { render } from './render.mjs';
import { compareRecommendations } from './ranking.mjs';
import { planValidator } from './planner.mjs';
import { checkedRows } from './sources.mjs';
import { prepareRows, summarize } from './prepare-rows.mjs';
export * from './planner.mjs';
export { tableSource, jsonSource } from './sources.mjs';
/** Use a separate conversation per reader and permission scope. Never execute model text. */
export function createConversation({ sources, planner, ranker, timeoutMs = 90000, rankingTimeoutMs = 12000 }) {
    const registry = new Map(sources.map(s => [s.id, { ...s, read: s.read.bind(s) }]));
    if (!sources.length || registry.size !== sources.length || sources.some(s => !s.id.trim() || !s.label.trim()))
        throw Error('Register sources with unique IDs and readable labels.');
    if (![timeoutMs, rankingTimeoutMs].every(t => Number.isInteger(t) && t > 0 && t <= 120000))
        throw Error('Use a timeout between 1 and 120000 ms.');
    let state, active;
    async function run(question, options, signal) {
        const selected = registry.get(options.source ?? state?.source ?? sources[0].id);
        if (!selected)
            throw Error('Unknown source.');
        const prior = state?.source === selected.id ? state : undefined;
        let snapshot = prior?.rows;
        if (options.refresh || !snapshot) {
            try {
                const rows = await selected.read(signal);
                checkedRows(rows);
                snapshot = structuredClone(rows);
            }
            catch {
                throw Error('Cannot load this source. Check access and provide 1 to 500 flat records with up to 24 fields.');
            }
        }
        signal.throwIfAborted();
        const columns = checkedRows(snapshot);
        const source = { id: selected.id, label: selected.label, rowCount: snapshot.length, columns };
        const context = { columns, question, ...prior?.previous ? { previous: prior.previous } : {} };
        let response;
        try {
            response = await planner(structuredClone(context), signal);
        }
        catch {
            throw Error('The planner did not return a usable response. Check the model and retry.');
        }
        signal.throwIfAborted();
        const parsed = planValidator.safeParse(response);
        if (!parsed.success)
            throw Error('The planner returned an invalid plan. Rephrase the question.');
        const plan = parsed.data;
        const ask = (text) => {
            state = { source: selected.id, rows: snapshot, previous: { question, clarification: text, plan: prior?.previous?.plan } };
            return { status: 'needs-input', question, source, plan, text };
        };
        if (plan.view === 'clarify')
            return ask(plan.clarify.trim() || 'Which fields should I use?');
        if (plan.clarify.trim())
            return ask(plan.clarify);
        // Bind explicit subset follow-ups locally. A model can supply a literal yet omit the operator.
        const previous = context.previous?.plan;
        if (previous && /^only include\s/i.test(question)) {
            const clause = question.replace(/^only include\s+(?:the\s+)?/i, '').replace(/[.?!]$/, '');
            const matching = columns.filter(c => c.type === 'string' && clause.toLowerCase().endsWith(' ' + c.name.toLowerCase()));
            if (matching.length === 1) {
                const filterColumn = matching[0].name;
                const value = clause.slice(0, -filterColumn.length).trim();
                if (!value || value.length > 120)
                    return ask('Name a single value and column to include.');
                Object.assign(plan, previous, { filterColumn, value, operator: 'eq' });
            }
            else if (plan.operator === 'none')
                return ask('Name the value and column to include.');
        }
        if (previous?.view === 'trend' && /^use a sparkline for (that|the same) trend[.?!]?$/i.test(question))
            Object.assign(plan, previous, { view: 'sparkline' });
        let prepared;
        try {
            prepared = prepareRows(snapshot, plan, context);
        }
        catch (error) {
            return ask(error.message);
        }
        const { req, matched } = prepared;
        const comparison = await compareRecommendations({ request: req, question, plugins: ranker ? [ranker] : [], timeoutMs: rankingTimeoutMs });
        signal.throwIfAborted();
        const ranking = comparison.results[0];
        const key = ranking?.order[0] ?? comparison.baseline.order[0];
        const chosen = comparison.candidates.find(c => c.key === key);
        if (!chosen)
            return ask(comparison.clarification ?? 'Choose other columns or a different view.');
        const spec = specify({ ...req, prefer: chosen.key });
        const svg = render(spec, req.rows);
        const text = summarize(req);
        state = { source: selected.id, rows: snapshot, previous: { question, plan: structuredClone(plan) } };
        return { status: 'rendered', question, source, plan, matched, req, comparison, chosen,
            engine: ranking?.status === 'ranked' ? ranking.engine : 'deterministic', spec, svg, text };
    }
    async function send(message, options = {}) {
        const question = message.trim();
        if (!question || question.length > 600)
            throw Error('Use a question of 1 to 600 characters.');
        if (active)
            throw Error('Wait for the current turn or reset the conversation.');
        const turn = active = new AbortController();
        const { signal } = turn;
        const timer = setTimeout(() => turn.abort(Error('Conversation timed out.')), timeoutMs);
        const cancelled = new Promise((_, reject) => signal.addEventListener('abort', () => reject(signal.reason), { once: true }));
        try {
            return await Promise.race([run(question, options, signal), cancelled]);
        }
        finally {
            clearTimeout(timer);
            if (active === turn)
                active = undefined;
        }
    }
    function reset() {
        state = undefined;
        active?.abort(Error('Conversation reset.'));
        active = undefined;
    }
    return { send, reset };
}
