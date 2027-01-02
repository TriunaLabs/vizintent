import { type ExportSource } from './downloads.mjs';
import { type ExportFormat, type DataAccess } from './access-policy.mjs';
import { z } from 'zod';
declare const scalar: z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>;
export declare const dataQuerySchema: z.ZodObject<{
    page: z.ZodInt;
    pageSize: z.ZodInt;
    sort: z.ZodNullable<z.ZodObject<{
        column: z.ZodString;
        direction: z.ZodEnum<{
            desc: "desc";
            asc: "asc";
        }>;
    }, z.core.$strict>>;
    search: z.ZodString;
    filters: z.ZodRecord<z.ZodString, z.ZodArray<z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>>>;
    ranges: z.ZodRecord<z.ZodString, z.ZodObject<{
        min: z.ZodOptional<z.ZodNumber>;
        max: z.ZodOptional<z.ZodNumber>;
    }, z.core.$strict>>;
    path: z.ZodArray<z.ZodUnion<readonly [z.ZodString, z.ZodNumber, z.ZodBoolean]>>;
    selected: z.ZodNullable<z.ZodString>;
}, z.core.$strict>;
export type DataQuery = z.infer<typeof dataQuerySchema>;
export type DataValue = z.infer<typeof scalar>;
export type DataRow = Record<string, DataValue | null>;
type Column<T> = Extract<keyof T, string>;
export interface DataConfig<T extends object> {
    /** Omit only for trusted, unrestricted input. */
    access?: DataAccess;
    key: Column<T>;
    /** Only these scalar columns can be queried or returned. Include the key. */
    columns: readonly Column<T>[];
    levels?: readonly Column<T>[];
    facets?: readonly Column<T>[];
    search?: readonly Column<T>[];
    /** Numeric columns that can be summed or filtered by interval. */
    measures?: readonly Column<T>[];
    pageSize?: number;
    sort?: {
        column: Column<T>;
        direction: 'asc' | 'desc';
    };
}
export interface MeasureStats {
    count: number;
    sum: number;
    min: number | null;
    max: number | null;
    mean: number | null;
}
export interface DataGroup {
    value: DataValue;
    count: number;
    sums: Record<string, number>;
    aggregates?: Record<string, MeasureStats>;
}
export interface DataPage {
    query: DataQuery;
    total: number;
    matched: number;
    pages: number;
    rows: DataRow[];
    level: string | null;
    groups: DataGroup[];
    sums: Record<string, number>;
    aggregates?: Record<string, MeasureStats>;
    selected: DataRow | null;
}
/** An application can implement this same contract with server-side aggregation. */
export interface DataProvider extends ExportSource {
    assertAccess?(): void;
    exportPage?(query: DataQuery, signal?: AbortSignal): DataRow[] | Promise<DataRow[]>;
    query(query: DataQuery, signal?: AbortSignal): DataPage | Promise<DataPage>;
}
export declare function dataQuery(patch?: Partial<DataQuery>): DataQuery;
/** Cache just the most recent filtered population and ordering, never every page. */
export declare function createDataProvider<T extends object>(records: readonly T[], config: DataConfig<NoInfer<T>>): {
    exportData: (request: import("./downloads.mjs").ExportRequest, signal?: AbortSignal) => Promise<import("./downloads.mjs").ExportFile>;
    query: (q: DataQuery, signal?: AbortSignal) => DataPage;
    exportPage: (q: DataQuery, signal?: AbortSignal) => DataRow[];
    assertAccess: () => void | undefined;
};
/** Local controller. Changing the population or sort starts at page one. */
export declare function createDataExplorer<T extends object>(records: readonly T[], config: DataConfig<NoInfer<T>>): {
    snapshot: () => DataPage;
    save: () => {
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
    };
    restore: (input: DataQuery) => DataPage;
    update: (patch: Partial<DataQuery>) => DataPage;
    exportPage: () => DataRow[];
    exportData: (input: {
        format: ExportFormat;
        all?: boolean;
    }, signal?: AbortSignal) => Promise<import("./downloads.mjs").ExportFile>;
    reset: () => DataPage;
    page: (page: number) => DataPage;
    pageSize: (pageSize: number) => DataPage;
    sort: (column: Column<T>, direction?: "asc" | "desc") => DataPage;
    search: (search: string) => DataPage;
    filter(column: Column<T>, values: readonly DataValue[]): DataPage;
    range(column: Column<T>, min?: number, max?: number): DataPage;
    drill(value: DataValue): DataPage;
    back: (depth?: number) => DataPage;
    select: (value: string | number | null) => DataPage;
};
export { renderDataTable, inlineSparkline, type TableColumn } from './data-table.mjs';
