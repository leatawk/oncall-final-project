// validate(requestDto, 'body' | 'query' | 'params')
// Runs a request DTO (dto/*.request.dto.js); on success puts the cleaned data in req.valid,
// on failure answers 400 with field-by-field messages.
import { HttpError } from '../utils/httpError.js';

export function validate(requestDto, source = 'body') {
  return (req, _res, next) => {
    const { value, errors } = requestDto(req[source] ?? {}, req);
    if (Object.keys(errors).length > 0) {
      return next(new HttpError(400, 'Please correct the highlighted fields.', { fields: errors }));
    }
    req.valid = { ...(req.valid ?? {}), ...value };
    next();
  };
}
