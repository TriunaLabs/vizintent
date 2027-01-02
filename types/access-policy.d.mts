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
export declare const fileFormat: z.ZodEnum<{
    html: "html";
    svg: "svg";
    json: "json";
    csv: "csv";
    yaml: "yaml";
}>;
export type ExportFormat = z.infer<typeof fileFormat>;
declare const summary: z.ZodObject<{
    subject: z.ZodString;
    groupBy: z.ZodString;
    measures: z.ZodArray<z.ZodString>;
    minSubjects: z.ZodInt;
}, z.core.$strict>;
declare const download: z.ZodObject<{
    formats: z.ZodArray<z.ZodEnum<{
        html: "html";
        svg: "svg";
        json: "json";
        csv: "csv";
        yaml: "yaml";
    }>>;
    maxRows: z.ZodInt;
    columns: z.ZodOptional<z.ZodArray<z.ZodString>>;
    bulk: z.ZodOptional<z.ZodBoolean>;
}, z.core.$strict>;
declare const grant: z.ZodObject<{
    summary: z.ZodOptional<z.ZodObject<{
        subject: z.ZodString;
        groupBy: z.ZodString;
        measures: z.ZodArray<z.ZodString>;
        minSubjects: z.ZodInt;
    }, z.core.$strict>>;
    download: z.ZodOptional<z.ZodObject<{
        formats: z.ZodArray<z.ZodEnum<{
            html: "html";
            svg: "svg";
            json: "json";
            csv: "csv";
            yaml: "yaml";
        }>>;
        maxRows: z.ZodInt;
        columns: z.ZodOptional<z.ZodArray<z.ZodString>>;
        bulk: z.ZodOptional<z.ZodBoolean>;
    }, z.core.$strict>>;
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
        summary: z.ZodOptional<z.ZodObject<{
            subject: z.ZodString;
            groupBy: z.ZodString;
            measures: z.ZodArray<z.ZodString>;
            minSubjects: z.ZodInt;
        }, z.core.$strict>>;
        download: z.ZodOptional<z.ZodObject<{
            formats: z.ZodArray<z.ZodEnum<{
                html: "html";
                svg: "svg";
                json: "json";
                csv: "csv";
                yaml: "yaml";
            }>>;
            maxRows: z.ZodInt;
            columns: z.ZodOptional<z.ZodArray<z.ZodString>>;
            bulk: z.ZodOptional<z.ZodBoolean>;
        }, z.core.$strict>>;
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
    roles: Record<string, Omit<Grant, 'columns' | 'actions' | 'summary' | 'download'> & {
        columns: readonly string[];
        actions: readonly AccessAction[];
        summary?: Omit<z.infer<typeof summary>, 'measures'> & {
            measures: readonly string[];
        };
        download?: Omit<z.infer<typeof download>, 'formats' | 'columns'> & {
            formats: readonly ExportFormat[];
            columns?: readonly string[];
        };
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
export declare function bindPolicy(access: DataAccess): {
    role: {
        columns: string[];
        actions: ("search" | "filter" | "sort" | "select" | "read" | "aggregate" | "drill" | "reveal" | "export")[];
        summary?: {
            subject: string;
            groupBy: string;
            measures: string[];
            minSubjects: number;
        } | undefined;
        download?: {
            formats: ("html" | "svg" | "json" | "csv" | "yaml")[];
            maxRows: number;
            columns?: string[] | undefined;
            bulk?: boolean | undefined;
        } | undefined;
        where?: Record<string, string> | undefined;
        masks?: Record<string, "redact" | "last4"> | undefined;
        purpose?: string | undefined;
    };
    can: (a: AccessAction) => boolean;
    scope: Scope;
    policy: {
        dataset: string;
        revision: string;
        tenant: string;
        fields: Record<string, "private" | "public" | "pii">;
        roles: Record<string, {
            columns: string[];
            actions: ("search" | "filter" | "sort" | "select" | "read" | "aggregate" | "drill" | "reveal" | "export")[];
            summary?: {
                subject: string;
                groupBy: string;
                measures: string[];
                minSubjects: number;
            } | undefined;
            download?: {
                formats: ("html" | "svg" | "json" | "csv" | "yaml")[];
                maxRows: number;
                columns?: string[] | undefined;
                bulk?: boolean | undefined;
            } | undefined;
            where?: Record<string, string> | undefined;
            masks?: Record<string, "redact" | "last4"> | undefined;
            purpose?: string | undefined;
        }>;
    };
    user: {
        dataset: string;
        role: string;
        tenant: string | number;
        subject?: string | undefined;
        claims?: Record<string, string | number> | undefined;
        purpose?: string | undefined;
        expiresAt?: number | undefined;
    };
    assertAccess: () => void;
    report: (operation: Operation, decision: AccessEvent["decision"]) => void;
    reject: (operation: Operation) => never;
};
export declare function bindAccess(config: Config, access: DataAccess): {
    plan: AccessPlan;
    check: (q: DataQuery, op: Operation | "file") => void;
    complete: (page: DataPage, op: Operation | "file") => DataPage;
    assertAccess: () => void;
    reject: (operation: Operation) => never;
    report: (operation: Operation, decision: AccessEvent["decision"]) => void;
    files: {
        formats: ("html" | "svg" | "json" | "csv" | "yaml")[];
        maxRows: number;
        columns?: string[] | undefined;
        bulk?: boolean | undefined;
    } | undefined;
    exported: string[];
};
export {};
