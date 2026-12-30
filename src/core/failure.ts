/** What the caller does next:
 *  - `usage`   correct the command
 *  - `source`  this link cannot be read; the others can
 *  - `setup`   stop: the machine or the network needs attention
 *  - `bug`     report it */
export type FailureCode = "usage" | "source" | "setup" | "bug";

/** An expected failure, told to the caller as it is. */
export class Failure extends Error {
  readonly code: FailureCode;
  readonly hint: string | undefined;

  constructor(code: FailureCode, message: string, hint?: string) {
    super(message);
    this.code = code;
    this.hint = hint;
  }
}

/** The site refuses for now. */
export class RateLimit extends Failure {
  constructor() {
    super("source", "the site limits how fast it is read", "run it again later");
  }
}

/** What went wrong, with the cause that `fetch` keeps apart. */
export function describeError(error: unknown): string {
  const { message, cause } = error as Error;
  return cause instanceof Error ? `${message}: ${cause.message}` : message;
}

/** A source that could not be read, or could only in part; the others go on. */
export interface Failed {
  /** The name of the source. */
  source: string;
  url: string;
  message: string;
  hint?: string;
}
