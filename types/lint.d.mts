import { z } from 'zod';
import { type Row } from './index.mjs';
import { type DataProfile } from './profile.mjs';
import { type VisualizationSpec, type ValidationResult } from './spec.mjs';
export type Severity = 'error' | 'warning' | 'review';
export interface Issue {
    severity: Severity;
    message: string;
    fix: string;
}
export interface Finding extends Issue {
    id: string;
    category: 'data' | 'visualization' | 'accessibility' | 'custom' | 'spec';
    criterion?: string;
}
export interface ContrastPair {
    foreground: string;
    background: string;
    role: 'text' | 'large-text' | 'graphic';
}
export interface ContrastResult extends ContrastPair {
    ratio: number;
    minimum: number;
    passes: boolean;
}
export interface LintReport {
    ok: boolean;
    scope: 'metadata' | 'records';
    artifact: 'svg' | 'html' | 'none';
    summary: Record<Severity, number>;
    findings: Finding[];
    contrast: ContrastResult[];
    rules: string[];
}
export interface LintContext {
    spec: VisualizationSpec;
    rows?: readonly Row[];
    profile?: DataProfile;
}
export interface LintRule {
    id: string;
    check: (context: LintContext) => Issue | readonly Issue[] | null;
}
export declare const ruleId: z.ZodString;
declare const policy: z.ZodObject<{
    severity: z.ZodEnum<{
        error: "error";
        warning: "warning";
        review: "review";
    }>;
    message: z.ZodString;
    fix: z.ZodString;
    id: z.ZodString;
    family: z.ZodOptional<z.ZodString>;
    visual: z.ZodOptional<z.ZodString>;
    metric: z.ZodEnum<{
        unit: "unit";
        source: "source";
        width: "width";
        series: "series";
        rows: "rows";
        missing: "missing";
        categories: "categories";
    }>;
    op: z.ZodEnum<{
        gt: "gt";
        lt: "lt";
        eq: "eq";
    }>;
    value: z.ZodNumber;
}, z.core.$strict>;
export type PolicyRule = z.infer<typeof policy>;
export interface LintOptions {
    rules?: readonly (LintRule | PolicyRule)[];
    contrast?: readonly ContrastPair[];
    /** Optional SVG or HTML export to inspect in place of a fresh render. */
    artifact?: string;
}
export declare function parseRules(input: unknown): PolicyRule[];
export declare function contrastRatio(foreground: string, background: string): number;
export declare function checkContrast({ foreground, background, role }: ContrastPair): ContrastResult;
export declare function asRule(input: LintRule | PolicyRule): LintRule;
export interface Host {
    validate: (value: unknown, rows?: readonly object[]) => ValidationResult;
    render: (spec: VisualizationSpec, rows: readonly object[], options: {
        format: 'html';
    }) => string;
}
export declare function runLint(value: unknown, data: readonly object[] | undefined, options: LintOptions, host: Host, accessOnly?: boolean): LintReport;
export declare function lint(spec: unknown, rows?: readonly object[], options?: LintOptions): LintReport;
export declare function checkAccessibility(spec: unknown, rows?: readonly object[], options?: Omit<LintOptions, 'rules'>): LintReport;
export {};
