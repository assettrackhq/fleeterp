// One validator for the local commit-msg hook and CI, where commits made with
// --no-verify or on GitHub still follow AGENTS.md ("Commits and pull requests").
import { execFileSync } from 'node:child_process';
import { readFileSync } from 'node:fs';

const SUBJECT_MAX = 72;
const SIZE_WARNING = 1500;
const PREFIX = /^[\w-]+(\([^)]*\))?!?:\s/;
const TICKET = /#\d+\b|\b[A-Z][A-Z0-9]+-\d+\b/;
const DRAFT = /^(fixup!|squash!|amend!|WIP\b)/i;
// Commit subjects start with a verb. Catch regular past tense and common
// irregular verbs without rejecting imperatives such as Embed or Speed.
const PAST_TENSE =
  /^(?!(?:embed|feed|seed|speed)\b)(?:[a-z]+ed|became|began|built|did|gave|had|held|made|ran|taught|thought|took|was|were|wrote)\b/i;
const AUTOMATED_COMMIT = /^(Merge|Revert)\b/;
const CODE = /\.(cjs|css|js|json|jsonc|jsx|mjs|sh|sql|ts|tsx|yaml|yml)$/;
const TOOL_TRAILER =
  /^(Assisted-by|Generated-by|Made-with|AI-used-for|Claude-Session|Amp-Thread-ID|Agent-Logs-Url):/im;
const TOOL_AUTHOR =
  /^Co-authored-by:.*\b(aider|amp|anthropic|chatgpt|claude|codex|copilot|cursor|devin|gemini|gpt|kimi|opencode|openai|sonnet)\b/im;
const TOOL_FOOTER = /^(Generated|Made) with\b/im;
const EXAMPLE = `Improve invoice search

Explain why customers need faster lookup and anything the diff does not show.

Checked: pnpm test (all tests passed)`;

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });

// GitHub can wrap squash trailers without indentation and append its own
// co-author paragraph, so git interpret-trailers does not see the whole ending.
function readEnding(message) {
  const paragraphs = message.split(/\n\s*\n/);
  let bodyEnd = paragraphs.length;
  const found = [];
  for (let index = paragraphs.length - 1; index >= 0; index -= 1) {
    const lines = (paragraphs[index] ?? '').split('\n');
    const trimmed = lines.map((line) => line.trim());
    if (trimmed.every((line) => /^-+$/.test(line))) continue;
    if (!/^[A-Za-z][\w-]*:\s/.test(trimmed[0] ?? '')) break;
    bodyEnd = index;
    const own = [];
    for (const line of trimmed) {
      if (/^[A-Za-z][\w-]*:\s/.test(line)) own.push(line);
      else own[own.length - 1] += ` ${line}`;
    }
    found.push(...own);
  }
  return {
    body: paragraphs.slice(0, bodyEnd).join('\n\n'),
    trailers: found,
  };
}

function checkSubject(subject, { draftsAllowed }) {
  const problems = [];
  if (!subject.trim()) return ['the subject is empty'];
  if (DRAFT.test(subject)) {
    if (!draftsAllowed) {
      problems.push(
        'a WIP, fixup! or squash! commit is reworded or squashed before it reaches main',
      );
    }
    return problems;
  }
  if (subject.length > SUBJECT_MAX) {
    problems.push(
      `the subject is ${subject.length} characters, at most ${SUBJECT_MAX}: use one present-tense sentence and move detail to the body`,
    );
  }
  if (subject.endsWith('.')) {
    problems.push('the subject ends without a final period');
  }
  if (PAST_TENSE.test(subject)) {
    problems.push(
      'the subject uses present tense: start with a verb such as Add, Fix, or Improve',
    );
  }
  if (PREFIX.test(subject)) {
    problems.push(
      'the subject has no prefix such as feat(api): say what the change does in a present-tense sentence',
    );
  }
  if (TICKET.test(subject)) {
    problems.push(
      'the subject has no ticket number: put the issue link in the body instead',
    );
  }
  return problems;
}

function check(
  raw,
  { files, draftsAllowed, automatedAllowed = true, stripComments = true },
) {
  let message = raw.replace(/\r\n/g, '\n');
  if (stripComments) {
    message = message
      .split(/^# -+ >8 -+$/m)[0]
      .split('\n')
      .filter((line) => !line.startsWith('#'))
      .join('\n');
  }
  message = message.trim();
  const lines = message.split('\n');
  const subject = lines[0] ?? '';
  if (automatedAllowed && AUTOMATED_COMMIT.test(subject)) return [];

  const problems = checkSubject(subject, { draftsAllowed });
  if (DRAFT.test(subject)) return problems;
  if (lines.length > 1 && lines[1].trim() !== '') {
    problems.push(
      'a blank line follows the subject; without it git reads the paragraph as the subject',
    );
  }
  const ending = readEnding(message);
  if (ending.body.split('\n').slice(1).join('\n').trim() === '') {
    problems.push(
      'the body explains why the change is needed and what the diff does not show',
    );
  }
  if (
    TOOL_TRAILER.test(message) ||
    TOOL_AUTHOR.test(message) ||
    TOOL_FOOTER.test(message)
  ) {
    problems.push(
      'no tool or model markers (Assisted-by, an agent Co-authored-by, or Generated with): the committer answers for the change',
    );
  }
  const checked = ending.trailers.find((trailer) =>
    /^Checked:\s*\S/i.test(trailer),
  );
  if (files.some((file) => CODE.test(file)) && checked === undefined) {
    problems.push(
      'code changed, so the final paragraph has a Checked: trailer listing commands and results, or Checked: none and why',
    );
  }
  if (checked !== undefined && /^Checked:\s*none\s*$/i.test(checked)) {
    problems.push('Checked: none explains why no commands ran');
  }
  return problems;
}

function isSizeExempt(file) {
  return (
    file === 'pnpm-lock.yaml' ||
    /(^|\/)[^/]+\.gen\.[^/]+$/.test(file) ||
    file.startsWith('apps/api/src/db/migrations/')
  );
}

function countChangedLines(range) {
  return git('diff', '--numstat', '--no-renames', '-z', range)
    .split('\0')
    .reduce((total, line) => {
      const columns = /^(\d+|-)\t(\d+|-)\t([\s\S]+)$/.exec(line);
      if (!columns) return total;
      const [, added, deleted, file] = columns;
      if (isSizeExempt(file)) return total;
      // Binary files have dashes instead of line counts.
      return total + (Number(added) || 0) + (Number(deleted) || 0);
    }, 0);
}

function report(label, problems) {
  if (problems.length === 0) return false;
  console.error(`${label}:`);
  for (const problem of problems) console.error(`  - ${problem}`);
  return true;
}

const [mode, arg] = process.argv.slice(2);
let failed = false;

if (mode === '--range') {
  const shas = git('rev-list', '--reverse', arg).split('\n').filter(Boolean);
  for (const sha of shas) {
    const subject = git('show', '-s', '--format=%s', sha).trim();
    const files = AUTOMATED_COMMIT.test(subject)
      ? []
      : git('diff-tree', '--no-commit-id', '--name-only', '-r', '-z', sha)
          .split('\0')
          .filter(Boolean);
    const problems = check(git('show', '-s', '--format=%B', sha), {
      files,
      draftsAllowed: false,
    });
    failed =
      report(`${sha.slice(0, 7)} ${subject.slice(0, 60)}`, problems) || failed;
  }
} else if (mode === '--pr') {
  // Environment variables keep PR text inert in the workflow shell. This CLI
  // runs directly in CI, not as a cached Turbo task.
  // biome-ignore lint/suspicious/noUndeclaredEnvVars: direct CI input
  const title = process.env.PR_TITLE ?? '';
  // biome-ignore lint/suspicious/noUndeclaredEnvVars: direct CI input
  const body = process.env.PR_BODY ?? '';
  const files = git('diff', '--name-only', '--no-renames', '-z', arg)
    .split('\0')
    .filter(Boolean);
  failed = report(
    'pull request',
    check(`${title}\n\n${body}`, {
      files,
      draftsAllowed: false,
      automatedAllowed: false,
      stripComments: false,
    }),
  );
  const changedLines = countChangedLines(arg);
  if (changedLines > SIZE_WARNING) {
    console.warn(
      `::warning title=Large pull request::${changedLines} changed lines exceed ${SIZE_WARNING}. Split independent outcomes into linked issues. Generated files and pnpm-lock.yaml are excluded.`,
    );
  }
} else if (mode) {
  const files = git('diff', '--cached', '--name-only', '-z')
    .split('\0')
    .filter(Boolean);
  failed = report(
    'commit message',
    check(readFileSync(mode, 'utf8'), { files, draftsAllowed: true }),
  );
} else {
  console.error(
    'usage: commit-msg.mjs FILE | --range A..B | --pr BASE...HEAD (PR_TITLE and PR_BODY from env)',
  );
  process.exit(2);
}

if (failed) {
  if (mode === '--pr') {
    console.error(
      '\nEdit the pull request title and description to follow AGENTS.md, "Commits and pull requests".',
    );
  } else {
    console.error(
      '\nThe rules are in AGENTS.md, "Commits and pull requests". Reword with `git commit --amend` or `git rebase -i`.',
    );
  }
  console.error(`\nCorrect example:\n\n${EXAMPLE}`);
  process.exit(1);
}
