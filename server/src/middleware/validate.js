const ApiError = require('../utils/ApiError');

/**
 * Reusable validation middleware.
 * validate(schema)          checks req.body
 * validate(schema, 'query') checks req.query
 * On success the parsed (cleaned, type-converted) data replaces the original.
 * On failure it responds 400 with one message per invalid field.
 */
const validate =
  (schema, source = 'body') =>
  (req, res, next) => {
    const result = schema.safeParse(req[source]);
    if (!result.success) {
      const errors = result.error.issues.map((issue) => ({
        field: issue.path.join('.'),
        message: issue.message,
      }));
      return next(new ApiError(400, 'Validation failed', errors));
    }
    if (source === 'query') {
      req.validatedQuery = result.data; // req.query is read-only in some Express versions
    } else {
      req[source] = result.data;
    }
    next();
  };

module.exports = validate;
