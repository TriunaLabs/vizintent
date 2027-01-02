import { z } from 'zod';
import type { FieldType } from './profile.mjs';
export declare const planValidator: z.ZodObject<{
    view: z.ZodEnum<{
        monitor: "monitor";
        steps: "steps";
        compare: "compare";
        rank: "rank";
        handoffs: "handoffs";
        connections: "connections";
        distribution: "distribution";
        relationship: "relationship";
        trend: "trend";
        sparkline: "sparkline";
        clarify: "clarify";
    }>;
    dimension: z.ZodString;
    measure: z.ZodString;
    aggregate: z.ZodEnum<{
        none: "none";
        sum: "sum";
        count: "count";
        mean: "mean";
    }>;
    filterColumn: z.ZodString;
    operator: z.ZodEnum<{
        none: "none";
        gt: "gt";
        lt: "lt";
        eq: "eq";
        gte: "gte";
        lte: "lte";
    }>;
    value: z.ZodString;
    clarify: z.ZodString;
}, z.core.$strict>;
export type ConversationPlan = z.infer<typeof planValidator>;
export interface ConversationContext {
    question: string;
    columns: {
        name: string;
        type: FieldType;
    }[];
    previous?: {
        question: string;
        plan?: ConversationPlan;
        clarification?: string;
    };
}
export type ConversationPlanner = (context: ConversationContext, signal: AbortSignal) => unknown | Promise<unknown>;
export declare const instructions: string;
export declare function plannerRequest(context: ConversationContext): {
    messages: {
        role: string;
        content: string;
    }[];
    format: {
        properties: Record<string, unknown>;
    };
};
export type PlannerRequest = ReturnType<typeof plannerRequest>;
/** Connect an application-owned structured-output model. Parsing and plan validation stay local. */
export declare function structuredPlanner(complete: (request: PlannerRequest, signal: AbortSignal) => unknown | Promise<unknown>): ConversationPlanner;
export declare function ollamaPlanner({ model, url, fetch: send }: {
    model: string;
    url?: string;
    fetch?: typeof fetch;
}): ConversationPlanner;
