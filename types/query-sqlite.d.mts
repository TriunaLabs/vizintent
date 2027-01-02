import { type DataAccess } from './access-policy.mjs';
import { z } from 'zod';
import { type DataProvider } from './data-explorer.mjs';
declare const options: z.ZodObject<{
    file: z.ZodString;
    table: z.ZodString;
    key: z.ZodString;
    columns: z.ZodArray<z.ZodString>;
    levels: z.ZodOptional<z.ZodArray<z.ZodString>>;
    facets: z.ZodOptional<z.ZodArray<z.ZodString>>;
    search: z.ZodOptional<z.ZodArray<z.ZodString>>;
    measures: z.ZodOptional<z.ZodArray<z.ZodString>>;
    scope: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
    maxGroups: z.ZodOptional<z.ZodInt>;
    timeoutMs: z.ZodOptional<z.ZodInt>;
}, z.core.$strict>;
export type SQLiteProviderOptions = z.infer<typeof options> & {
    access?: DataAccess;
};
/** The host fixes the database, scope and projection. Every query uses one read-only worker. */
export declare function sqliteProvider(config: SQLiteProviderOptions): DataProvider;
declare const summaryOptions: z.ZodObject<{
    file: z.ZodString;
    table: z.ZodString;
    scope: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodNumber]>>>;
    timeoutMs: z.ZodOptional<z.ZodInt>;
    maxGroups: z.ZodOptional<z.ZodInt>;
}, z.core.$strict>;
export type SQLiteSummaryOptions = z.infer<typeof summaryOptions> & {
    access: DataAccess;
};
export declare function sqliteSummaryProvider(config: SQLiteSummaryOptions): {
    summary(signal?: AbortSignal): Promise<{
        schema: "vizintent-summary/1";
        status: "complete" | "empty" | "partial" | "suppressed";
        groupBy: string;
        measures: string[];
        minSubjects: number;
        groups: {
            label: string;
            subjects: number;
            sums: Record<string, number | null>;
        }[];
    }>;
    assertAccess(): void;
    exportData(input: {
        format: import("./access-policy.mjs").ExportFormat;
    }, signal?: AbortSignal): Promise<import("./downloads.mjs").ExportFile>;
};
export {};
