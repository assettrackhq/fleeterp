// Every file the written instructions name has to exist. The checked documents
// are AGENTS.md, CONTRIBUTING.md, README.md and the markdown under docs/ and
// stack/. They point at files two ways: by a path from the document's own
// directory, and by a tail — `metadata/objectTable.ts`, `lib/crypto.ts` —
// because the root is obvious from the paragraph around it. Both are resolved
// against the tracked files, so a file that moved or was split into a folder
// fails the build instead of sending an agent to where it used to be.
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';
import { dirname, normalize } from 'node:path';

const ROOT_DOCS = ['AGENTS.md', 'CONTRIBUTING.md', 'README.md'];
const DOC_FOLDERS = ['docs/', 'stack/'];

/// Only what reads as a path: a file extension, a known extensionless file, or
/// a folder reference.
const PATH_EXTENSIONS =
  /\.(ts|tsx|mts|cts|mjs|cjs|js|jsx|json|jsonc|md|sh|yml|yaml|sql|css|html|txt|svg|png|ico|webmanifest|gif|mp4|toml|conf|example|lock)$/;
const EXTENSIONLESS_FILES = new Set([
  'Dockerfile',
  'LICENSE',
  '.npmrc',
  '.gitignore',
  '.dockerignore',
]);
/// A package name, a URL, an absolute path, a shell variable, a glob and a
/// placeholder are not files on disk.
const NOT_A_PATH = /^(https?:|mailto:|#|@|\/|~|\$)|\$|[ *?<>{}|]/;
/// An e-mail address is not a file, even when its domain ends in `.example`.
const EMAIL = /^[^@\s]+@[^@\s]+\.[^@\s]+$/;
/// Local files a contributor creates and git ignores, so they cannot be
/// expected in the tracked file list.
const LOCAL_FILES = new Set(['.env']);
/// Build output and generated files are never committed, so they cannot be
/// expected in the tracked file list.
const GENERATED_OUTPUT = /(^|\/)dist\/|\.gen\.[^/]+$/;

const tracked = execFileSync('git', ['ls-files'], { encoding: 'utf8' })
  .split('\n')
  .filter(Boolean);
/// Folder names this repository holds. A slash token that starts with one is
/// a folder reference; other slash tokens are git refs, package names or
/// references to other projects.
const folderNames = new Set();
for (const path of tracked) {
  for (const part of path.split('/').slice(0, -1)) folderNames.add(part);
}
const docs = tracked.filter(
  (path) =>
    ROOT_DOCS.includes(path) ||
    (path.endsWith('.md') &&
      DOC_FOLDERS.some((folder) => path.startsWith(folder))),
);
const missing = [];

const isPathLike = (name) => {
  if (NOT_A_PATH.test(name) || EMAIL.test(name) || LOCAL_FILES.has(name)) {
    return false;
  }
  if (EXTENSIONLESS_FILES.has(name) || PATH_EXTENSIONS.test(name)) return true;
  if (!name.includes('/')) return false;
  const [first] = name.split('/');
  return folderNames.has(first);
};

const exists = (doc, name, allowTail = true) => {
  if (GENERATED_OUTPUT.test(name)) return true;

  const from = dirname(doc) === '.' ? '' : `${dirname(doc)}/`;
  const roots = [
    normalize(`${from}${name}`).replace(/^\.\//, ''),
    normalize(name).replace(/^\.\//, ''),
  ];

  return tracked.some((path) => {
    if (name.endsWith('/')) {
      return (
        roots.some((root) => path.startsWith(root)) ||
        (allowTail && path.includes(`/${name}`))
      );
    }
    if (roots.includes(path) || (allowTail && path.endsWith(`/${name}`))) {
      return true;
    }
    // A folder named without a trailing slash: the document names a folder
    // whose tracked files live under it.
    return (
      name.includes('/') &&
      (roots.some((root) => path.startsWith(`${root}/`)) ||
        (allowTail && path.includes(`/${name}/`)))
    );
  });
};

const notInAUrlOrFragment = (target) =>
  !/^(https?:|mailto:|#|\/)/.test(target) && target.trim() !== '';

for (const doc of docs) {
  const text = readFileSync(doc, 'utf8');
  const names = new Set();
  const linkNames = new Set();

  for (const match of text.matchAll(/`([^`\n]+)`/g)) {
    const name = match[1];
    if (isPathLike(name)) names.add(name);
  }

  // Markdown links and HTML attributes name files too. Fenced code is not a
  // link, so its example links are not checked as references.
  const prose = text.replace(/```[\s\S]*?```/g, '');
  for (const match of prose.matchAll(/\[[^\]]*\]\(([^)\s]+)[^)]*\)/g)) {
    const target = match[1].split('#')[0];
    if (notInAUrlOrFragment(target)) {
      names.add(target);
      linkNames.add(target);
    }
  }
  for (const match of prose.matchAll(/\b(?:href|src)=["']([^"']+)["']/g)) {
    const target = match[1].split('#')[0];
    if (notInAUrlOrFragment(target)) {
      names.add(target);
      linkNames.add(target);
    }
  }

  for (const name of [...names].sort()) {
    if (!exists(doc, name, !linkNames.has(name))) {
      missing.push(`${doc}: ${name}`);
    }
  }
}

if (missing.length) {
  console.error(
    `Named in the docs, not in the repository:\n${missing.join('\n')}`,
  );
  console.error(
    '\nThe file moved or was renamed: point the paragraph at where it is now, or drop it.',
  );
  process.exit(1);
}
