/**
 * An error that carries an HTTP status code.
 * Services throw it (e.g. new ApiError(404, 'Project not found'))
 * and the central error handler turns it into a JSON response.
 */
class ApiError extends Error {
  constructor(statusCode, message, errors = undefined) {
    super(message);
    this.statusCode = statusCode;
    this.errors = errors;
  }
}

module.exports = ApiError;
