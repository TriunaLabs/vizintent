import { type RankingPlugin } from './ranking.mjs';
import { type ConversationPlanner } from './planner.mjs';
import { type ConversationSource } from './sources.mjs';
export * from './planner.mjs';
export { tableSource, jsonSource, type JsonSourceOptions, type ConversationSource } from './sources.mjs';
export interface ConversationOptions {
    sources: readonly ConversationSource[];
    planner: ConversationPlanner;
    ranker?: RankingPlugin;
    timeoutMs?: number;
    rankingTimeoutMs?: number;
}
export interface TurnOptions {
    source?: string;
    refresh?: boolean;
}
/** Use a separate conversation per reader and permission scope. Never execute model text. */
export declare function createConversation({ sources, planner, ranker, timeoutMs, rankingTimeoutMs }: ConversationOptions): {
    send: (message: string, options?: TurnOptions) => Promise<{
        status: "needs-input";
        question: string;
        source: {
            id: string;
            label: string;
            rowCount: number;
            columns: {
                name: string;
                type: import("./profile.mjs").FieldType;
            }[];
        };
        plan: {
            view: "monitor" | "steps" | "compare" | "rank" | "handoffs" | "connections" | "distribution" | "relationship" | "trend" | "sparkline" | "clarify";
            dimension: string;
            measure: string;
            aggregate: "none" | "sum" | "count" | "mean";
            filterColumn: string;
            operator: "none" | "gt" | "lt" | "eq" | "gte" | "lte";
            value: string;
            clarify: string;
        };
        text: string;
    } | {
        status: "rendered";
        question: string;
        source: {
            id: string;
            label: string;
            rowCount: number;
            columns: {
                name: string;
                type: import("./profile.mjs").FieldType;
            }[];
        };
        plan: {
            view: "monitor" | "steps" | "compare" | "rank" | "handoffs" | "connections" | "distribution" | "relationship" | "trend" | "sparkline" | "clarify";
            dimension: string;
            measure: string;
            aggregate: "none" | "sum" | "count" | "mean";
            filterColumn: string;
            operator: "none" | "gt" | "lt" | "eq" | "gte" | "lte";
            value: string;
            clarify: string;
        };
        matched: number;
        req: import("./prepare-rows.mjs").PreparedRequest;
        comparison: {
            question: string;
            clarification: string | undefined;
            warnings: string[];
            candidates: import("./ranking.mjs").RankOption[];
            baseline: import("./ranking.mjs").RankResult;
            results: import("./ranking.mjs").RankResult[];
        };
        chosen: import("./ranking.mjs").RankOption;
        engine: string;
        spec: {
            schema: "vizintent/1";
            engine: string;
            visualization: {
                family: "charts" | "diagrams" | "sparklines" | "alternatives" | "explorers";
                id: string;
                title: string;
            };
            data: {
                source: string;
                mode: "metadata" | "observed";
                rowCount?: number | undefined;
            };
            selection: {
                intent: string;
                fields: Record<string, string>;
                facts: string[];
            } | {
                mapping: string;
                fields: Record<string, string>;
                facts: string[];
            };
            encoding: Record<string, string>;
            layout: {
                width: number;
                unit: string;
                scale: "shared" | "independent";
            };
            accessibility: {
                shortDescription: string;
                longDescription: string;
            };
            decision: {
                reasons: string[];
                alternatives: string[];
                warnings: string[];
                caution: string;
            };
            diagram?: {
                mode?: "compact" | "presentation" | undefined;
                subtitle?: string | undefined;
                note?: string | undefined;
                focus?: string | undefined;
                hub?: string | undefined;
                nodes?: {
                    id: string;
                    group?: string | undefined;
                    detail?: string | undefined;
                }[] | undefined;
                links?: {
                    from: string;
                    to: string;
                    kind: "async" | "return" | "request" | "batch";
                    label?: string | undefined;
                }[] | undefined;
            } | undefined;
            explorer?: {
                key: string;
                levels: string[];
                facets: string[];
                ranges: string[];
                search: string[];
                motion?: {
                    duration: number;
                    easing: "linear" | "ease-in" | "ease-out" | "ease-in-out";
                } | undefined;
            } | undefined;
            plugin?: {
                id: string;
                version: string;
            } | undefined;
        };
        svg: string;
        text: string;
    }>;
    reset: () => void;
};
export type Conversation = ReturnType<typeof createConversation>;
export type ConversationTurn = Awaited<ReturnType<Conversation['send']>>;
