import { z } from 'zod';
import { type DataAccess, type ExportFormat } from './access-policy.mjs';
import { type ExportFile } from './downloads.mjs';
declare const buckets: z.ZodArray<z.ZodObject<{
    label: z.ZodString;
    subjects: z.ZodInt;
    measures: z.ZodRecord<z.ZodString, z.ZodObject<{
        subjects: z.ZodInt;
        sum: z.ZodNullable<z.ZodNumber>;
    }, z.core.$strict>>;
}, z.core.$strict>>;
declare const summarySchema: z.ZodObject<{
    schema: z.ZodLiteral<"vizintent-summary/1">;
    status: z.ZodEnum<{
        complete: "complete";
        empty: "empty";
        partial: "partial";
        suppressed: "suppressed";
    }>;
    groupBy: z.ZodString;
    measures: z.ZodArray<z.ZodString>;
    minSubjects: z.ZodInt;
    groups: z.ZodArray<z.ZodObject<{
        label: z.ZodString;
        subjects: z.ZodInt;
        sums: z.ZodRecord<z.ZodString, z.ZodNullable<z.ZodNumber>>;
    }, z.core.$strict>>;
}, z.core.$strict>;
export type SummaryReport = z.infer<typeof summarySchema>;
export type SummaryBucket = z.infer<typeof buckets>[number];
export interface SummaryPlan {
    groupBy: string;
    subject: string;
    measures: string[];
    minSubjects: number;
    scope: Record<string, string | number>;
}
export interface SummaryProvider {
    summary(signal?: AbortSignal): SummaryReport | Promise<SummaryReport>;
    assertAccess(): void;
    exportData(input: {
        format: ExportFormat;
    }, signal?: AbortSignal): Promise<ExportFile>;
}
export declare function validateSummary(input: unknown): SummaryReport;
interface ProtectedSource {
    policy: DataAccess['policy'];
    role: string;
    scope: SummaryPlan['scope'];
    assertAccess(): void;
    read: SummaryProvider['summary'];
    prepare(input: unknown): (snapshot: SummaryReport) => Promise<ExportFile>;
}
export declare function summarySource(provider: SummaryProvider): ProtectedSource;
type Load = (plan: SummaryPlan, signal?: AbortSignal) => SummaryBucket[] | Promise<SummaryBucket[]>;
/** The backend is trusted to apply the complete fixed scope and count distinct contributors. */
export declare function createSummaryAdapter(access: DataAccess, execute: Load): SummaryProvider;
export declare function createSummaryProvider(records: readonly object[], access: DataAccess): {
    summary: (signal?: AbortSignal) => SummaryReport;
    assertAccess: () => void;
    exportData: (input: {
        format: ExportFormat;
    }, signal?: AbortSignal) => Promise<ExportFile>;
};
/** A deliberately separate Explorer with no row, drill, search or restore API. */
export declare function createSummaryExplorer(records: readonly object[], access: DataAccess): {
    snapshot: () => {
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
    };
    exportData: (input: {
        format: ExportFormat;
    }, signal?: AbortSignal) => Promise<ExportFile>;
    assertAccess: () => void;
};
export {};
