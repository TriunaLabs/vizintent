/** A valid reader has exhausted the configured allowance for this release. */
export class ReleaseLimitError extends Error {
    constructor() { super('Report limit reached (429).'); this.name = 'ReleaseLimitError'; }
}
