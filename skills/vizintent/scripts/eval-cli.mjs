#!/usr/bin/env node
import { readFileSync } from 'node:fs';
import { parseArgs } from 'node:util';
import { answerSchema, evaluationPrompts, gradeAnswers, runEvaluations } from './evals.mjs';
function main() {
    const { values } = parseArgs({ options: {
            answers: { type: 'string' }, prompts: { type: 'boolean' }, schema: { type: 'boolean' },
            split: { type: 'string' }, json: { type: 'boolean' }, help: { type: 'boolean', short: 'h' }
        } });
    if (values.help) {
        console.log('vizintent-eval [--prompts | --schema | --answers FILE] [--split development|holdout] [--json]\nWithout arguments, replay the deterministic tool calls. Use --answers - for JSON on stdin.');
        return;
    }
    if ([values.answers !== undefined, !!values.prompts, !!values.schema].filter(Boolean).length > 1)
        throw Error('Choose one evaluation mode.');
    if (values.split !== undefined && !['development', 'holdout'].includes(values.split))
        throw Error('Choose development or holdout.');
    const split = values.split;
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
    main();
}
catch (error) {
    console.error(error instanceof Error ? error.message : 'Invalid evaluation request');
    process.exitCode = 2;
}
