import { type RankingPlugin, type RankOption, type RankRequest } from './ranking.mjs';
export declare const rankingVersion: string;
export type RankingFamily = 'charts' | 'diagrams' | 'sparklines';
export type RankingFilter = {
    family?: RankingFamily;
    split?: 'development' | 'holdout';
};
export interface RankingCase {
    id: string;
    shape: string;
    family: RankingFamily;
    split: 'development' | 'holdout';
    question: string;
    expected: string;
    candidates: RankOption[];
}
export interface ComparisonRow extends RankingCase {
    deterministic: string[];
    laya: string[];
    abstained: boolean;
    ms: number;
}
export declare function rankingRequest(shape: string): RankRequest;
export declare function rankingCases(filter?: RankingFilter): RankingCase[];
/** Export the model input only. The label, baseline order and source data stay in the evaluator. */
export declare function rankingRequests(filter?: RankingFilter): {
    schema: string;
    version: string;
    requests: {
        id: string;
        question: string;
        choice: import("./ranking.mjs").LayaChoice;
    }[];
};
/** Run a trusted host plugin against the same questions through the normal eligibility checks. */
export declare function benchmarkPlugin(plugin: RankingPlugin, filter?: RankingFilter, timeoutMs?: number): Promise<{
    version: string;
    engine: string;
    total: number;
    deterministic: {
        top1: number;
        top3: number;
        mrr: number;
    };
    plugin: {
        top1: number;
        top3: number;
        mrr: number;
    };
    fallbacks: number;
    rows: {
        id: string;
        expected: string;
        deterministic: string[];
        order: string[];
        status: "error" | "invalid" | "timeout" | "single" | "needs-input" | "ranked" | "preference" | "abstained";
        ms: number;
    }[];
}>;
export declare function summarizeRankings(rows: ComparisonRow[]): {
    total: number;
    deterministic: {
        top1: number;
        top3: number;
        mrr: number;
    };
    laya: {
        top1: number;
        top3: number;
        mrr: number;
    };
    disagreements: number;
    wins: number;
    losses: number;
    ties: number;
    abstentions: number;
    medianMs: number;
    p95Ms: number;
};
export declare function compareRankings(filter?: RankingFilter, predictions?: unknown): {
    schema: string;
    version: string;
    source: string;
    order: string;
    model: string;
    revision: string;
    laya: string;
    device: string;
    filter: {
        family?: RankingFamily;
        split?: "development" | "holdout";
    };
    summary: {
        total: number;
        deterministic: {
            top1: number;
            top3: number;
            mrr: number;
        };
        laya: {
            top1: number;
            top3: number;
            mrr: number;
        };
        disagreements: number;
        wins: number;
        losses: number;
        ties: number;
        abstentions: number;
        medianMs: number;
        p95Ms: number;
    };
    byFamily: {
        [k: string]: {
            total: number;
            deterministic: {
                top1: number;
                top3: number;
                mrr: number;
            };
            laya: {
                top1: number;
                top3: number;
                mrr: number;
            };
            disagreements: number;
            wins: number;
            losses: number;
            ties: number;
            abstentions: number;
            medianMs: number;
            p95Ms: number;
        };
    };
    rows: {
        deterministic: string[];
        laya: string[];
        ms: number;
        abstained: boolean;
        id: string;
        shape: string;
        family: RankingFamily;
        split: "development" | "holdout";
        question: string;
        expected: string;
        candidates: RankOption[];
    }[];
};
export type RankingReport = ReturnType<typeof compareRankings>;
export declare function rankingMarkdown(report: RankingReport): string;
