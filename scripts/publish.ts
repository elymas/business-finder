import { spawnSync } from 'node:child_process';
import { setTimeout as delay } from 'node:timers/promises';
import { collect, sourceDir, serialize, preventLoss } from './collect.ts';
import { parseDataset, type Dataset } from '../src/lib/schema.ts';

export const repo = 'elymas/business-finder';
export const target = 'data/public.json';
const author = { name: 'elymas', email: '30959437+elymas@users.noreply.github.com' };
const branch = 'main';

// Never copy the source folder, push a working tree or run code from the remote.
// The endpoint, branch and only writable path do not come from the Markdown.
export type Request = (path: string, payload?: Record<string, unknown>) => unknown;
export class TransientFailure extends Error {}

export const github: Request = (path, payload) => {
  const argv = ['api', '--hostname', 'github.com', `repos/${repo}/${path}`];
  if (payload) argv.push('--method', 'PUT', '--input', '-');
  const response = spawnSync('gh', argv, {
    input: payload ? JSON.stringify(payload) : undefined,
    encoding: 'utf8',
    timeout: 60000,
    maxBuffer: 64 * 1024 * 1024,
    env: { ...process.env, GH_PROMPT_DISABLED: '1', GH_NO_UPDATE_NOTIFIER: '1' },
  });
  if (response.error || response.status !== 0) {
    const status = response.stderr?.match(/HTTP (\d{3})/)?.[1];
    const transient = status
      ? /^(408|500|502|503|504)$/.test(status)
      : (response.error as NodeJS.ErrnoException | undefined)?.code === 'ETIMEDOUT' ||
        /error connecting to|connection (?:refused|reset)|timed? ?out|no such host|network is unreachable|unexpected EOF/i.test(
          response.stderr ?? '',
        );
    const Failure = transient ? TransientFailure : Error;
    throw new Failure(`GitHub ${payload ? '쓰기' : '읽기'} 실패 (${status ?? '네트워크·인증 확인'})`);
  }
  return JSON.parse(response.stdout);
};
function priorSnapshot(request: Request) {
  const result = request(`git/trees/${branch}?recursive=1`) as {
    truncated: boolean;
    tree: { path: string; mode: string; type: string; sha: string }[];
  };
  if (result.truncated !== false || !Array.isArray(result.tree))
    throw new Error('저장소 목록이 불완전합니다.');
  const entry = result.tree.find((item) => item.path === target);
  if (!entry) return null;
  if (entry.type !== 'blob' || entry.mode !== '100644' || !/^[0-9a-f]{40}$/.test(entry.sha))
    throw new Error('기존 공개본 형식이 잘못되었습니다.');
  const blob = request(`git/blobs/${entry.sha}`) as { encoding: string; content: string; sha: string };
  if (blob.encoding !== 'base64' || entry.sha !== blob.sha)
    throw new Error('공개본 버전을 확인할 수 없습니다.');
  const contents = Buffer.from(blob.content, 'base64').toString('utf8');
  const data = parseDataset(JSON.parse(contents));
  return { sha: entry.sha, data, contents };
}

export function publish(
  next: Dataset,
  options: { apply: boolean; initialize?: boolean },
  request: Request = github,
) {
  const contents = serialize(next);
  const previous = priorSnapshot(request);
  if (!previous && !options.initialize)
    throw new Error('기존 공개본이 없습니다. 첫 게시 절차를 확인하세요.');
  if (previous) {
    if (previous.contents === contents) return '변경 없음';
    if (options.initialize) throw new Error('이미 공개본이 있습니다.');
    preventLoss(previous.data, next);
  }
  if (!options.apply) return '게시할 변경 있음';
  const week = next.reports.at(-1)!.week;
  const result = request(`contents/${target}`, {
    message: `${week} 공개 자료 갱신 · 아이디어 ${next.cards.length}개, 보고서 ${next.reports.length}편`,
    branch,
    author,
    committer: author,
    content: Buffer.from(contents, 'utf8').toString('base64'),
    ...(previous ? { sha: previous.sha } : {}),
  }) as { commit: { sha: string } };
  if (!/^[0-9a-f]{40}$/.test(result.commit?.sha)) throw new Error('커밋 확인 실패');
  return `갱신 커밋 ${result.commit.sha.slice(0, 10)}`;
}

// Re-read the remote after a lost response. Never overwrite an intervening
// revision, and never submit an older snapshot after another collection starts.
export async function publishWithRetry(
  read: () => Dataset,
  options: { apply: boolean; initialize?: boolean },
  request: Request = github,
  wait: (ms: number) => Promise<void> = delay,
) {
  const first = read();
  const waits = [2000, 8000];
  let initialRevision: string | null | undefined;
  let attemptedWrite = false;
  const guarded: Request = (path, payload) => {
    if (initialRevision === undefined && path.startsWith('git/blobs/'))
      initialRevision = path.slice('git/blobs/'.length);
    if (payload) {
      const revision = typeof payload.sha === 'string' ? payload.sha : null;
      if (initialRevision !== undefined && initialRevision !== revision)
        throw new Error('기존 공개본이 재시도 중 바뀌었습니다. 변경 내역을 확인하세요.');
      initialRevision = revision;
      attemptedWrite = true;
    }
    return request(path, payload);
  };
  for (let attempt = 0; ; attempt++) {
    if (attempt && serialize(read()) !== serialize(first))
      throw new Error('읽는 중 원본이 바뀌었습니다. 다시 확인하세요.');
    try {
      const result = publish(first, options, guarded);
      const state = attemptedWrite && result === '변경 없음' ? '공개본 일치 확인' : result;
      return { data: first, state, attempts: attempt + 1 };
    } catch (error) {
      if (!(error instanceof TransientFailure) || !options.apply || attempt >= waits.length) throw error;
      await wait(waits[attempt]);
    }
  }
}

if (import.meta.main) {
  try {
    const { data, state, attempts } = await publishWithRetry(() => collect(sourceDir()), {
      apply: process.argv.includes('--apply'),
      initialize: process.argv.includes('--initialize'),
    });
    console.log(
      `[Pages] ${new Date().toISOString()} ${data.reports.at(-1)!.week} · ${data.cards.length}개 · ${state} · 시도 ${attempts}회`,
    );
  } catch (error) {
    // Log only the type and paths of rejected fields, never Markdown or API response bodies.
    const message =
      error instanceof Error &&
      /^(?:공개|기존|이전|이미|저장소|커밋|GitHub|Business Finder|읽는 중|(?:[a-z0-9-]+|\d{4}-W\d{2}) · 원본)/.test(
        error.message,
      )
        ? error.message
        : '원본 및 게시 환경을 확인하세요.';
    console.error(`[Pages] ${new Date().toISOString()} 게시 중단 · ${message}`);
    process.exitCode = 1;
  }
}
