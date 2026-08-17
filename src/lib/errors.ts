/**
 * An error whose message is a dictionary key rather than a sentence.
 *
 * The query layer knows what went wrong; it does not know, and should not have
 * to know, which language the person reading the screen has selected. So it
 * throws a key and its interpolation values, the route handler passes those
 * through, and the component that renders the message translates it.
 *
 * Errors that are not this type never reach a user: `fail()` turns them into a
 * generic 500, because a raw database error names columns and constraints and
 * that is a map of the schema handed to whoever asked.
 */
export class UserFacingError extends Error {
  readonly key: string;
  readonly vars: Record<string, string | number> | undefined;

  constructor(key: string, vars?: Record<string, string | number>) {
    super(key);
    this.name = 'UserFacingError';
    this.key = key;
    this.vars = vars;
  }
}

export function isUserFacing(error: unknown): error is UserFacingError {
  return error instanceof UserFacingError;
}
