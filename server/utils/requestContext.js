const { AsyncLocalStorage } = require('node:async_hooks');

// Keeps per-request info (currently: which user is making the request) available
// deep inside services without passing it through every function. The AI client
// uses this to tag each AI call in the AI usage log with the user who caused it.
const storage = new AsyncLocalStorage();

function runWithContext(context, fn) {
  return storage.run(context, fn);
}

function getContext() {
  return storage.getStore() || {};
}

// Express middleware: must run after attachUserProfile.
function attachRequestContext(req, res, next) {
  runWithContext({ userId: req.userProfile?._id || null }, () => next());
}

module.exports = { runWithContext, getContext, attachRequestContext };
