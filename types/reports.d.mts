import { type SummaryProvider } from './summary.mjs';
import { type ExportSource, type ExportRequest, type ExportFile } from './downloads.mjs';
import { type HttpProviderOptions } from './transport.mjs';
export { createSummaryProvider, createSummaryExplorer, createSummaryAdapter, validateSummary } from './summary.mjs';
export type { SummaryReport, SummaryBucket, SummaryPlan, SummaryProvider } from './summary.mjs';
export type { ExportFile, ExportRequest, ExportSource } from './downloads.mjs';
export type { ExportFormat } from './access-policy.mjs';
type Resolver<T> = (request: Request) => T | null | Promise<T | null>;
export declare function createSummaryHandler(resolve: Resolver<SummaryProvider>): (request: Request) => Promise<Response>;
type Source = ExportSource & {
    assertAccess?(): void;
};
export declare function createExportHandler(resolve: Resolver<Source>): (request: Request) => Promise<Response>;
export declare function httpSummaryProvider(options: HttpProviderOptions): {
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
};
export declare function requestExport(options: HttpProviderOptions, input: ExportRequest, signal?: AbortSignal): Promise<ExportFile>;
