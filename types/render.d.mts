import type { DiagramMode } from './diagram.mjs';
import { type VisualizationRequest, type VisualizationSpec, type SpecFormat } from './spec.mjs';
import { type Row } from './index.mjs';
export type RenderFormat = 'svg' | 'html';
export interface RenderOptions {
    format?: RenderFormat;
    mode?: DiagramMode;
}
export type OutputFormat = 'spec' | SpecFormat | RenderFormat;
export declare function render(plan: VisualizationSpec, data: readonly object[], options?: RenderOptions): string;
export declare function exportVisual(spec: VisualizationSpec, rows: readonly Row[], format: RenderFormat, customSVG?: string): string;
export declare function visualize<T extends object = Row>(input: VisualizationRequest<T> & {
    output?: 'spec';
}): VisualizationSpec;
export declare function visualize<T extends object = Row>(input: VisualizationRequest<T> & {
    output: SpecFormat | RenderFormat;
}): string;
