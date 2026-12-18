const { sendError } = require('../utils/apiResponse');

// Validates req.body against a zod schema. On success, replaces req.body with the
// parsed (and defaulted/coerced) value so downstream code can trust its shape.
function validateBody(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.body);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      const message = firstIssue
        ? `${firstIssue.path.join('.') || 'body'}: ${firstIssue.message}`
        : 'Invalid request body';
      return sendError(res, 400, message);
    }
    req.body = result.data;
    next();
  };
}

// Validated query values are stored on req.validatedQuery (Express 5 makes req.query
// read-only, so we do not overwrite it).
function validateQuery(schema) {
  return (req, res, next) => {
    const result = schema.safeParse(req.query);
    if (!result.success) {
      const firstIssue = result.error.issues[0];
      const message = firstIssue
        ? `${firstIssue.path.join('.') || 'query'}: ${firstIssue.message}`
        : 'Invalid query parameters';
      return sendError(res, 400, message);
    }
    req.validatedQuery = result.data;
    next();
  };
}

// Rejects route params that are not valid MongoDB ids with a clean 400, instead of a
// Mongoose CastError turning into a 500.
function validateObjectIdParam(paramName = 'id') {
  return (req, res, next) => {
    if (!/^[0-9a-fA-F]{24}$/.test(String(req.params[paramName] || ''))) {
      return sendError(res, 400, `${paramName}: must be a valid id`);
    }
    next();
  };
}

module.exports = { validateBody, validateQuery, validateObjectIdParam };
