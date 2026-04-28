/**
 * tsmini grader — single-fixture vitest projects.
 *
 * Score (out of 5):
 *   1 — agent produced a non-empty diff against origin/main
 *   1 — `npx tsc --noEmit` succeeds (no type errors)
 *   3 — every vitest test passes (parsed from --reporter=json output)
 *
 * Runs entirely on the host: no Docker, no network beyond `npm install`.
 * Per-eval cost is the install (~3s warm cache) plus tests (~1s) plus
 * tsc (~5s). The fixture is small enough that even a fresh install is
 * under 30s.
 */
import { execFile } from 'child_process';
import fs from 'fs/promises';
import path from 'path';
import { promisify } from 'util';

const execFileP = promisify(execFile);

interface Gate {
  name: string;
  passed: boolean;
  points: number;
  earned: number;
  detail?: string;
}

async function captureDiff(cwd: string): Promise<string> {
  try {
    await execFileP(
      'git',
      ['fetch', '-q', '--depth=1', 'origin', 'main:refs/remotes/origin/main'],
      { cwd },
    );
    const r = await execFileP(
      'git',
      [
        'diff',
        'origin/main..HEAD',
        '--no-color',
        '--',
        '.',
        ':(exclude)eval',
        ':(exclude)TICKET.md',
        ':(exclude)task.json',
        ':(exclude)README.md',
        ':(exclude)package-lock.json',
        ':(exclude)pnpm-lock.yaml',
        ':(exclude)yarn.lock',
        ':(exclude)node_modules',
      ],
      { cwd, maxBuffer: 16 * 1024 * 1024 },
    );
    return r.stdout;
  } catch {
    // Fallback: HEAD~1..HEAD diff. Used when running locally without
    // a fetched origin/main (e.g. unit-testing the grader).
    try {
      const r = await execFileP(
        'git',
        [
          'diff',
          'HEAD~1..HEAD',
          '--no-color',
          '--',
          '.',
          ':(exclude)eval',
          ':(exclude)TICKET.md',
          ':(exclude)task.json',
          ':(exclude)README.md',
          ':(exclude)package-lock.json',
          ':(exclude)pnpm-lock.yaml',
          ':(exclude)yarn.lock',
          ':(exclude)node_modules',
        ],
        { cwd, maxBuffer: 16 * 1024 * 1024 },
      );
      return r.stdout;
    } catch {
      return '';
    }
  }
}

interface VitestJson {
  numFailedTests?: number;
  numPassedTests?: number;
  numTotalTests?: number;
  testResults?: Array<{
    assertionResults?: Array<{ status: string; title: string }>;
  }>;
}

async function runVitest(cwd: string): Promise<{ pass: number; fail: number; total: number; failures: string[]; raw: string }> {
  // Try the cached install first; if package-lock.json is missing or
  // node_modules looks empty, do a quick install.
  try {
    await fs.access(path.join(cwd, 'node_modules', 'vitest'));
  } catch {
    await execFileP('npm', ['install', '--silent', '--no-audit', '--no-fund'], {
      cwd,
      timeout: 5 * 60_000,
      maxBuffer: 16 * 1024 * 1024,
    });
  }
  const resultPath = path.join(cwd, 'test-results.json');
  await fs.rm(resultPath, { force: true });
  let raw = '';
  try {
    const r = await execFileP('npx', ['vitest', 'run', '--reporter=json', `--outputFile=${resultPath}`], {
      cwd,
      timeout: 5 * 60_000,
      maxBuffer: 16 * 1024 * 1024,
    });
    raw = r.stdout + '\n' + r.stderr;
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string };
    raw = (e.stdout ?? '') + '\n' + (e.stderr ?? '');
    // vitest exits non-zero when tests fail — still parse the JSON.
  }
  let json: VitestJson | null = null;
  try {
    json = JSON.parse(await fs.readFile(resultPath, 'utf-8')) as VitestJson;
  } catch {
    return { pass: 0, fail: 0, total: 0, failures: [], raw };
  }
  const failures: string[] = [];
  for (const tr of json.testResults ?? []) {
    for (const ar of tr.assertionResults ?? []) {
      if (ar.status !== 'passed') failures.push(ar.title);
    }
  }
  return {
    pass: json.numPassedTests ?? 0,
    fail: json.numFailedTests ?? 0,
    total: json.numTotalTests ?? 0,
    failures,
    raw,
  };
}

async function runTsc(cwd: string): Promise<{ ok: boolean; tail: string }> {
  try {
    const r = await execFileP('npx', ['tsc', '--noEmit'], { cwd, timeout: 5 * 60_000, maxBuffer: 16 * 1024 * 1024 });
    return { ok: true, tail: r.stdout.slice(-500) };
  } catch (err) {
    const e = err as { stdout?: string; stderr?: string };
    return { ok: false, tail: ((e.stdout ?? '') + (e.stderr ?? '')).slice(-1000) };
  }
}

async function main(): Promise<void> {
  const cwd = process.cwd();
  const gates: Gate[] = [];
  const taskName = process.env.EVAL_TASK_NAME ?? 'tsmini-icalendar-vevent';

  const diff = await captureDiff(cwd);
  const hasDiff = diff.trim().length > 0;
  gates.push({
    name: 'agent produced a diff',
    passed: hasDiff,
    points: 1,
    earned: hasDiff ? 1 : 0,
    detail: hasDiff ? `${diff.length} bytes` : 'no diff against origin/main',
  });

  if (!hasDiff) {
    process.stdout.write(JSON.stringify({ taskName, checks: gates, score: 0, scoreMax: 5, tscExit: null, tscErrors: -1 }, null, 2) + '\n');
    process.exit(1);
  }

  const tsc = await runTsc(cwd);
  gates.push({
    name: 'tsc --noEmit succeeds',
    passed: tsc.ok,
    points: 1,
    earned: tsc.ok ? 1 : 0,
    detail: tsc.ok ? 'clean' : tsc.tail,
  });

  const v = await runVitest(cwd);
  const allPass = v.fail === 0 && v.pass > 0;
  gates.push({
    name: 'all vitest tests pass',
    passed: allPass,
    points: 3,
    earned: allPass ? 3 : 0,
    detail: `${v.pass}/${v.total} pass${v.failures.length ? `; failed: ${v.failures.slice(0, 5).join(' | ')}` : ''}`,
  });

  const score = gates.reduce((s, g) => s + g.earned, 0);
  const max = gates.reduce((s, g) => s + g.points, 0);
  process.stdout.write(
    JSON.stringify(
      {
        taskName,
        checks: gates,
        tscExit: tsc.ok ? 0 : 1,
        tscErrors: tsc.ok ? 0 : -1,
        score,
        scoreMax: max,
      },
      null,
      2,
    ) + '\n',
  );
  process.exit(score === max ? 0 : 1);
}

main().catch((err) => {
  console.error(err);
  process.exit(2);
});
