import fs from 'node:fs';
import fsp from 'node:fs/promises';
import path from 'node:path';
import { simpleGit, type SimpleGit } from 'simple-git';
import type { PageRevisionInfo } from '@engineering-portal/shared';
import { env } from '../config/env.js';
import { Mutex } from '../utils/mutex.js';

function buildAuthenticatedRemoteUrl(remoteUrl: string, username: string, token: string): string {
  if (!token) return remoteUrl;
  const url = new URL(remoteUrl);
  url.username = encodeURIComponent(username);
  url.password = encodeURIComponent(token);
  return url.toString();
}

function toGitPath(relPath: string): string {
  return relPath.split(path.sep).join('/');
}

/**
 * Owns the single local working clone of the content repo. All git commands that mutate
 * repo state (pull/commit/push) must run inside `writeLock.run(...)`, since a git working
 * directory isn't safe under concurrent `git` invocations, and wrapping whole
 * pull-check-write-commit-push transactions in one lock acquisition is also what makes the
 * optimistic-concurrency SHA check in wikiService race-free.
 */
export class GitRepository {
  readonly localPath = env.GIT_LOCAL_PATH;
  readonly writeLock = new Mutex();

  private readonly remoteUrl = buildAuthenticatedRemoteUrl(
    env.GIT_REMOTE_URL,
    env.GIT_USERNAME,
    env.GIT_TOKEN,
  );
  private readonly branch = env.GIT_BRANCH;
  private gitHandle: SimpleGit | null = null;

  private git(): SimpleGit {
    if (!this.gitHandle) {
      this.gitHandle = simpleGit(this.localPath);
    }
    return this.gitHandle;
  }

  /** Clones the repo if it isn't present locally yet, otherwise pulls it up to date. Call once at startup. */
  async ensureReady(): Promise<void> {
    await this.writeLock.run(async () => {
      const gitDir = path.join(this.localPath, '.git');
      if (fs.existsSync(gitDir)) {
        await this.git().checkout(this.branch);
        await this.git().pull('origin', this.branch);
        return;
      }

      await fsp.mkdir(path.dirname(this.localPath), { recursive: true });
      await simpleGit().clone(this.remoteUrl, this.localPath, [
        '--branch',
        this.branch,
        '--single-branch',
      ]);
      await this.git().addConfig('user.name', env.GIT_AUTHOR_NAME);
      await this.git().addConfig('user.email', env.GIT_AUTHOR_EMAIL);
    });
  }

  /** Unlocked primitive, callers performing a multi-step transaction should wrap it in `writeLock.run`. */
  async pull(): Promise<void> {
    await this.git().pull('origin', this.branch);
  }

  async getFileSha(relPath: string): Promise<string | null> {
    try {
      const sha = await this.git().raw(['rev-parse', `HEAD:${toGitPath(relPath)}`]);
      return sha.trim();
    } catch {
      return null;
    }
  }

  async getLastRevision(relPath: string): Promise<PageRevisionInfo | undefined> {
    const log = await this.git().log({ file: toGitPath(relPath), maxCount: 1 });
    const entry = log.latest;
    if (!entry) return undefined;
    return {
      commitSha: entry.hash,
      author: entry.author_name,
      date: entry.date,
      message: entry.message,
    };
  }

  exists(relPath: string): boolean {
    return fs.existsSync(path.join(this.localPath, relPath));
  }

  async readFile(relPath: string): Promise<string> {
    return fsp.readFile(path.join(this.localPath, relPath), 'utf-8');
  }

  async readFileBuffer(relPath: string): Promise<Buffer> {
    return fsp.readFile(path.join(this.localPath, relPath));
  }

  async writeFile(relPath: string, content: string): Promise<void> {
    const absPath = path.join(this.localPath, relPath);
    await fsp.mkdir(path.dirname(absPath), { recursive: true });
    await fsp.writeFile(absPath, content, 'utf-8');
  }

  async deleteFile(relPath: string): Promise<void> {
    await fsp.unlink(path.join(this.localPath, relPath));
  }

  async deleteDir(relPath: string): Promise<void> {
    await fsp.rm(path.join(this.localPath, relPath), { recursive: true, force: true });
  }

  /** Runs `git mv`, renames/moves a tracked file or directory, staging the change directly. */
  async movePath(fromRelPath: string, toRelPath: string): Promise<void> {
    const absTo = path.join(this.localPath, toRelPath);
    await fsp.mkdir(path.dirname(absTo), { recursive: true });
    await this.git().mv(toGitPath(fromRelPath), toGitPath(toRelPath));
  }

  async listDir(relPath: string): Promise<fs.Dirent[]> {
    const absPath = path.join(this.localPath, relPath);
    if (!fs.existsSync(absPath)) return [];
    return fsp.readdir(absPath, { withFileTypes: true });
  }

  /** Stages the given repo-relative paths (including deletions of paths that no longer exist on disk). */
  async stageAdd(relPaths: string[]): Promise<void> {
    await this.git().add(relPaths.map(toGitPath));
  }

  /** Commits whatever is currently staged and pushes. Retries once via rebase on a rejected push. */
  async commitStagedAndPush(message: string): Promise<void> {
    const git = this.git();
    await git.commit(message, {
      '--author': `${env.GIT_AUTHOR_NAME} <${env.GIT_AUTHOR_EMAIL}>`,
    });

    try {
      await git.push('origin', this.branch);
    } catch {
      await git.pull('origin', this.branch, ['--rebase']);
      await git.push('origin', this.branch);
    }
  }

  /** Stages the given repo-relative paths, then commits and pushes. Retries once via rebase on a rejected push. */
  async commitAndPush(relPaths: string[], message: string): Promise<void> {
    await this.stageAdd(relPaths);
    await this.commitStagedAndPush(message);
  }
}

export const gitRepository = new GitRepository();
