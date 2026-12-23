import assert from 'node:assert/strict';
import { execFileSync, spawnSync } from 'node:child_process';
import { mkdirSync, mkdtempSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { dirname, join } from 'node:path';
import { after, test } from 'node:test';
import { fileURLToPath } from 'node:url';

const script = join(dirname(fileURLToPath(import.meta.url)), 'commit-msg.mjs');
const example = `Improve invoice search

Explain why customers need faster lookup and anything the diff does not show.

Checked: pnpm test (all tests passed)`;
const repositories = [];

const git = (repository, ...args) =>
  execFileSync('git', args, { cwd: repository, encoding: 'utf8' });

const validate = (message) => {
  const repository = mkdtempSync(join(tmpdir(), 'fleeterp-commit-msg-'));
  repositories.push(repository);
  git(repository, 'init', '--quiet');
  writeFileSync(join(repository, 'example.mjs'), 'export {};\n');
  git(repository, 'add', 'example.mjs');
  const messageFile = join(repository, 'message.txt');
  writeFileSync(messageFile, message);
  return spawnSync(process.execPath, [script, messageFile], {
    cwd: repository,
    encoding: 'utf8',
  });
};

const validatePr = (title, body, files = { 'example.mjs': 'export {};\n' }) => {
  const repository = mkdtempSync(join(tmpdir(), 'fleeterp-pull-request-'));
  repositories.push(repository);
  git(repository, 'init', '--quiet');
  git(repository, 'config', 'user.name', 'Test User');
  git(repository, 'config', 'user.email', 'test@example.com');
  writeFileSync(join(repository, 'base.txt'), 'base\n');
  git(repository, 'add', 'base.txt');
  git(repository, 'commit', '--quiet', '--message', 'Create fixture base');
  const base = git(repository, 'rev-parse', 'HEAD').trim();
  for (const [name, contents] of Object.entries(files)) {
    const path = join(repository, name);
    mkdirSync(dirname(path), { recursive: true });
    writeFileSync(path, contents);
  }
  git(repository, 'add', '.');
  git(repository, 'commit', '--quiet', '--message', 'Create fixture head');
  return spawnSync(process.execPath, [script, '--pr', `${base}...HEAD`], {
    cwd: repository,
    encoding: 'utf8',
    env: { ...process.env, PR_TITLE: title, PR_BODY: body },
  });
};

const accepts = (name, message) => {
  test(name, () => {
    const result = validate(message);
    assert.equal(result.status, 0, result.stderr);
  });
};

const refuses = (name, message, rule) => {
  test(name, () => {
    const result = validate(message);
    assert.equal(result.status, 1);
    assert.match(result.stderr, rule);
    assert.match(
      result.stderr,
      /Correct example:[\s\S]*Checked: pnpm test \(all tests passed\)/,
    );
  });
};

after(() => {
  for (const repository of repositories) {
    rmSync(repository, { recursive: true, force: true });
  }
});

accepts(
  'accepts a present-tense commit with a body and check results',
  example,
);
accepts(
  'accepts a subject of exactly 72 characters',
  `Add ${'a'.repeat(68)}

Explain why the change is needed.

Checked: node --test (pass)`,
);
accepts(
  'accepts a merge commit without a body or check trailer',
  'Merge branch issue-10-commit-messages into main',
);
accepts('accepts a revert commit', 'Revert "Improve invoice search"');
accepts('allows a local fixup commit', 'fixup! Improve invoice search');
accepts(
  'accepts Checked none with a reason',
  'Add commit checks\n\nExplain why.\n\nChecked: none — message fixtures need no application commands',
);
accepts(
  'ignores git advisory comments',
  `${example}

# Write the message above this comment.`,
);

refuses('refuses an empty subject', '', /the subject is empty/);
refuses(
  'refuses a subject over 72 characters',
  `Add ${'a'.repeat(69)}\n\nExplain why.\n\nChecked: pnpm test (pass)`,
  /at most 72/,
);
refuses(
  'refuses a conventional-commit prefix',
  'feat(api): add commit checks\n\nExplain why.\n\nChecked: pnpm test (pass)',
  /no prefix/,
);
refuses(
  'refuses a ticket number in the subject',
  'Add commit checks (#10)\n\nExplain why.\n\nChecked: pnpm test (pass)',
  /no ticket number/,
);
refuses(
  'refuses a final period',
  'Add commit checks.\n\nExplain why.\n\nChecked: pnpm test (pass)',
  /final period/,
);
refuses('refuses a missing body', 'Add commit checks', /the body explains why/);
refuses(
  'refuses a past-tense subject',
  'Added commit checks\n\nExplain why.\n\nChecked: pnpm test (pass)',
  /uses present tense/,
);
refuses(
  'refuses a trailer without an explanatory body',
  'Add commit checks\n\nChecked: pnpm test (pass)',
  /the body explains why/,
);
refuses(
  'refuses Checked none without a reason',
  'Add commit checks\n\nExplain why.\n\nChecked: none',
  /Checked: none explains why/,
);
refuses(
  'refuses a body without a separating blank line',
  'Add commit checks\nExplain why.\n\nChecked: pnpm test (pass)',
  /a blank line follows the subject/,
);
refuses(
  'refuses code changes without check results',
  'Add commit checks\n\nExplain why the repository needs them.',
  /Checked: trailer/,
);
for (const [name, marker] of [
  ['an agent co-author', 'Co-authored-by: Codex <codex@example.com>'],
  ['a model co-author', 'Co-authored-by: GPT-5 <gpt@example.com>'],
  ['an assisted-by trailer', 'Assisted-by: ChatGPT'],
  ['a generated-with footer', 'Generated with Claude'],
  ['a generated-with model footer', 'Generated with GPT-5'],
  ['a generated-with alternate model footer', 'Generated with Kimi'],
]) {
  refuses(
    `refuses ${name}`,
    `Add commit checks\n\nExplain why.\n\nChecked: pnpm test (pass)\n\n${marker}`,
    /no tool or model markers/,
  );
}

test('checks the commits in a range', () => {
  const repository = mkdtempSync(join(tmpdir(), 'fleeterp-commit-range-'));
  repositories.push(repository);
  git(repository, 'init', '--quiet');
  git(repository, 'config', 'user.name', 'Test User');
  git(repository, 'config', 'user.email', 'test@example.com');
  writeFileSync(join(repository, 'example.mjs'), 'export {};\n');
  git(repository, 'add', 'example.mjs');
  git(
    repository,
    'commit',
    '--quiet',
    '--message',
    'Add commit checks',
    '--message',
    'Explain why.\n\nChecked: node --test (pass)',
  );
  const base = git(repository, 'rev-parse', 'HEAD').trim();
  writeFileSync(join(repository, 'example.mjs'), 'export const bad = true;\n');
  git(repository, 'add', 'example.mjs');
  git(repository, 'commit', '--quiet', '--message', 'Added commit checks');

  const result = spawnSync(
    process.execPath,
    [script, '--range', `${base}..HEAD`],
    { cwd: repository, encoding: 'utf8' },
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /the body explains why/);
});

const prBody =
  'Explain why the squash commit needs the same rules.\n\nChecked: node --test (pass)';

test('accepts a pull request that follows the commit rules', () => {
  const result = validatePr('Check pull request metadata', prBody);
  assert.equal(result.status, 0, result.stderr);
});

test('accepts a pull request title that starts with a hash', () => {
  const result = validatePr('#Check pull request metadata', prBody);
  assert.equal(result.status, 0, result.stderr);
});

test('refuses an invalid pull request title', () => {
  const result = validatePr(`Add ${'a'.repeat(69)}`, prBody, {
    'README.md': 'Documentation.\n',
  });
  assert.equal(result.status, 1);
  assert.match(result.stderr, /pull request:[\s\S]*at most 72/);
});

test('checks ticket rules for a title that starts with a hash', () => {
  const result = validatePr('#42 Check pull request metadata', prBody);
  assert.equal(result.status, 1);
  assert.match(result.stderr, /pull request:[\s\S]*no ticket number/);
});

test('refuses a code pull request without check results', () => {
  const result = validatePr(
    'Check pull request metadata',
    'Explain why the squash commit needs the same rules.',
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Checked: trailer/);
});

test('checks pull requests with non-ASCII code paths for check results', () => {
  const result = validatePr(
    'Check pull request metadata',
    'Explain why the squash commit needs the same rules.',
    { 'apps/web/src/café.mjs': 'export {};\n' },
  );
  assert.equal(result.status, 1);
  assert.match(result.stderr, /Checked: trailer/);
});

test('warns without failing above 1500 changed lines', () => {
  const result = validatePr('Check pull request metadata', prBody, {
    'large.txt': `${'line\n'.repeat(1500)}last\n`,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.match(
    result.stderr,
    /::warning title=Large pull request::1501 changed lines exceed 1500/,
  );
});

test('does not warn at the size threshold', () => {
  const result = validatePr('Check pull request metadata', prBody, {
    'large.txt': 'line\n'.repeat(1500),
  });
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stderr, /Large pull request/);
});

test('excludes generated files and the lockfile from the size', () => {
  const contents = 'line\n'.repeat(1501);
  const result = validatePr('Check pull request metadata', prBody, {
    'apps/web/src/routeTree.gen.ts': contents,
    'apps/api/src/db/migrations/0036_generated.sql': contents,
    'pnpm-lock.yaml': contents,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stderr, /Large pull request/);
});

test('excludes non-ASCII generated and migration paths from the size', () => {
  const contents = 'line\n'.repeat(1501);
  const result = validatePr('Check pull request metadata', prBody, {
    'apps/web/src/café.gen.ts': contents,
    'apps/api/src/db/migrations/0036_café.sql': contents,
  });
  assert.equal(result.status, 0, result.stderr);
  assert.doesNotMatch(result.stderr, /Large pull request/);
});
