// requireRole('customer') or requireRole('provider', 'admin'). Use after requireAuth.
import { HttpError } from '../utils/httpError.js';

export function requireRole(...roles) {
  return (req, _res, next) => {
    if (!req.user) return next(new HttpError(401, 'Please log in to continue.'));
    if (!roles.includes(req.user.role)) {
      return next(new HttpError(403, 'Your account type cannot perform this action.'));
    }
    next();
  };
}
