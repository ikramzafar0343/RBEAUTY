/** A delivery failure that retrying cannot fix (bad recipient, rejected request, unconfigured channel). */
export class PermanentDeliveryError extends Error {
  constructor(message: string) {
    super(message);
    this.name = "PermanentDeliveryError";
  }
}
