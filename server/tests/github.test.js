const test = require('node:test');
const assert = require('node:assert/strict');
const { parseGitHubUrl } = require('../services/githubService');

test('parses normal GitHub repo links', () => {
  assert.deepEqual(parseGitHubUrl('https://github.com/user/my-app'), { owner: 'user', repo: 'my-app' });
  assert.deepEqual(parseGitHubUrl('https://github.com/user/my-app.git'), { owner: 'user', repo: 'my-app' });
  assert.deepEqual(parseGitHubUrl('https://github.com/user/my-app/tree/main/src'), {
    owner: 'user',
    repo: 'my-app',
  });
});

test('rejects links that are not github.com repos', () => {
  assert.equal(parseGitHubUrl('https://gitlab.com/user/app'), null);
  assert.equal(parseGitHubUrl('http://github.com/user/app'), null);
  assert.equal(parseGitHubUrl('https://github.com/user'), null);
  assert.equal(parseGitHubUrl('https://github.com.evil.com/user/app'), null);
  assert.equal(parseGitHubUrl('not a url'), null);
});
