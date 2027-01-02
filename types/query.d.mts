import { type AccessPlan, type DataAccess } from './access-policy.mjs';
import type { DataConfig } from './data-explorer.mjs';
import { type DataPage, type DataProvider, type DataQuery, type DataValue } from './data-explorer.mjs';
export { dataQuery, dataQuerySchema, createDataProvider } from './data-explorer.mjs';
export type { DataPage, DataQuery, DataProvider, DataConfig, DataValue, DataGroup, DataRow, MeasureStats } from './data-explorer.mjs';
/** Check the shape, scope and effective page before accepting an asynchronous response. */
export declare function validateDataPage(result: unknown, request: DataQuery): DataPage;
/** Trusted server adapter. Apply plan.scope before counts, groups, lookup and paging.
 * Return the scope keys on each row for verification. They are stripped before release. */
export declare function createAccessProvider<T extends object>(config: DataConfig<T> & {
    access: DataAccess;
}, execute: (plan: AccessPlan, query: DataQuery, signal?: AbortSignal) => DataPage | Promise<DataPage>): DataProvider;
export interface QueryOptions {
    initial?: Partial<DataQuery>;
    timeoutMs?: number;
}
/** A single-reader session. Abort superseded requests, including providers that ignore signals. */
export declare function createQuerySession(provider: DataProvider, { initial, timeoutMs }?: QueryOptions): {
    update: (patch: Partial<DataQuery>) => Promise<DataPage>;
    restore: (input: DataQuery) => Promise<DataPage>;
    refresh: () => Promise<DataPage>;
    reset: () => Promise<DataPage>;
    cancel: () => void;
    clear: () => void;
    pending: () => boolean;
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
    snapshot: () => DataPage | undefined;
    page: (page: number) => Promise<DataPage>;
    pageSize: (pageSize: number) => Promise<DataPage>;
    sort: (column: string, direction?: "asc" | "desc") => Promise<DataPage>;
    search: (search: string) => Promise<DataPage>;
    filter: (column: string, values: readonly DataValue[]) => Promise<DataPage>;
    drill(value: DataValue): Promise<DataPage>;
    back(depth?: number): Promise<DataPage>;
    select: (value: string | number | null) => Promise<DataPage>;
};
export type QuerySession = ReturnType<typeof createQuerySession>;
export interface HttpProviderOptions {
    url: string;
    headers?: Readonly<Record<string, string>>;
    credentials?: RequestCredentials;
    fetch?: typeof fetch;
}
export declare function httpProvider({ url, headers, credentials, fetch: send }: HttpProviderOptions): DataProvider;
/** Resolve a new authorized scope for each request. Returning null denies the entire query. */
export declare function createQueryHandler(resolve: (request: Request) => DataProvider | null | Promise<DataProvider | null>): (request: Request) => Promise<Response>;
