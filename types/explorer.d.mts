import { z } from 'zod';
import { type Row } from './index.mjs';
import type { VisualizationSpec } from './spec.mjs';
import type { RenderOptions } from './render.mjs';
import type { VisualizationPlugin } from './plugins.mjs';
declare const scalar: z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>;
declare const interval: z.ZodObject<{
    min: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
    max: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
}, z.core.$strict>;
declare const motion: z.ZodObject<{
    duration: z.ZodInt;
    easing: z.ZodEnum<{
        linear: "linear";
        "ease-in": "ease-in";
        "ease-out": "ease-out";
        "ease-in-out": "ease-in-out";
    }>;
}, z.core.$strict>;
/** Describes capabilities in terms of field roles, never source column names. */
export declare const explorerDefinition: z.ZodObject<{
    key: z.ZodString;
    levels: z.ZodArray<z.ZodString>;
    facets: z.ZodArray<z.ZodString>;
    ranges: z.ZodArray<z.ZodString>;
    search: z.ZodArray<z.ZodString>;
    motion: z.ZodOptional<z.ZodObject<{
        duration: z.ZodInt;
        easing: z.ZodEnum<{
            linear: "linear";
            "ease-in": "ease-in";
            "ease-out": "ease-out";
            "ease-in-out": "ease-in-out";
        }>;
    }, z.core.$strict>>;
}, z.core.$strict>;
export type ExplorerContract = {
    key: string;
    levels: readonly string[];
    facets: readonly string[];
    ranges: readonly string[];
    search: readonly string[];
    motion?: z.infer<typeof motion>;
};
export type ExplorerPlugin = VisualizationPlugin & {
    family: 'explorers';
    explorer: ExplorerContract;
};
export type ExplorerValue = z.infer<typeof scalar>;
export type ExplorerRange = z.infer<typeof interval>;
export declare const explorerStateSchema: z.ZodObject<{
    schema: z.ZodLiteral<"vizintent-view/1">;
    plugin: z.ZodObject<{
        id: z.ZodString;
        version: z.ZodString;
    }, z.core.$strict>;
    filters: z.ZodRecord<z.ZodString, z.ZodArray<z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>>>;
    ranges: z.ZodRecord<z.ZodString, z.ZodObject<{
        min: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
        max: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
    }, z.core.$strict>>;
    query: z.ZodString;
    path: z.ZodArray<z.ZodObject<{
        role: z.ZodString;
        value: z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>;
    }, z.core.$strict>>;
    selected: z.ZodNullable<z.ZodString>;
}, z.core.$strict>;
export declare const explorerStateJSONSchema: z.core.ZodStandardJSONSchemaPayload<z.ZodObject<{
    schema: z.ZodLiteral<"vizintent-view/1">;
    plugin: z.ZodObject<{
        id: z.ZodString;
        version: z.ZodString;
    }, z.core.$strict>;
    filters: z.ZodRecord<z.ZodString, z.ZodArray<z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>>>;
    ranges: z.ZodRecord<z.ZodString, z.ZodObject<{
        min: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
        max: z.ZodOptional<z.ZodUnion<readonly [z.ZodNumber, z.ZodString]>>;
    }, z.core.$strict>>;
    query: z.ZodString;
    path: z.ZodArray<z.ZodObject<{
        role: z.ZodString;
        value: z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>;
    }, z.core.$strict>>;
    selected: z.ZodNullable<z.ZodString>;
}, z.core.$strict>>;
export type ExplorerState = z.infer<typeof explorerStateSchema>;
export interface ExplorerSnapshot {
    state: ExplorerState;
    total: number;
    rows: Row[];
    keys: string[];
    level: string | null;
    groups: {
        value: ExplorerValue;
        count: number;
    }[];
    selected: Row | null;
}
export type ExplorerAction = 'filter' | 'range' | 'search' | 'drill' | 'back' | 'select' | 'reset' | 'restore';
export interface ExplorerChange {
    action: ExplorerAction;
    previous: ExplorerState;
    view: ExplorerSnapshot;
}
export interface MotionEvent {
    action: ExplorerAction;
    duration: number;
    easing: NonNullable<ExplorerContract['motion']>['easing'];
    entered: string[];
    retained: string[];
    exited: string[];
    previous: string | null;
    selected: string | null;
}
export interface ExplorerOptions {
    reducedMotion?: boolean;
    onMotion?: (transition: MotionEvent) => void;
    onChange?: (change: ExplorerChange) => void;
}
export declare function checkContract(plugin: VisualizationPlugin): void;
export declare function checkKeys(rows: readonly Row[], key: string): void;
type Draw = (rows: Row[], state: ExplorerState, options: RenderOptions) => string;
export declare function startExplorer(plan: VisualizationSpec, plugin: ExplorerPlugin, records: readonly object[], draw: Draw, options?: ExplorerOptions): {
    snapshot: () => ExplorerSnapshot;
    save: () => {
        schema: "vizintent-view/1";
        plugin: {
            id: string;
            version: string;
        };
        filters: Record<string, (string | number | boolean)[]>;
        ranges: Record<string, {
            min?: string | number | undefined;
            max?: string | number | undefined;
        }>;
        query: string;
        path: {
            role: string;
            value: string | number | boolean;
        }[];
        selected: string | null;
    };
    restore: (state: unknown) => ExplorerSnapshot;
    reset: () => ExplorerSnapshot;
    filter(k: string, values: readonly ExplorerValue[] | null): ExplorerSnapshot;
    range(k: string, bounds: ExplorerRange | null): ExplorerSnapshot;
    search: (query: string) => ExplorerSnapshot;
    drill(value: ExplorerValue): ExplorerSnapshot;
    back(depth?: number): ExplorerSnapshot;
    select: (id: string | number | null) => ExplorerSnapshot;
    subscribe(fn: NonNullable<ExplorerOptions["onChange"]>): () => boolean;
    onMotion(fn: NonNullable<ExplorerOptions["onMotion"]>): () => boolean;
    setReducedMotion(value: boolean): void;
    render(options?: RenderOptions): string;
};
export type ExplorerSession = ReturnType<typeof startExplorer>;
export {};
