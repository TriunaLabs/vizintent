import { type DiagramOptions } from './diagram.mjs';
import { z } from 'zod';
import { type Request, type MappingRequest, type Role, type Row, type Profile, type Fields } from './index.mjs';
import { type DataProfile } from './profile.mjs';
type Numeric = 'value' | 'target' | 'threshold' | 'critical' | 'low' | 'high' | 'stdDev' | 'size' | 'x' | 'y';
type Names<T> = Extract<keyof T, string>;
type Measures<T> = {
    [K in Names<T>]-?: unknown extends T[K] ? K : NonNullable<T[K]> extends number ? K : never;
}[Names<T>];
export type FieldBindings<T> = {
    [K in Role]?: K extends Numeric ? Measures<T> : Names<T>;
};
type Data<T> = {
    data: readonly T[];
    rows?: never;
    profile?: never;
} | {
    rows: readonly T[];
    data?: never;
    profile?: never;
} | {
    profile?: Profile | DataProfile;
    rows?: never;
    data?: never;
};
export type VisualizationRequest<T extends object = Row> = Data<T> & {
    diagram?: DiagramOptions;
    title?: string;
    source?: string;
    accessibility?: Partial<Accessibility>;
    width?: number;
    unit?: string;
    scale?: 'shared' | 'independent';
} & ((Omit<Request, 'rows' | 'fields' | 'profile'> & {
    mapping?: never;
    fields?: FieldBindings<NoInfer<T>>;
}) | (Omit<MappingRequest, 'rows' | 'fields'> & {
    intent?: never;
    fields?: Record<string, Names<NoInfer<T>>>;
}));
declare const a11y: z.ZodObject<{
    shortDescription: z.ZodString;
    longDescription: z.ZodString;
}, z.core.$strict>;
export declare const schema: z.ZodObject<{
    schema: z.ZodLiteral<"vizintent/1">;
    engine: z.ZodString;
    diagram: z.ZodOptional<z.ZodObject<{
        mode: z.ZodOptional<z.ZodEnum<{
            compact: "compact";
            presentation: "presentation";
        }>>;
        subtitle: z.ZodOptional<z.ZodString>;
        note: z.ZodOptional<z.ZodString>;
        focus: z.ZodOptional<z.ZodString>;
        hub: z.ZodOptional<z.ZodString>;
        nodes: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            group: z.ZodOptional<z.ZodString>;
            detail: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>>>;
        links: z.ZodOptional<z.ZodArray<z.ZodObject<{
            from: z.ZodString;
            to: z.ZodString;
            kind: z.ZodEnum<{
                async: "async";
                return: "return";
                request: "request";
                batch: "batch";
            }>;
            label: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>>>;
    }, z.core.$strict>>;
    explorer: z.ZodOptional<z.ZodObject<{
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
    }, z.core.$strict>>;
    plugin: z.ZodOptional<z.ZodObject<{
        id: z.ZodString;
        version: z.ZodString;
    }, z.core.$strict>>;
    visualization: z.ZodObject<{
        family: z.ZodEnum<{
            charts: "charts";
            diagrams: "diagrams";
            sparklines: "sparklines";
            alternatives: "alternatives";
            explorers: "explorers";
        }>;
        id: z.ZodString;
        title: z.ZodString;
    }, z.core.$strict>;
    data: z.ZodObject<{
        source: z.ZodString;
        mode: z.ZodEnum<{
            metadata: "metadata";
            observed: "observed";
        }>;
        rowCount: z.ZodOptional<z.ZodInt>;
    }, z.core.$strict>;
    selection: z.ZodUnion<readonly [z.ZodObject<{
        intent: z.ZodString;
        fields: z.ZodRecord<z.ZodString, z.ZodString>;
        facts: z.ZodArray<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        mapping: z.ZodString;
        fields: z.ZodRecord<z.ZodString, z.ZodString>;
        facts: z.ZodArray<z.ZodString>;
    }, z.core.$strict>]>;
    encoding: z.ZodRecord<z.ZodString, z.ZodString>;
    layout: z.ZodObject<{
        width: z.ZodInt;
        unit: z.ZodString;
        scale: z.ZodEnum<{
            shared: "shared";
            independent: "independent";
        }>;
    }, z.core.$strict>;
    accessibility: z.ZodObject<{
        shortDescription: z.ZodString;
        longDescription: z.ZodString;
    }, z.core.$strict>;
    decision: z.ZodObject<{
        reasons: z.ZodArray<z.ZodString>;
        alternatives: z.ZodArray<z.ZodString>;
        warnings: z.ZodArray<z.ZodString>;
        caution: z.ZodString;
    }, z.core.$strict>;
}, z.core.$strict>;
export type Accessibility = z.infer<typeof a11y>;
export type VisualizationSpec = z.infer<typeof schema>;
export type ValidationResult = {
    valid: true;
    spec: VisualizationSpec;
} | {
    valid: false;
    errors: string[];
};
export type SpecFormat = 'json' | 'yaml' | 'yml';
export declare const specSchema: z.core.ZodStandardJSONSchemaPayload<z.ZodObject<{
    schema: z.ZodLiteral<"vizintent/1">;
    engine: z.ZodString;
    diagram: z.ZodOptional<z.ZodObject<{
        mode: z.ZodOptional<z.ZodEnum<{
            compact: "compact";
            presentation: "presentation";
        }>>;
        subtitle: z.ZodOptional<z.ZodString>;
        note: z.ZodOptional<z.ZodString>;
        focus: z.ZodOptional<z.ZodString>;
        hub: z.ZodOptional<z.ZodString>;
        nodes: z.ZodOptional<z.ZodArray<z.ZodObject<{
            id: z.ZodString;
            group: z.ZodOptional<z.ZodString>;
            detail: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>>>;
        links: z.ZodOptional<z.ZodArray<z.ZodObject<{
            from: z.ZodString;
            to: z.ZodString;
            kind: z.ZodEnum<{
                async: "async";
                return: "return";
                request: "request";
                batch: "batch";
            }>;
            label: z.ZodOptional<z.ZodString>;
        }, z.core.$strict>>>;
    }, z.core.$strict>>;
    explorer: z.ZodOptional<z.ZodObject<{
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
    }, z.core.$strict>>;
    plugin: z.ZodOptional<z.ZodObject<{
        id: z.ZodString;
        version: z.ZodString;
    }, z.core.$strict>>;
    visualization: z.ZodObject<{
        family: z.ZodEnum<{
            charts: "charts";
            diagrams: "diagrams";
            sparklines: "sparklines";
            alternatives: "alternatives";
            explorers: "explorers";
        }>;
        id: z.ZodString;
        title: z.ZodString;
    }, z.core.$strict>;
    data: z.ZodObject<{
        source: z.ZodString;
        mode: z.ZodEnum<{
            metadata: "metadata";
            observed: "observed";
        }>;
        rowCount: z.ZodOptional<z.ZodInt>;
    }, z.core.$strict>;
    selection: z.ZodUnion<readonly [z.ZodObject<{
        intent: z.ZodString;
        fields: z.ZodRecord<z.ZodString, z.ZodString>;
        facts: z.ZodArray<z.ZodString>;
    }, z.core.$strict>, z.ZodObject<{
        mapping: z.ZodString;
        fields: z.ZodRecord<z.ZodString, z.ZodString>;
        facts: z.ZodArray<z.ZodString>;
    }, z.core.$strict>]>;
    encoding: z.ZodRecord<z.ZodString, z.ZodString>;
    layout: z.ZodObject<{
        width: z.ZodInt;
        unit: z.ZodString;
        scale: z.ZodEnum<{
            shared: "shared";
            independent: "independent";
        }>;
    }, z.core.$strict>;
    accessibility: z.ZodObject<{
        shortDescription: z.ZodString;
        longDescription: z.ZodString;
    }, z.core.$strict>;
    decision: z.ZodObject<{
        reasons: z.ZodArray<z.ZodString>;
        alternatives: z.ZodArray<z.ZodString>;
        warnings: z.ZodArray<z.ZodString>;
        caution: z.ZodString;
    }, z.core.$strict>;
}, z.core.$strict>>;
export declare function summary(p: Profile | DataProfile | undefined, fields: Fields): Profile | undefined;
export declare function specify<T extends object = Row>(input: VisualizationRequest<T>): VisualizationSpec;
export declare function validate(value: unknown, rows?: readonly object[]): ValidationResult;
export declare function serialize(spec: VisualizationSpec, format?: SpecFormat): string;
export declare function encode(value: VisualizationSpec, format: SpecFormat): string;
export declare function parseSpec(input: string, format?: SpecFormat): VisualizationSpec;
export declare function decode(input: string, format: SpecFormat): unknown;
export {};
