import type { ConversationSource } from './sources.mjs';
/** Node 22.13+ only. The host names a fixed database, table and columns. */
export declare function sqliteSource({ id, file, table, columns, label }: {
    id: string;
    file: string;
    table: string;
    columns: readonly string[];
    label?: string;
}): ConversationSource;
