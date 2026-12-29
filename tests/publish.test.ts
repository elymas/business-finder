import { test } from 'node:test';
import assert from 'node:assert/strict';
import { existsSync, readFileSync, writeFileSync, statSync } from 'node:fs';
import { execFileSync, spawnSync } from 'node:child_process';
import { join } from 'node:path';
import {
  publish,
  publishWithRetry,
  TransientFailure,
  target,
  type Request,
} from '../scripts/publish.ts';
import { connect, disconnect, inspect, renderWrapper, type Runtime } from '../scripts/hook.ts';
import { collect, serialize } from '../scripts/collect.ts';
import { fixture, card, report } from './fixtures.ts';
import type { Dataset } from '../src/lib/schema.ts';

function simulate(previous?: Dataset, conflict = false) {
  const calls: { path: string; payload: Record<string, unknown> }[] = [];
  const sha = 'c'.repeat(40);
  const request: Request = (path, payload) => {
    if (payload) {
      calls.push({ path, payload });
      if (conflict) throw new Error('HTTP 409');
      return { commit: { sha: 'a'.repeat(40) } };
    }
    if (path === 'git/trees/main?recursive=1')
      return {
        truncated: false,
        tree: previous ? [{ path: target, mode: '100644', type: 'blob', sha }] : [],
      };
    if (path === 'git/blobs/' + sha && previous)
      return { encoding: 'base64', content: Buffer.from(serialize(previous)).toString('base64'), sha };
    throw new Error('unexpected endpoint');
  };
  return { request, calls, sha };
}
test('initialize requires a separate explicit option, dry run never writes', (t) => {
  const { root } = fixture(t);
  const { request, calls } = simulate();
  const data = collect(root);
  assert.throws(() => publish(data, { apply: true }, request));
  assert.equal(publish(data, { apply: false, initialize: true }, request), '게시할 변경 있음');
  assert.equal(calls.length, 0);
  assert.match(publish(data, { apply: true, initialize: true }, request), /갱신 커밋/);
  assert.equal(calls.length, 1);
  assert.ok(!('sha' in calls[0].payload));
});
test('weekly publication sends only the sanitized JSON to a fixed path and branch with optimistic concurrency', (t) => {
  const { root, candidate } = fixture(t);
  const prior = collect(root);
  const { calls, request, sha } = simulate(prior);
  assert.equal(publish(prior, { apply: true }, request), '변경 없음');
  assert.equal(calls.length, 0);
  writeFileSync(candidate, card().replace('지금 누가 맡나요?', '담당자는 누구인가요?'));
  const newer = collect(root);
  assert.equal(publish(newer, { apply: false }, request), '게시할 변경 있음');
  assert.equal(calls.length, 0);
  publish(newer, { apply: true }, request);
  assert.equal(calls.length, 1);
  assert.equal(calls[0].path, 'contents/data/public.json');
  const body = calls[0].payload;
  assert.equal(body.sha, sha);
  assert.equal(body.branch, 'main');
  const output = Buffer.from(body.content as string, 'base64').toString();
  assert.equal(output, serialize(newer));
  assert.doesNotMatch(output, /INTERNAL_ONLY|secret|bf:|확인중/);
  const conflict = simulate(prior, true);
  assert.throws(() => publish(newer, { apply: true }, conflict.request), /409/);
  assert.equal(conflict.calls.length, 1);
});
test('loss of an old report, an incomplete tree or invalid remote content prevents publication', (t) => {
  const { root } = fixture(t);
  const start = collect(root);
  writeFileSync(join(root, 'reports', '2027-W02.md'), report('2027-W02'));
  const remote = simulate(collect(root));
  assert.throws(() => publish(start, { apply: true }, remote.request), /사라졌습니다/);
  assert.equal(remote.calls.length, 0);
  assert.throws(() =>
    publish(start, { apply: true, initialize: true }, () => ({ truncated: true, tree: [] })),
  );
  assert.throws(() =>
    publish(start, { apply: true }, (p) => (p.startsWith('git/trees/') ? remote.request(p) : {})),
  );
});

test('lost GitHub acknowledgement is verified from the remote without a duplicate write', async (t) => {
  const { root } = fixture(t);
  const next = collect(root);
  const blank = simulate();
  const accepted = simulate(next);
  const delays: number[] = [];
  const attempt = await publishWithRetry(
    () => collect(root),
    { apply: true, initialize: true },
    (path, payload) => {
      if (blank.calls.length) return accepted.request(path, payload);
      const result = blank.request(path, payload);
      if (payload) throw new TransientFailure('lost response');
      return result;
    },
    async (ms) => {
      delays.push(ms);
    },
  );
  assert.equal(attempt.state, '공개본 일치 확인');
  assert.equal(attempt.attempts, 2);
  assert.deepEqual(delays, [2000]);
  assert.equal(blank.calls.length + accepted.calls.length, 1);
});

test('retry only transient failures, with a bounded delay and no retries on conflicts or preflight', async (t) => {
  const { root } = fixture(t);
  const read = () => collect(root);
  const remote = simulate();
  const delays: number[] = [];
  let reads = 0;
  const flaky: Request = (path, payload) => {
    if (++reads < 3) throw new TransientFailure('gateway failure');
    return remote.request(path, payload);
  };
  const wait = async (ms: number) => {
    delays.push(ms);
  };
  const attempt = await publishWithRetry(read, { apply: true, initialize: true }, flaky, wait);
  assert.equal(attempt.attempts, 3);
  assert.deepEqual(delays, [2000, 8000]);
  assert.equal(remote.calls.length, 1);
  const offline = () => {
    throw new TransientFailure('offline');
  };
  delays.length = 0;
  await assert.rejects(publishWithRetry(read, { apply: true }, offline, wait), /offline/);
  assert.deepEqual(delays, [2000, 8000]);
  delays.length = 0;
  await assert.rejects(publishWithRetry(read, { apply: false }, offline, wait), /offline/);
  const conflict = simulate(undefined, true);
  await assert.rejects(
    publishWithRetry(read, { apply: true, initialize: true }, conflict.request, wait),
    /409/,
  );
  assert.deepEqual(delays, []);
  assert.equal(conflict.calls.length, 1);
});

test('retry aborts on changes to the local source or an intervening remote version', async (t) => {
  const { candidate, root } = fixture(t);
  const read = () => collect(root);
  const old = read();
  const other = simulate(old);
  await assert.rejects(
    publishWithRetry(
      read,
      { apply: true },
      () => {
        throw new TransientFailure();
      },
      async () => {
        writeFileSync(candidate, card().replace('점수: 3', '점수: 4'));
      },
    ),
    /원본이 바뀌었습니다/,
  );
  const blank = simulate();
  await assert.rejects(
    publishWithRetry(
      read,
      { apply: true, initialize: true },
      (path, payload) => {
        if (blank.calls.length) return other.request(path, payload);
        const result = blank.request(path, payload);
        if (payload) throw new TransientFailure();
        return result;
      },
      async () => {},
    ),
    /이미 공개본/,
  );
  let changed = false;
  const replacement = 'd'.repeat(40);
  await assert.rejects(
    publishWithRetry(
      read,
      { apply: true },
      (path, payload) => {
        if (payload) {
          if (changed) assert.fail('unexpected write');
          changed = true;
          throw new TransientFailure();
        }
        if (!changed) return other.request(path);
        if (path.startsWith('git/trees/'))
          return {
            truncated: false,
            tree: [{ type: 'blob', mode: '100644', path: target, sha: replacement }],
          };
        return {
          encoding: 'base64',
          content: Buffer.from(serialize(old)).toString('base64'),
          sha: replacement,
        };
      },
      async () => {},
    ),
    /재시도 중 바뀌었습니다/,
  );
});

const original = `#!/bin/zsh
set -euo pipefail
umask 077
cd "$BF_FIXTURE"
exec /usr/bin/env -i HOME=/tmp USER=fixture PATH=/usr/bin:/bin /bin/sh "$PWD/fake-source" -m bizfinder "\${@:-run}"
`;
test('reversible adapter runs only after successful no-argument collection, even with paths containing spaces', (t) => {
  const { root } = fixture(t);
  const wrapper = join(root, 'bin/run-weekly'),
    store = join(root, 'storage');
  const path = join(root, "test ' target.mjs");
  const runtime: Runtime = { node: process.execPath, ghDir: '/usr/bin', file: path };
  writeFileSync(wrapper, original, { mode: 0o700 });
  writeFileSync(
    join(root, 'fake-source'),
    `#!/bin/sh
printf '%s\\n' "$3" >> collected
if [ -f fail-collection ]; then exit 2; fi
`,
  );
  writeFileSync(
    path,
    `import {appendFileSync,existsSync,realpathSync} from 'node:fs';
import assert from 'node:assert/strict';
import {userInfo} from 'node:os';
assert.equal(process.env.USER,userInfo().username);
assert.equal(process.env.HOME,userInfo().homedir);
assert.equal(process.argv[2],'--apply');
assert.equal(realpathSync(process.env.BF_SOURCE),process.cwd());
assert.equal(process.env.GH_PROMPT_DISABLED,'1');
assert.equal(process.env.UNRELATED_SECRET,undefined);
appendFileSync('published','once\\n');
if(existsSync('fail-publish'))process.exit(7);
`,
  );
  const shell = existsSync('/bin/zsh') ? '/bin/zsh' : '/bin/bash';
  const run = (args: string[] = []) =>
    spawnSync(shell, [wrapper, ...args], {
      encoding: 'utf8',
      env: {
        PATH: '/usr/bin:/bin:/usr/sbin:/sbin',
        BF_FIXTURE: root,
        UNRELATED_SECRET: 'secret',
      },
    });
  const backup = connect(root, store, inspect(root, store), runtime);
  assert.equal(readFileSync(backup, 'utf8'), original);
  assert.equal(statSync(backup).mode & 0o777, 0o600);
  assert.equal(connect(root, store, inspect(root, store), runtime), backup);
  execFileSync(shell, ['-n', wrapper]);
  for (const cmd of ['selfcheck', 'status', 'analyze', 'run', 'restore']) {
    assert.equal(run([cmd]).status, 0);
  }
  assert.equal(existsSync(join(root, 'published')), false);
  const scheduled = run();
  assert.equal(scheduled.status, 0);
  assert.equal(scheduled.stderr, '');
  assert.equal(
    readFileSync(join(root, 'collected'), 'utf8'),
    'selfcheck\nstatus\nanalyze\nrun\nrestore\nrun\n',
  );
  assert.equal(readFileSync(join(root, 'published'), 'utf8'), 'once\n');
  writeFileSync(join(root, 'fail-publish'), 'x');
  const published = run();
  assert.equal(published.status, 0);
  assert.match(published.stderr, /게시 단계 실패/);
  writeFileSync(join(root, 'fail-collection'), 'x');
  assert.equal(run().status, 2);
  assert.equal(readFileSync(join(root, 'published'), 'utf8'), 'once\nonce\n');
  disconnect(root, inspect(root, store));
  assert.equal(readFileSync(wrapper, 'utf8'), original);
  assert.equal(statSync(wrapper).mode & 0o777, 0o700);
});
test('reject unrecognized launchers and never overwrite a manually modified wrapper or one in use', (t) => {
  const { root } = fixture(t);
  const runtime = { node: process.execPath, ghDir: '/usr/bin', file: 'file' };
  assert.throws(() => renderWrapper('#!/bin/zsh\nexit 0', runtime));
  const path = join(root, 'bin/run-weekly'),
    store = join(root, 'storage');
  writeFileSync(path, original);
  const state = inspect(root, store);
  writeFileSync(path, original + '# change\n');
  assert.throws(() => connect(root, store, state, runtime), /바뀌었습니다/);
  writeFileSync(path, original);
  writeFileSync(join(root, 'data/run.lock'), '{}');
  assert.throws(() => connect(root, store, state, runtime), /수집 중/);
  assert.equal(readFileSync(path, 'utf8'), original);
});
