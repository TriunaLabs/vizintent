import { type ExportFormat, type bindAccess } from './access-policy.mjs';
import { type DataRow, type DataQuery, type DataPage } from './data-explorer.mjs';
import type { SummaryReport } from './summary.mjs';
export interface ExportFile {
    filename: string;
    contentType: string;
    body: string;
}
export interface ExportRequest {
    format: ExportFormat;
    query?: DataQuery;
    all?: boolean;
}
export interface ExportSource {
    exportData?(request: ExportRequest, signal?: AbortSignal): Promise<ExportFile>;
}
export declare const maxBytes: number;
export declare function describe(format: ExportFormat, summary: boolean): {
    filename: string;
    contentType: string;
};
export declare function parseDownload(request: unknown): {
    format: "html" | "svg" | "json" | "csv" | "yaml";
    query?: {
        page: number;
        pageSize: number;
        sort: {
            column: string;
            direction: "desc" | "asc";
        } | null;
        search: string;
        filters: Record<string, (string | number | boolean)[]>;
        ranges: Record<string, {
            min?: number | undefined;
            max?: number | undefined;
        }>;
        path: (string | number | boolean)[];
        selected: string | null;
    } | undefined;
    all?: boolean | undefined;
};
export declare function makeFile(format: ExportFormat, columns: string[], rows: DataRow[], report?: SummaryReport): Promise<ExportFile>;
type Guard = ReturnType<typeof bindAccess>;
type Execute = (q: DataQuery, signal: AbortSignal | undefined, operation: 'file') => DataPage | Promise<DataPage>;
/** No caller-supplied rows, filenames or policy. Never use a cached page as the export source. */
export declare function rowDownload(guard: Guard | undefined, execute: Execute): (request: ExportRequest, signal?: AbortSignal) => Promise<ExportFile>;
export {};
