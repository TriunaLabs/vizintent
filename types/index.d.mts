import { facts, ids, intents, roles } from './catalog.mjs';
import { type MappingRequest, type MappingResult } from './mapping.mjs';
export * from './mapping.mjs';
import type { derived } from './catalog.mjs';
export type Intent = typeof intents[number];
export type Role = typeof roles[number];
export type Fact = typeof facts[number];
export type Visual = typeof ids[number];
export type Family = 'charts' | 'diagrams' | 'sparklines' | 'alternatives';
export type Fields = Partial<Record<Role, string>>;
export type Row = Readonly<Record<string, unknown>>;
type Signal = Fact | typeof derived[number];
export interface Rule {
    id: Visual;
    family: Family;
    title: string;
    why: string;
    caution: string;
    alternative: string;
    path: string;
    intents: Partial<Record<Intent, number>>;
    mapping: Record<string, Role | `${Role}?`>;
    requires?: readonly Signal[];
    byIntent?: Partial<Record<Intent, readonly Signal[]>>;
    exclude?: Partial<Record<Signal, string>>;
    adjust?: readonly (readonly [Signal, number, string])[];
}
export interface Profile {
    categoryCount?: number;
    seriesCount?: number;
    timeCount?: number;
    maxLabelLength?: number;
    hasNegative?: boolean;
    hasMissing?: boolean;
}
export interface Request {
    family?: Exclude<Family, 'alternatives'>;
    intent?: Intent;
    fields?: Fields;
    facts?: readonly Fact[];
    rows?: readonly Row[];
    profile?: Profile;
    prefer?: Visual;
    limit?: number;
}
export interface Candidate {
    id: Visual;
    family: Family;
    title: string;
    score: number;
    reasons: {
        points: number;
        reason: string;
    }[];
    mapping: Record<string, string>;
    caution: string;
    alternative: string;
    rule: string;
}
export interface Result {
    version: string;
    status: 'recommended' | 'needs-input';
    intent: Intent | null;
    fields: Fields;
    profile: Profile;
    warnings: string[];
    question?: string;
    basis?: string;
    recommendation: Candidate | null;
    alternatives: Candidate[];
    exclusions: {
        id: Visual;
        reasons: string[];
    }[];
}
export declare const catalog: () => readonly Rule[];
export declare const vocabulary: () => {
    intents: ("lookup" | "dependencies" | "change" | "summary" | "sequence" | "monitor" | "matrix" | "hierarchy" | "architecture" | "compare" | "reporting" | "process" | "data-flow" | "flow" | "journey" | "rank" | "allowed-transitions" | "causes" | "chronology" | "composition" | "connections" | "decisions" | "distribution" | "handoffs" | "observed-transitions" | "prioritize" | "relationship" | "schedule" | "schema" | "spark-deviation" | "spark-monitor" | "spark-streak" | "spark-target" | "spark-trend" | "spark-volume" | "trend")[];
    roles: ("time" | "threshold" | "high" | "low" | "end" | "start" | "order" | "x" | "y" | "value" | "label" | "target" | "size" | "series" | "category" | "critical" | "stdDev" | "from" | "to" | "step" | "owner")[];
    facts: ("absolute" | "parts" | "handoffs" | "additive" | "hierarchical" | "observations" | "deltas" | "measured-flow" | "observed-events" | "branching" | "messages" | "states" | "authoritative-rules" | "prerequisites" | "reporting-lines" | "components" | "payloads" | "entities" | "thresholds" | "single-effect" | "experience" | "records" | "single-fact")[];
    visuals: ("timeline" | "network" | "area" | "table" | "line" | "sequence" | "sentence" | "architecture" | "flowchart" | "er" | "dependency" | "swimlane" | "quadrant" | "tree" | "org-chart" | "bar" | "waterfall" | "treemap" | "heatmap" | "gantt" | "scatter" | "process" | "data-flow" | "sankey" | "fishbone" | "journey" | "slope" | "bubble" | "donut" | "spark-deviation" | "box-plot" | "column" | "grouped-bar" | "histogram" | "lollipop" | "percent-bar" | "range-band" | "small-multiples" | "spread-band" | "stacked-area" | "stacked-bar" | "target-line" | "threshold-line" | "state-diagram" | "spark-area" | "spark-column" | "spark-line" | "spark-range-band" | "spark-spread-band" | "spark-target-line" | "spark-threshold-line" | "spark-win-loss")[];
};
export declare function recommend(input: MappingRequest): MappingResult;
export declare function recommend(input: Request): Result;
