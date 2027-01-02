import { type MappingRequest, type Request } from './index.mjs';
export type RankRequest = Request | MappingRequest;
export interface RankOption {
    key: string;
    id: string;
    title: string;
    family: string;
    description: string;
}
export interface RankInput {
    question: string;
    candidates: readonly RankOption[];
}
export interface RankDecision {
    order: readonly string[];
    abstain?: boolean;
}
export interface RankingPlugin {
    id: string;
    rank(input: RankInput): RankDecision | Promise<RankDecision>;
}
export interface RankResult {
    engine: string;
    status: 'ranked' | 'needs-input' | 'single' | 'preference' | 'abstained' | 'invalid' | 'error' | 'timeout';
    order: string[];
    ms: number;
}
export type LayaChoice = {
    type: 'choice';
    instructions: string;
    criteria: Record<string, string>;
};
export type LayaAnswer = {
    choice: string;
    probabilities: Record<string, number>;
    abstain?: boolean;
    route?: 'auto' | 'review';
};
export type LayaPredict = (question: string, choice: LayaChoice) => LayaAnswer | Promise<LayaAnswer>;
/** Use every eligible key, including the full shape for ambiguous mapping IDs. */
export declare function eligibleOptions(request: RankRequest): {
    options: RankOption[];
    question: string | undefined;
    warnings: string[];
};
export declare function layaChoice(input: RankInput): LayaChoice;
export declare function layaDecision(input: RankInput, answer: LayaAnswer): RankDecision;
/** Supply an application-owned local inference bridge. No model or network client is loaded here. */
export declare function laya(predict: LayaPredict): RankingPlugin;
/** The plugin sees a detached, key-sorted set, with no scores, raw records or benchmark labels. */
export declare function rankInput(question: string, options: readonly RankOption[]): RankInput;
export declare function compareRecommendations({ request, question, plugins, timeoutMs }: {
    request: RankRequest;
    question: string;
    plugins: readonly RankingPlugin[];
    timeoutMs?: number;
}): Promise<{
    question: string;
    clarification: string | undefined;
    warnings: string[];
    candidates: RankOption[];
    baseline: RankResult;
    results: RankResult[];
}>;
/** Require one winner across two independent presentations of the same choices. */
export declare function consensusLaya(predict: LayaPredict): RankingPlugin;
