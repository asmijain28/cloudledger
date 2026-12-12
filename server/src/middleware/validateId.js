const ApiError = require('../utils/ApiError');

const OBJECT_ID = /^[0-9a-fA-F]{24}$/;

/** Rejects requests whose :id route parameter is not a valid ObjectId (400 instead of a database error). */
function validateId(req, res, next) {
  if (!OBJECT_ID.test(req.params.id)) {
    return next(new ApiError(400, 'Invalid id'));
  }
  next();
}

module.exports = validateId;
