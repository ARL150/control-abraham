export class HubError extends Error {
  constructor(
    message: string,
    public status = 500,
    /** Si es true, no tiene sentido reintentar con otro puerto/método. */
    public final = false,
  ) {
    super(message);
    this.name = 'HubError';
  }
}

export const sleep = (ms: number) => new Promise((r) => setTimeout(r, ms));
