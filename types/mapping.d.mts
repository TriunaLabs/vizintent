import type { Row } from './index.mjs';
export type MappingFamily = 'charts' | 'diagrams';
export interface MappingRequest {
    /** Shape key, e.g. charts/three, or auto to match named fields across shapes. */
    mapping: string;
    family?: MappingFamily;
    fields?: Readonly<Record<string, string>>;
    rows?: readonly Row[];
    facts?: readonly string[];
    prefer?: string;
    limit?: number;
}
type ValueType = 'string' | 'number' | 'boolean' | 'date';
export interface MappingRule {
    key: string;
    shape: string;
    family: MappingFamily;
    id: string;
    title: string;
    question: string;
    fields: Record<string, ValueType>;
    facts: string[];
    why: string;
    caution: string;
    source: string;
    order: number;
}
export interface MappingCandidate extends MappingRule {
    mapping: Record<string, string>;
    specificity: number;
    reasons: string[];
}
export interface MappingResult {
    version: string;
    status: 'recommended' | 'needs-input';
    recommendation: MappingCandidate | null;
    alternatives: MappingCandidate[];
    exclusions: {
        key: string;
        id: string;
        missing: string[];
        reasons: string[];
    }[];
    warnings: string[];
    question?: string;
}
export declare const mappingCatalog: () => MappingRule[];
export declare const mappingFacts: () => Record<string, string>;
export declare function mappingExample(shape: string): MappingRequest & {
    rows: Row[];
    fields: Record<string, string>;
    facts: string[];
};
export declare function recommendMapping(input: MappingRequest): MappingResult;
export {};
