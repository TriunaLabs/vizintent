import type { DataPage, DataRow, DataValue } from './data-explorer.mjs';
/** A compact, independently scaled series. Missing observations break the line. */
export declare function inlineSparkline(values: readonly (number | null)[], label?: string): string;
export type TableColumn = {
    label: string;
} & ({
    field: string;
    secondary?: string;
    format?: (value: DataValue | null, row: DataRow) => string;
} | {
    series: readonly string[];
});
/** A semantic HTML table. Bind data-sort and data-detail buttons in the host. */
export declare function renderDataTable(page: DataPage, options: {
    key: string;
    columns: readonly TableColumn[];
    caption?: string;
    detail?: string;
}): string;
