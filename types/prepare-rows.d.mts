import { type Row, type Fields, type Request } from './index.mjs';
import type { ConversationPlan, ConversationContext } from './planner.mjs';
export type PreparedRequest = Omit<Request, 'profile' | 'rows'> & {
    rows: Row[];
    fields: Fields;
};
/** Work only with validated field references. Project away columns unrelated to the visual. */
export declare function prepareRows(rows: readonly Row[], plan: ConversationPlan, context: ConversationContext): {
    req: PreparedRequest;
    matched: number;
};
export declare function summarize({ fields, rows }: PreparedRequest): string;
