import type { ExplorerPlugin } from './explorer.mjs';
declare const types: readonly ["Release", "Incident", "Maintenance"];
export interface ServiceEvent {
    id: string;
    time: string;
    team: string;
    service: string;
    type: typeof types[number];
    title: string;
    minutes: number;
}
export declare const eventRequest: {
    family: "explorers";
    prefer: string;
    width: number;
    title: string;
    source: string;
    data: ServiceEvent[];
};
export declare const eventExplorer: ExplorerPlugin;
export {};
