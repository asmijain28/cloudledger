const ApiError = require('../utils/ApiError');

/** Runs when no route matched the request. */
function notFound(req, res, next) {
  next(new ApiError(404, `Route not found: ${req.method} ${req.originalUrl}`));
}

/**
 * Central error handler. Express recognises it as an error handler
 * because it takes four arguments (err, req, res, next).
 * Every error in the app ends up here and leaves as the same JSON shape:
 * { success: false, message, errors? }
 */
// eslint-disable-next-line no-unused-vars
function errorHandler(err, req, res, next) {
  let statusCode = err.statusCode || 500;
  let message = err.message || 'Internal server error';
  let errors = err.errors;

  // Invalid ObjectId, e.g. GET /api/projects/abc
  if (err.name === 'CastError') {
    statusCode = 400;
    message = `Invalid ${err.path}: ${err.value}`;
    errors = undefined;
  }

  // Mongoose schema validation failed
  if (err.name === 'ValidationError') {
    statusCode = 400;
    message = 'Validation failed';
    errors = Object.values(err.errors).map((e) => ({ field: e.path, message: e.message }));
  }

  // Unique index violated, e.g. email already registered
  // For compound indexes like { owner, name } report the user-facing field, not "owner".
  if (err.code === 11000) {
    statusCode = 409;
    const fields = Object.keys(err.keyValue || {}).filter((f) => f !== 'owner');
    const field = fields[0] || 'value';
    message = `A record with this ${field} already exists`;
    errors = [{ field, message: `This ${field} is already in use` }];
  }

  // Bad or expired JWT
  if (err.name === 'JsonWebTokenError' || err.name === 'TokenExpiredError') {
    statusCode = 401;
    message = 'Not authorized: invalid or expired token';
  }

  // File upload problems (too large, wrong field name, ...)
  if (err.name === 'MulterError') {
    statusCode = 400;
    message = err.code === 'LIMIT_FILE_SIZE' ? 'File is too large (max 1 MB)' : err.message;
  }

  // Malformed JSON body
  if (err.type === 'entity.parse.failed') {
    statusCode = 400;
    message = 'Malformed JSON in request body';
  }

  if (statusCode >= 500 && process.env.NODE_ENV !== 'test') {
    console.error(err);
  }

  res.status(statusCode).json({
    success: false,
    message: statusCode >= 500 && process.env.NODE_ENV === 'production' ? 'Internal server error' : message,
    ...(errors && { errors }),
  });
}

module.exports = { notFound, errorHandler };
