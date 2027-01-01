import { z } from 'zod';
import { type AgentToolName } from './agent.mjs';
import type { VisualizationSpec } from './spec.mjs';
declare const task: z.ZodEnum<{
    select: "select";
    review: "review";
    author: "author";
}>;
declare const split: z.ZodEnum<{
    development: "development";
    holdout: "holdout";
}>;
declare const item: z.ZodObject<{
    id: z.ZodString;
    task: z.ZodEnum<{
        select: "select";
        review: "review";
        author: "author";
    }>;
    split: z.ZodEnum<{
        development: "development";
        holdout: "holdout";
    }>;
    prompt: z.ZodString;
    input: z.ZodRecord<z.ZodString, z.ZodUnknown>;
    reference: z.ZodRecord<z.ZodString, z.ZodUnknown>;
    expected: z.ZodDiscriminatedUnion<[z.ZodObject<{
        decision: z.ZodLiteral<"recommend">;
        visuals: z.ZodArray<z.ZodString>;
        fields: z.ZodRecord<z.ZodString, z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        decision: z.ZodLiteral<"author">;
        visuals: z.ZodArray<z.ZodString>;
        fields: z.ZodRecord<z.ZodString, z.ZodString>;
        format: z.ZodEnum<{
            html: "html";
            svg: "svg";
            json: "json";
            yaml: "yaml";
        }>;
    }, z.core.$strict>, z.ZodObject<{
        decision: z.ZodLiteral<"clarify">;
    }, z.core.$strict>, z.ZodObject<{
        decision: z.ZodLiteral<"review">;
        findings: z.ZodArray<z.ZodString>;
    }, z.core.$strict>], "decision">;
    why: z.ZodString;
}, z.core.$strict>;
declare const answer: z.ZodDiscriminatedUnion<[z.ZodObject<{
    decision: z.ZodLiteral<"recommend">;
    visual: z.ZodString;
    fields: z.ZodRecord<z.ZodString, z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    decision: z.ZodLiteral<"author">;
    visual: z.ZodString;
    fields: z.ZodRecord<z.ZodString, z.ZodString>;
    format: z.ZodEnum<{
        html: "html";
        svg: "svg";
        json: "json";
        yaml: "yaml";
    }>;
}, z.core.$strict>, z.ZodObject<{
    decision: z.ZodLiteral<"clarify">;
    question: z.ZodString;
}, z.core.$strict>, z.ZodObject<{
    decision: z.ZodLiteral<"review">;
    findings: z.ZodArray<z.ZodString>;
}, z.core.$strict>], "decision">;
export type EvaluationCase = z.infer<typeof item>;
export type EvaluationAnswer = z.infer<typeof answer>;
export type EvaluationSplit = z.infer<typeof split>;
export type EvaluationTask = z.infer<typeof task>;
export interface EvaluationCheck {
    name: string;
    pass: boolean;
    expected: string;
    actual: string;
}
export interface EvaluationScore {
    id: string;
    task: EvaluationTask;
    pass: boolean;
    checks: EvaluationCheck[];
}
export interface ReferenceRun {
    answer: EvaluationAnswer;
    score: EvaluationScore;
    tools: AgentToolName[];
    spec?: VisualizationSpec;
    artifact?: string;
}
export declare const evaluationVersion: string;
export declare const answerSchema: z.core.ZodStandardJSONSchemaPayload<z.ZodDiscriminatedUnion<[z.ZodObject<{
    decision: z.ZodLiteral<"recommend">;
    visual: z.ZodString;
    fields: z.ZodRecord<z.ZodString, z.ZodString>;
}, z.core.$strict>, z.ZodObject<{
    decision: z.ZodLiteral<"author">;
    visual: z.ZodString;
    fields: z.ZodRecord<z.ZodString, z.ZodString>;
    format: z.ZodEnum<{
        html: "html";
        svg: "svg";
        json: "json";
        yaml: "yaml";
    }>;
}, z.core.$strict>, z.ZodObject<{
    decision: z.ZodLiteral<"clarify">;
    question: z.ZodString;
}, z.core.$strict>, z.ZodObject<{
    decision: z.ZodLiteral<"review">;
    findings: z.ZodArray<z.ZodString>;
}, z.core.$strict>], "decision">>;
export declare function evaluationCases(part?: EvaluationSplit): EvaluationCase[];
/** Provide only what the agent is allowed to see. Keep the answer key out of the model context. */
export declare function evaluationPrompts(part?: EvaluationSplit): {
    id: string;
    task: "select" | "review" | "author";
    prompt: string;
    input: Record<string, unknown>;
}[];
export declare function gradeAnswer(id: string, value: unknown): EvaluationScore;
/** Replay a curated routing decision through real tools. No language model participates. */
export declare function runReference(id: string): ReferenceRun;
export declare function gradeAnswers(submissions: unknown, part?: EvaluationSplit): {
    byTask: {
        [k: string]: {
            passed: number;
            total: number;
        };
    };
    results: EvaluationScore[];
    passed: number;
    total: number;
    version: string;
    split: string;
};
export declare function runEvaluations(part?: EvaluationSplit): {
    byTask: {
        [k: string]: {
            passed: number;
            total: number;
        };
    };
    results: EvaluationScore[];
    passed: number;
    total: number;
    version: string;
    split: string;
};
export {};
