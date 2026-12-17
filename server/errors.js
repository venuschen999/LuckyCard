// An error with a stable code the frontend can show a matching message for.
export class LuckyCardError extends Error {
  constructor(code, status, message) {
    super(message || code);
    this.name = "LuckyCardError";
    this.code = code;
    this.status = status;
  }
}
