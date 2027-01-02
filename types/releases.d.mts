import { type DataAccess } from './access-policy.mjs';
import { type SummaryProvider } from './summary.mjs';
import { ReleaseLimitError } from './release-limit.mjs';
export { ReleaseLimitError };
type Action = 'read' | 'export';
type Decision = 'allow' | 'deny' | 'limit' | 'aborted';
export type ReleaseState = 'scheduled' | 'open' | 'expired' | 'revoked';
export interface ReleaseEvent {
    requestId: string;
    releaseId: string;
    dataset: string;
    revision: string;
    actor: string | null;
    action: Action;
    decision: Decision;
    startedAt: number;
    durationMs: number;
}
export interface ReleaseReservation {
    releaseId: string;
    actor: string;
    action: Action;
    limit: number;
    expiresAt: number;
}
export interface ReportReleaseOptions {
    id: string;
    opensAt: number;
    expiresAt: number;
    readers: readonly string[];
    readLimit: number;
    exportLimit: number;
    /** The host must atomically test and increment the counter. */
    reserve?: (request: ReleaseReservation) => boolean | Promise<boolean>;
    audit?: (event: ReleaseEvent) => void | Promise<void>;
    clock?: () => number;
}
export interface ReleaseShare {
    id: string;
    url: string;
    expiresAt: number;
}
export interface ReportRelease {
    state(): ReleaseState;
    open(resolve: DataAccess['resolve'], shareId?: string): SummaryProvider;
    issueShare(input: {
        recipient: string;
        expiresAt: number;
        baseURL: string;
    }): ReleaseShare;
    revokeShare(id: string): boolean;
    revoke(): void;
}
/** Create once on a trusted host. Only the reader returned by open belongs in a handler. */
export declare function createReportRelease(provider: SummaryProvider, options: ReportReleaseOptions, signal?: AbortSignal): Promise<ReportRelease>;
