#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { answerSchema, evaluationPrompts, gradeAnswers, runEvaluations } from './evals.mjs';
async function main() {
    const { values } = parseArgs({ options: {
            compare: { type: 'string' }, reverse: { type: 'boolean' }, predictions: { type: 'string' }, requests: { type: 'boolean' }, markdown: { type: 'boolean' }, family: { type: 'string' },
            answers: { type: 'string' }, prompts: { type: 'boolean' }, schema: { type: 'boolean' },
            split: { type: 'string' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }
        } });
    if (values.help) {
        console.log('vizintent-eval [--prompts | --schema | --answers FILE] [--split development|holdout] [--json]\nWithout arguments, replay the deterministic tool calls. Use --answers - for JSON on stdin.');
        console.log('vizintent-eval --compare deterministic,laya [--split development|holdout] [--family charts|diagrams|sparklines] [--json | --markdown | --requests] [--reverse | --predictions FILE]');
        return;
    }
    if ([values.answers !== undefined, !!values.prompts, !!values.schema].filter(Boolean).length > 1)
        throw Error('Choose one evaluation mode.');
    if (values.split !== undefined && !['development', 'holdout'].includes(values.split))
        throw Error('Choose development or holdout.');
    const split = values.split;
    if (values.compare !== undefined) {
        if (values.compare !== 'deterministic,laya')
            throw Error('Choose --compare deterministic,laya.');
        if (values.answers !== undefined || values.prompts || values.schema ||
            [values.requests, values.markdown, values.json].filter(Boolean).length > 1 ||
            ((values.requests || values.reverse) && values.predictions !== undefined) || (values.requests && values.reverse))
            throw Error('Choose one comparison mode.');
        const { rankingRequests, compareRankings, rankingMarkdown } = await import('./benchmarks.mjs');
        const filter = { split, family: values.family };
        if (values.requests) {
            console.log(JSON.stringify(rankingRequests(filter), null, 2));
            return;
        }
        const report = compareRankings(filter, values.reverse ? 'reversed' : values.predictions === undefined ? undefined :
            JSON.parse(readFileSync(values.predictions === '-' ? 0 : values.predictions, 'utf8').replace(/^\uFEFF/, '')));
        if (values.json)
            console.log(JSON.stringify(report, null, 2));
        else if (values.markdown)
            console.log(rankingMarkdown(report));
        else {
            const s = report.summary;
            console.log('Ranking comparison · ' + report.source + ' LAYA predictions · ' + report.order + ' order · ' + s.total + ' synthetic cases · ' + (split ?? 'all splits'));
            for (const [label, r] of [['Deterministic', s.deterministic], ['LAYA', s.laya]])
                console.log(label + ' · top 1 ' + r.top1 + '/' + s.total + ' · top 3 ' + r.top3 + '/' + s.total + ' · MRR ' + r.mrr.toFixed(3));
            console.log(s.disagreements + ' disagreements · ' + s.abstentions + ' abstentions · LAYA median ' + s.medianMs + ' ms');
        }
        return;
    }
    if (values.reverse || values.family !== undefined || values.predictions !== undefined || values.markdown || values.requests)
        throw Error('Ranking options require --compare deterministic,laya.');
    if (values.prompts || values.schema) {
        console.log(JSON.stringify(values.prompts ? evaluationPrompts(split) : answerSchema, null, 2));
        return;
    }
    const reference = values.answers === undefined;
    const report = reference ? runEvaluations(split) : gradeAnswers(JSON.parse(readFileSync(values.answers === '-' ? 0 : values.answers, 'utf8').replace(/^\uFEFF/, '')), split);
    const mode = reference ? 'Reference replay' : 'Submitted answers';
    if (values.json)
        console.log(JSON.stringify({ mode, ...report }, null, 2));
    else {
        console.log(mode + ' · ' + report.passed + '/' + report.total + ' cases passed · ' + report.split);
        for (const [name, r] of Object.entries(report.byTask))
            console.log(name + ' ' + r.passed + '/' + r.total);
        for (const r of report.results)
            for (const c of r.checks)
                if (!c.pass) {
                    console.log(JSON.stringify([r.id, c.name, 'expected', c.expected, 'received', c.actual]));
                }
    }
    if (report.passed !== report.total)
        process.exitCode = 1;
}
try {
    await main();
}
catch (error) {
    console.error(error instanceof Error ? error.message : 'Invalid evaluation request');
    process.exitCode = 2;
}
