import type { Row } from './index.mjs';
export interface ConversationSource {
    id: string;
    label: string;
    read: (signal: AbortSignal) => Promise<readonly Row[]> | readonly Row[];
}
export declare function tableSource(id: string, rows: readonly Row[], label?: string): ConversationSource;
export interface JsonSourceOptions {
    id: string;
    url: string;
    label?: string;
    headers?: Readonly<Record<string, string>>;
    select?: (payload: unknown) => readonly Row[];
    fetch?: typeof fetch;
}
/** Fix addresses and credentials in the host. The model has no URL or query parameter. */
export declare function jsonSource({ id, url, label, headers, select, fetch: load }: JsonSourceOptions): ConversationSource;
export declare function checkedRows(rows: readonly Row[]): {
    name: string;
    type: import("./profile.mjs").FieldType;
}[];
