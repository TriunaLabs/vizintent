export interface HttpProviderOptions {
    url: string;
    headers?: Readonly<Record<string, string>>;
    credentials?: RequestCredentials;
    fetch?: typeof fetch;
}
export declare const media = "application/json";
export declare function readText(body: ReadableStream<Uint8Array> | null, limit: number): Promise<string>;
export declare function isJSON(h: Headers): boolean;
export declare function endpointURL(url: string): URL;
export declare function json(body: ReadableStream<Uint8Array> | null, limit: number): Promise<any>;
