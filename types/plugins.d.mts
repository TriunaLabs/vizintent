import { z } from 'zod';
import { type Row } from './index.mjs';
import { type LintRule, type PolicyRule, type LintOptions } from './lint.mjs';
import { type ValidationResult, type VisualizationSpec, type Accessibility, type SpecFormat } from './spec.mjs';
import { type RenderOptions } from './render.mjs';
import { type ExplorerContract, type ExplorerOptions, type ExplorerPlugin, type ExplorerSession, type ExplorerState } from './explorer.mjs';
declare const mark: z.ZodDiscriminatedUnion<[z.ZodObject<{
    width: z.ZodNumber;
    height: z.ZodNumber;
    fill: z.ZodString;
    x: z.ZodNumber;
    y: z.ZodNumber;
    key: z.ZodOptional<z.ZodString>;
    type: z.ZodLiteral<"rect">;
}, z.core.$strict>, z.ZodObject<{
    key: z.ZodOptional<z.ZodString>;
    type: z.ZodLiteral<"circle">;
    cx: z.ZodNumber;
    cy: z.ZodNumber;
    r: z.ZodNumber;
    fill: z.ZodString;
}, z.core.$strict>, z.ZodObject<{
    key: z.ZodOptional<z.ZodString>;
    type: z.ZodLiteral<"line">;
    x1: z.ZodNumber;
    y1: z.ZodNumber;
    x2: z.ZodNumber;
    y2: z.ZodNumber;
    stroke: z.ZodString;
    strokeWidth: z.ZodNumber;
}, z.core.$strict>, z.ZodObject<{
    text: z.ZodString;
    fill: z.ZodString;
    size: z.ZodOptional<z.ZodNumber>;
    anchor: z.ZodOptional<z.ZodEnum<{
        end: "end";
        start: "start";
        middle: "middle";
    }>>;
    x: z.ZodNumber;
    y: z.ZodNumber;
    key: z.ZodOptional<z.ZodString>;
    type: z.ZodLiteral<"text">;
}, z.core.$strict>], "type">;
export type Mark = z.infer<typeof mark>;
export interface PluginContext {
    fields: Readonly<Record<string, string>>;
    facts: readonly string[];
    rows?: readonly Row[];
    width: number;
    view?: ExplorerState;
    intent?: string;
}
export interface VisualizationPlugin {
    id: string;
    version: string;
    title: string;
    family: 'charts' | 'diagrams' | 'sparklines' | 'explorers';
    explorer?: ExplorerContract;
    accepts: Record<string, 'number' | 'string' | 'boolean' | 'date'>;
    requires?: readonly string[];
    caution: string;
    /** Return a selection reason or null when the request does not fit. */
    recommend: (input: PluginContext) => string | null;
    validate?: (input: PluginContext) => readonly string[];
    describe: (input: PluginContext) => Accessibility;
    render: (input: PluginContext & {
        rows: readonly Row[];
    }) => {
        height: number;
        marks: readonly Mark[];
    };
}
export interface EngineRequest {
    diagram?: VisualizationSpec['diagram'];
    family?: VisualizationPlugin['family'];
    intent?: string;
    mapping?: string;
    fields?: Record<string, string>;
    facts?: readonly string[];
    prefer?: string;
    data?: readonly object[];
    rows?: readonly object[];
    title?: string;
    source?: string;
    accessibility?: Partial<Accessibility>;
    width?: number;
    scale?: 'shared' | 'independent';
    unit?: string;
}
export interface PreferenceRule {
    id: string;
    family?: string;
    intent?: string;
    /** Apply only when the original recommendation has this ID. */
    visual?: string;
    prefer: string;
    reason: string;
}
/** Registrations belong to one engine. No global mutations or code in plans. */
export declare function createVizIntent(): {
    registerVisualization: (plugin: VisualizationPlugin) => () => boolean;
    registerExplorer: (plugin: ExplorerPlugin) => () => boolean;
    explore: (value: VisualizationSpec, rows: readonly object[], options?: ExplorerOptions) => ExplorerSession;
    registerRule: (input: LintRule | PolicyRule) => () => boolean;
    registerPreference: (input: PreferenceRule) => () => boolean;
    plugins: () => string[];
    recommend: (input: EngineRequest) => {
        status: "recommended" | "needs-input";
        recommendation: {
            reasons: string[];
            mapping: Record<string, string>;
            family: "charts" | "diagrams" | "sparklines" | "alternatives" | "explorers";
            id: string;
            title: string;
        } | null;
        alternatives: {
            reasons: string[];
            mapping: Record<string, string>;
            family: "charts" | "diagrams" | "sparklines" | "alternatives" | "explorers";
            id: string;
            title: string;
        }[];
        exclusions: {
            id: string;
            reasons: string[];
        }[];
    };
    specify: (input: EngineRequest) => VisualizationSpec;
    validate: (value: unknown, rows?: readonly object[]) => ValidationResult;
    render: (value: VisualizationSpec, rows: readonly object[], options?: RenderOptions) => string;
    serialize: (spec: VisualizationSpec, format?: SpecFormat) => string;
    parseSpec: (input: string, format?: SpecFormat) => {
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
    lint: (value: unknown, rows?: readonly object[], options?: LintOptions) => import("./lint.mjs").LintReport;
    checkAccessibility: (value: unknown, rows?: readonly object[], options?: Omit<LintOptions, "rules">) => import("./lint.mjs").LintReport;
};
export type VizIntentEngine = ReturnType<typeof createVizIntent>;
export {};
