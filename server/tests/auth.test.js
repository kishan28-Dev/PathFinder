const test = require('node:test');
const assert = require('node:assert/strict');

// clerkMiddleware() reads its keys at construction time, so dummy values must be in
// place before middleware/auth.js is required, even though these unit tests only
// exercise our own requireAdmin logic (not real Clerk verification).
process.env.CLERK_SECRET_KEY = process.env.CLERK_SECRET_KEY || 'sk_test_dummy';
process.env.CLERK_PUBLISHABLE_KEY = process.env.CLERK_PUBLISHABLE_KEY || 'pk_test_dummy';

const { requireAdmin } = require('../middleware/auth');

function mockRes() {
  const res = {};
  res.statusCode = null;
  res.body = null;
  res.status = (code) => {
    res.statusCode = code;
    return res;
  };
  res.json = (body) => {
    res.body = body;
    return res;
  };
  return res;
}

test('requireAdmin blocks a request with no user profile', () => {
  const res = mockRes();
  let nextCalled = false;
  requireAdmin({ userProfile: null }, res, () => (nextCalled = true));

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
  assert.equal(res.body.success, false);
});

test('requireAdmin blocks a regular user', () => {
  const res = mockRes();
  let nextCalled = false;
  requireAdmin({ userProfile: { role: 'user' } }, res, () => (nextCalled = true));

  assert.equal(nextCalled, false);
  assert.equal(res.statusCode, 403);
});

test('requireAdmin allows an admin through to next()', () => {
  const res = mockRes();
  let nextCalled = false;
  requireAdmin({ userProfile: { role: 'admin' } }, res, () => (nextCalled = true));

  assert.equal(nextCalled, true);
  assert.equal(res.statusCode, null);
});
