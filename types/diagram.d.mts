import { z } from 'zod';
export declare const diagramOptions: z.ZodObject<{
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
}, z.core.$strict>;
export type DiagramOptions = z.infer<typeof diagramOptions>;
export type DiagramMode = NonNullable<DiagramOptions['mode']>;
/** Names of the 54 primary diagram examples in the reference guide. */
export declare function diagramTypes(): string[];
/** Authored context is opt-in and belongs only to these exact synthetic rows. */
export declare function diagramExample(id: string, mode?: DiagramMode): {
    prefer: string;
    title: string;
    diagram: {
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
    };
    mapping: string;
    family?: import("./mapping.mjs").MappingFamily;
    fields: Readonly<Record<string, string>> & Record<string, string>;
    rows: readonly Readonly<Record<string, unknown>>[] & Readonly<Record<string, unknown>>[];
    facts: readonly string[] & string[];
    limit?: number;
};
