const AppError = require('../utils/AppError');

// Reads a PUBLIC GitHub repository through the official GitHub REST API.
// Only api.github.com is ever contacted (the URL the user gives is parsed, never
// fetched directly), so this cannot be used to make the server call other hosts.

const GITHUB_API = 'https://api.github.com';
const MAX_FILES = 8;
const MAX_FILE_BYTES = 40 * 1024;
const MAX_TREE_LINES = 150;

const SOURCE_EXTENSIONS = [
  '.js',
  '.jsx',
  '.ts',
  '.tsx',
  '.py',
  '.java',
  '.go',
  '.rb',
  '.php',
  '.cs',
  '.cpp',
  '.c',
  '.kt',
  '.swift',
  '.html',
  '.css',
  '.scss',
  '.sql',
  '.vue',
  '.svelte',
  '.rs',
  '.dart',
];
const IGNORED_DIRS = [
  'node_modules/',
  'dist/',
  'build/',
  '.git/',
  'vendor/',
  'coverage/',
  '.next/',
  'out/',
  '__pycache__/',
];
const IMPORTANT_NAMES = [
  'package.json',
  'requirements.txt',
  'pom.xml',
  'build.gradle',
  'go.mod',
  'Cargo.toml',
  'Dockerfile',
];

// Accepts "https://github.com/owner/repo", with or without ".git", a trailing slash, or /tree/branch.
function parseGitHubUrl(url) {
  let parsed;
  try {
    parsed = new URL(String(url).trim());
  } catch {
    return null;
  }
  if (!['github.com', 'www.github.com'].includes(parsed.hostname) || parsed.protocol !== 'https:')
    return null;
  const [owner, repoRaw] = parsed.pathname.split('/').filter(Boolean);
  if (!owner || !repoRaw) return null;
  const repo = repoRaw.replace(/\.git$/, '');
  if (!/^[A-Za-z0-9-_.]+$/.test(owner) || !/^[A-Za-z0-9-_.]+$/.test(repo)) return null;
  return { owner, repo };
}

async function githubGet(path, { raw = false } = {}) {
  const headers = {
    'User-Agent': 'CareerPath-AI',
    Accept: raw ? 'application/vnd.github.raw+json' : 'application/vnd.github+json',
    'X-GitHub-Api-Version': '2022-11-28',
  };
  // Optional: without a token GitHub allows 60 requests/hour per server IP.
  if (process.env.GITHUB_TOKEN) headers.Authorization = `Bearer ${process.env.GITHUB_TOKEN}`;

  const res = await fetch(`${GITHUB_API}${path}`, { headers, signal: AbortSignal.timeout(15000) });
  if (res.status === 404)
    throw new AppError('Repository not found. Make sure it is public and the link is correct.', 400);
  if (res.status === 403 || res.status === 429)
    throw new AppError('GitHub is rate-limiting us right now. Please try again later.', 503);
  if (!res.ok) throw new AppError('Could not read the repository from GitHub. Please try again.', 502);
  return raw ? res.text() : res.json();
}

function scoreFile(path) {
  // Prefer files near the root and typical entry points.
  const depth = path.split('/').length;
  let score = 10 - depth;
  if (/(^|\/)(index|main|app|server|App)\.[a-z]+$/.test(path)) score += 5;
  if (/(^|\/)(routes|controllers|services|components|pages|models|api)\//.test(path)) score += 3;
  if (/test|spec|\.min\./i.test(path)) score -= 5;
  return score;
}

async function fetchRepoSnapshot(repoUrl) {
  const parsed = parseGitHubUrl(repoUrl);
  if (!parsed)
    throw new AppError('Please give a public GitHub repository link like https://github.com/user/repo', 400);
  const { owner, repo } = parsed;
  const base = `/repos/${encodeURIComponent(owner)}/${encodeURIComponent(repo)}`;

  const info = await githubGet(base);
  if (info.private)
    throw new AppError('This repository is private. Please make it public to get a review.', 400);

  const treeData = await githubGet(
    `${base}/git/trees/${encodeURIComponent(info.default_branch)}?recursive=1`
  );
  const blobs = (treeData.tree || []).filter(
    (t) => t.type === 'blob' && !IGNORED_DIRS.some((d) => t.path.includes(d))
  );

  let readme = '';
  try {
    readme = await githubGet(`${base}/readme`, { raw: true });
  } catch {
    readme = '';
  }

  const candidates = blobs
    .filter((b) => (b.size || 0) <= MAX_FILE_BYTES)
    .filter(
      (b) =>
        IMPORTANT_NAMES.includes(b.path.split('/').pop()) ||
        SOURCE_EXTENSIONS.some((ext) => b.path.endsWith(ext))
    )
    .sort((a, b) => scoreFile(b.path) - scoreFile(a.path))
    .slice(0, MAX_FILES);

  const files = [];
  for (const file of candidates) {
    try {
      const content = await githubGet(
        `${base}/contents/${file.path.split('/').map(encodeURIComponent).join('/')}?ref=${encodeURIComponent(info.default_branch)}`,
        { raw: true }
      );
      files.push({ path: file.path, content });
    } catch {
      // skip unreadable files
    }
  }

  return {
    fullName: info.full_name,
    description: info.description || '',
    language: info.language || '',
    readme,
    tree: blobs.slice(0, MAX_TREE_LINES).map((b) => b.path),
    files,
  };
}

module.exports = { parseGitHubUrl, fetchRepoSnapshot };
