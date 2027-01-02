import { z } from 'zod';
import type { DataPage, DataQuery, DataRow, DataValue } from './data-explorer.mjs';
declare const action: z.ZodEnum<{
    search: "search";
    filter: "filter";
    sort: "sort";
    select: "select";
    read: "read";
    aggregate: "aggregate";
    drill: "drill";
    reveal: "reveal";
    export: "export";
}>;
declare const grant: z.ZodObject<{
    columns: z.ZodArray<z.ZodString>;
    actions: z.ZodArray<z.ZodEnum<{
        search: "search";
        filter: "filter";
        sort: "sort";
        select: "select";
        read: "read";
        aggregate: "aggregate";
        drill: "drill";
        reveal: "reveal";
        export: "export";
    }>>;
    where: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
    masks: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodEnum<{
        redact: "redact";
        last4: "last4";
    }>>>;
    purpose: z.ZodOptional<z.ZodString>;
}, z.core.$strict>;
export declare const accessPolicySchema: z.ZodObject<{
    dataset: z.ZodString;
    revision: z.ZodString;
    tenant: z.ZodString;
    fields: z.ZodRecord<z.ZodString, z.ZodEnum<{
        private: "private";
        public: "public";
        pii: "pii";
    }>>;
    roles: z.ZodRecord<z.ZodString, z.ZodObject<{
        columns: z.ZodArray<z.ZodString>;
        actions: z.ZodArray<z.ZodEnum<{
            search: "search";
            filter: "filter";
            sort: "sort";
            select: "select";
            read: "read";
            aggregate: "aggregate";
            drill: "drill";
            reveal: "reveal";
            export: "export";
        }>>;
        where: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodString>>;
        masks: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodEnum<{
            redact: "redact";
            last4: "last4";
        }>>>;
        purpose: z.ZodOptional<z.ZodString>;
    }, z.core.$strict>>;
}, z.core.$strict>;
declare const identity: z.ZodObject<{
    dataset: z.ZodString;
    role: z.ZodString;
    tenant: z.ZodUnion<readonly [z.ZodString, z.ZodInt]>;
    subject: z.ZodOptional<z.ZodString>;
    claims: z.ZodOptional<z.ZodRecord<z.ZodString, z.ZodUnion<readonly [z.ZodString, z.ZodInt]>>>;
    purpose: z.ZodOptional<z.ZodString>;
    expiresAt: z.ZodOptional<z.ZodInt>;
}, z.core.$strict>;
export type AccessAction = z.infer<typeof action>;
export type AccessIdentity = z.infer<typeof identity>;
type Policy = z.infer<typeof accessPolicySchema>;
type Grant = z.infer<typeof grant>;
export type AccessPolicy = Omit<Policy, 'roles'> & {
    roles: Record<string, Omit<Grant, 'columns' | 'actions'> & {
        columns: readonly string[];
        actions: readonly AccessAction[];
    }>;
};
export interface AccessEvent {
    dataset: string;
    revision: string;
    role: string;
    operation: 'query' | 'export';
    decision: 'allow' | 'deny';
}
export interface DataAccess {
    policy: AccessPolicy;
    /** Trusted, synchronous host state. Return null on logout or revocation. */
    resolve: () => AccessIdentity | null;
    audit?: (event: AccessEvent) => void;
}
export declare class AccessDeniedError extends Error {
    constructor();
}
type Operation = AccessEvent['operation'];
type Scope = Record<string, string | number>;
type Masks = NonNullable<Grant['masks']>;
export interface AccessPlan {
    key: string;
    columns: string[];
    levels: string[];
    facets: string[];
    search: string[];
    measures: string[];
    sortable: string[];
    scope: Scope;
    masks: Masks;
}
type Config = {
    key: string;
    columns: readonly string[];
    levels?: readonly string[];
    facets?: readonly string[];
    search?: readonly string[];
    measures?: readonly string[];
};
export declare function matchesScope(record: object, scope: Scope): boolean;
export declare function maskedValue(value: unknown, mode: Masks[string]): DataValue | null;
export declare function projectRow(row: object, plan: Pick<AccessPlan, 'columns' | 'masks'>): DataRow;
/** Bind one provider to one trusted identity and policy revision. Never change its scope in place. */
export declare function bindAccess(config: Config, access: DataAccess): {
    plan: AccessPlan;
    check: (q: DataQuery, op: Operation) => void;
    complete: (page: DataPage, op: Operation) => DataPage;
    assertAccess: () => void;
    reject: (operation: Operation) => never;
};
export {};
