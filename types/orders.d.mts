/** A fixed, public, synthetic workload. There are no names or customer identifiers. */
export declare const orderCount = 1000000;
export declare const regions: readonly ["East", "Midwest", "South", "West"];
export declare const channels: readonly ["Direct", "Online", "Partner"];
export declare const products: readonly ["Audio", "Cameras", "Displays", "Storage", "Wearables"];
export declare const orderLevels: string[];
export declare const orderFields: string[];
export declare function sampleOrder(id: number): {
    id: number;
    month: number;
    region: "West" | "South" | "Midwest" | "East";
    channel: "Direct" | "Online" | "Partner";
    product: "Storage" | "Audio" | "Cameras" | "Displays" | "Wearables";
    units: number;
    revenue: number;
};
