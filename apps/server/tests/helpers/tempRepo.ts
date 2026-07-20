import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import os from 'node:os';
import path from 'node:path';

/**
 * Creates a throwaway local bare git repo (acting as "the remote") seeded with a small wiki, so
 * tests can exercise the real clone/pull/commit/push path without touching a real remote.
 */
export function createRemoteFixture(): { remotePath: string; cleanup: () => void } {
  const tmp = fs.mkdtempSync(path.join(os.tmpdir(), 'eng-portal-test-'));
  const remotePath = path.join(tmp, 'remote.git');
  const seedPath = path.join(tmp, 'seed');

  execFileSync('git', ['init', '--bare', '-b', 'main', remotePath]);
  execFileSync('git', ['clone', remotePath, seedPath]);
  execFileSync('git', ['-C', seedPath, 'config', 'user.email', 'seed@example.com']);
  execFileSync('git', ['-C', seedPath, 'config', 'user.name', 'Seed']);

  fs.mkdirSync(path.join(seedPath, 'platform', 'onboarding'), { recursive: true });
  fs.writeFileSync(
    path.join(seedPath, 'platform', 'index.md'),
    '---\ntitle: Platform Engineering\ndescription: Platform team docs\n---\n\nWelcome.\n',
  );
  fs.writeFileSync(
    path.join(seedPath, 'platform', 'onboarding', '_category.json'),
    `${JSON.stringify({ title: 'Onboarding', order: 1 }, null, 2)}\n`,
  );
  fs.writeFileSync(
    path.join(seedPath, 'platform', 'onboarding', 'setup.md'),
    '---\ntitle: Local Setup\n---\n\nRun `npm install` to get started.\n',
  );

  execFileSync('git', ['-C', seedPath, 'add', '.']);
  execFileSync('git', ['-C', seedPath, 'commit', '-m', 'seed content']);
  execFileSync('git', ['-C', seedPath, 'push', 'origin', 'main']);

  return {
    remotePath,
    cleanup: () => fs.rmSync(tmp, { recursive: true, force: true }),
  };
}
