// validate(validatorFn, 'body' | 'query' | 'params')
// Runs a validator; on success puts the cleaned data in req.valid,
// on failure answers 400 with field-by-field messages.
import { HttpError } from '../utils/httpError.js';

export function validate(validator, source = 'body') {
  return (req, _res, next) => {
    const { value, errors } = validator(req[source] ?? {}, req);
    if (Object.keys(errors).length > 0) {
      return next(new HttpError(400, 'Please correct the highlighted fields.', { fields: errors }));
    }
    req.valid = { ...(req.valid ?? {}), ...value };
    next();
  };
}
