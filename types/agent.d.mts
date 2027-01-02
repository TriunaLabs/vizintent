import { z } from 'zod';
import { type MappingRequest, type MappingResult, type Result } from './index.mjs';
import { type DataProfile } from './profile.mjs';
import { type VisualizationSpec, type ValidationResult } from './spec.mjs';
import { type ExplorerState, type ExplorerSnapshot } from './explorer.mjs';
import { type LintReport } from './lint.mjs';
declare const catalogInput: z.ZodObject<{
    collection: z.ZodOptional<z.ZodEnum<{
        rules: "rules";
        vocabulary: "vocabulary";
        mappings: "mappings";
    }>>;
    family: z.ZodOptional<z.ZodEnum<{
        charts: "charts";
        diagrams: "diagrams";
        sparklines: "sparklines";
    }>>;
    search: z.ZodOptional<z.ZodString>;
    offset: z.ZodOptional<z.ZodInt>;
    limit: z.ZodOptional<z.ZodInt>;
    example: z.ZodOptional<z.ZodString>;
}, z.core.$strict>;
declare const tools: {
    vizintent_catalog: {
        title: string;
        description: string;
        input: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
        output: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
    };
    vizintent_profile: {
        title: string;
        description: string;
        input: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
        output: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
    };
    vizintent_recommend: {
        title: string;
        description: string;
        input: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
        output: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
    };
    vizintent_specify: {
        title: string;
        description: string;
        input: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
        output: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
    };
    vizintent_validate: {
        title: string;
        description: string;
        input: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
        output: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
    };
    vizintent_lint: {
        title: string;
        description: string;
        input: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
        output: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
    };
    vizintent_accessibility: {
        title: string;
        description: string;
        input: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
        output: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
    };
    vizintent_render: {
        title: string;
        description: string;
        input: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
        output: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
    };
    vizintent_explore: {
        title: string;
        description: string;
        input: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
        output: z.ZodObject<z.core.$ZodLooseShape, z.core.$strip>;
    };
};
export type AgentToolName = keyof typeof tools;
type EventResult = Pick<ExplorerSnapshot, 'total' | 'groups' | 'level' | 'keys' | 'selected'> & {
    visible: number;
    state: ExplorerState;
    spec: VisualizationSpec;
    artifact?: {
        mimeType: string;
        content: string;
    };
};
export interface AgentResults {
    vizintent_catalog: ReturnType<typeof browse>;
    vizintent_profile: DataProfile;
    vizintent_recommend: (Result | MappingResult) & {
        exclusionCount: number;
    };
    vizintent_specify: {
        spec: VisualizationSpec;
        yaml?: string;
    };
    vizintent_validate: ValidationResult;
    vizintent_lint: LintReport;
    vizintent_accessibility: LintReport;
    vizintent_render: {
        mimeType: string;
        content: string;
    };
    vizintent_explore: EventResult;
}
declare function browse({ collection, example, search, offset, limit, family }: z.infer<typeof catalogInput>): {
    collection: string;
    request: MappingRequest & {
        rows: import("./index.mjs").Row[];
        fields: Record<string, string>;
        facts: string[];
    };
    total?: undefined;
    items?: undefined;
    next?: undefined;
} | {
    mappingFacts: Record<string, string>;
    intents: ("lookup" | "dependencies" | "change" | "summary" | "sequence" | "monitor" | "schema" | "matrix" | "hierarchy" | "architecture" | "process" | "data-flow" | "journey" | "compare" | "reporting" | "flow" | "rank" | "handoffs" | "allowed-transitions" | "causes" | "chronology" | "composition" | "connections" | "decisions" | "distribution" | "observed-transitions" | "prioritize" | "relationship" | "schedule" | "spark-deviation" | "spark-monitor" | "spark-streak" | "spark-target" | "spark-trend" | "spark-volume" | "trend")[];
    roles: ("time" | "threshold" | "high" | "low" | "end" | "start" | "order" | "x" | "y" | "value" | "label" | "target" | "size" | "series" | "from" | "to" | "category" | "critical" | "stdDev" | "step" | "owner")[];
    facts: ("absolute" | "parts" | "additive" | "hierarchical" | "observations" | "deltas" | "measured-flow" | "observed-events" | "branching" | "messages" | "states" | "authoritative-rules" | "prerequisites" | "reporting-lines" | "components" | "payloads" | "entities" | "thresholds" | "single-effect" | "experience" | "records" | "single-fact" | "handoffs")[];
    visuals: ("timeline" | "network" | "area" | "table" | "line" | "sequence" | "sentence" | "column" | "architecture" | "flowchart" | "er" | "swimlane" | "quadrant" | "tree" | "org-chart" | "bar" | "waterfall" | "treemap" | "heatmap" | "gantt" | "scatter" | "process" | "data-flow" | "sankey" | "fishbone" | "journey" | "dependency" | "slope" | "bubble" | "spark-deviation" | "box-plot" | "donut" | "grouped-bar" | "histogram" | "lollipop" | "percent-bar" | "range-band" | "small-multiples" | "spread-band" | "stacked-area" | "stacked-bar" | "target-line" | "threshold-line" | "state-diagram" | "spark-area" | "spark-column" | "spark-line" | "spark-range-band" | "spark-spread-band" | "spark-target-line" | "spark-threshold-line" | "spark-win-loss")[];
    collection: "vocabulary";
    request?: undefined;
    total?: undefined;
    items?: undefined;
    next?: undefined;
} | {
    collection: "rules" | "mappings";
    total: number;
    items: (import("./index.mjs").Rule | import("./mapping.mjs").MappingRule)[];
    next: number | null;
    request?: undefined;
};
type ObjectSchema = {
    type: 'object';
    properties?: Record<string, unknown>;
    required?: string[];
    [key: string]: unknown;
};
export declare function listTools(): {
    name: "vizintent_catalog" | "vizintent_profile" | "vizintent_recommend" | "vizintent_specify" | "vizintent_validate" | "vizintent_lint" | "vizintent_accessibility" | "vizintent_render" | "vizintent_explore";
    title: string;
    description: string;
    inputSchema: ObjectSchema;
    outputSchema: ObjectSchema;
    annotations: {
        readOnlyHint: boolean;
        destructiveHint: boolean;
        idempotentHint: boolean;
        openWorldHint: boolean;
    };
}[];
/** Function-calling definitions for agent runtimes that accept JSON Schema parameters. */
export declare function functionTools(): {
    type: "function";
    name: "vizintent_catalog" | "vizintent_profile" | "vizintent_recommend" | "vizintent_specify" | "vizintent_validate" | "vizintent_lint" | "vizintent_accessibility" | "vizintent_render" | "vizintent_explore";
    description: string;
    parameters: ObjectSchema;
    strict: false;
}[];
/** The same allowlisted, stateless dispatcher runs in Node, browsers and MCP. */
export declare function callTool<Name extends AgentToolName>(name: Name, args: unknown): AgentResults[Name];
export declare function invokeTool(name: string, args: unknown): {
    content: {
        type: "text";
        text: string;
    }[];
    structuredContent: Record<string, unknown>;
    isError?: undefined;
} | {
    isError: true;
    content: {
        type: "text";
        text: string;
    }[];
    structuredContent?: undefined;
};
export {};
