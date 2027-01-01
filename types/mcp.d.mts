/** The SDK provides the implementation. Hosts can use its transports without installing its types. */
export interface McpServer {
    connect(transport: {
        start(): Promise<void>;
        send(message: object): Promise<void>;
        close(): Promise<void>;
    }): Promise<void>;
    close(): Promise<void>;
    onerror?: (error: Error) => void;
    onclose?: () => void;
}
/** Create a fresh server. The caller owns the transport. */
export declare function createMcpServer(): McpServer;
export declare function startStdioServer(): Promise<McpServer>;
