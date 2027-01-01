export type FieldType = 'number' | 'temporal' | 'string' | 'boolean' | 'mixed' | 'empty';
export interface FieldProfile {
    name: string;
    type: FieldType;
    distinct: number;
    missing: number;
    min?: number | string;
    max?: number | string;
    mean?: number;
    maxLength?: number;
}
export interface DataProfile {
    rowCount: number;
    fields: FieldProfile[];
}
export declare function profile<T extends object>(rows: readonly T[]): DataProfile;
