// Throw `new HttpError(404, 'Booking not found')` from any controller or
// service; the error middleware turns it into a JSON response.
export class HttpError extends Error {
  constructor(status, message, details) {
    super(message);
    this.name = 'HttpError';
    this.status = status;
    this.details = details;
  }
}
