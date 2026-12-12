/**
 * Wraps an async route handler so a rejected promise is passed to next(err).
 * Express 4 does not do this on its own, so without the wrapper an async error
 * would never reach the error handler and the request would hang.
 */
const asyncHandler = (fn) => (req, res, next) => Promise.resolve(fn(req, res, next)).catch(next);

module.exports = asyncHandler;
