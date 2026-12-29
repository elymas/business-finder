import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { createHash, randomUUID } from 'node:crypto';
import {
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  renameSync,
  rmSync,
  writeFileSync,
  chmodSync,
} from 'node:fs';
import { dirname, join } from 'node:path';
import { userInfo } from 'node:os';
import { fileURLToPath } from 'node:url';
import { sourceDir } from './collect.ts';

// A user LaunchAgent may have no USER in its inherited environment.
// Resolve the owner at installation, as the collector does for its own command.
const owner = userInfo();
const begin = '# BEGIN business-finder-pages';
const end = '# END business-finder-pages';
const digest = (v: string | Uint8Array) => createHash('sha256').update(v).digest('hex');
const quote = (s: string) => "'" + s.replaceAll("'", "'\\''") + "'";
const anchor = 'exec /usr/bin/env -i HOME=';
export type Runtime = { node: string; ghDir: string; file: string };

export function renderWrapper(original: string, runtime: Runtime) {
  if (
    !original.startsWith('#!/bin/zsh\nset -euo pipefail\n') ||
    original.includes(begin) ||
    original.split(anchor).length !== 2 ||
    !original.trimEnd().endsWith('-m bizfinder "${@:-run}"')
  )
    throw new Error('지원하지 않는 실행 파일입니다. 원본을 보존했습니다.');
  // The generated command is still executed once. set -e exits before the
  // publisher on any upstream failure. Explicit subcommands are never published.
  const invocation = original.replace(anchor, '/usr/bin/env -i HOME=');
  return (
    invocation.trimEnd() +
    `

${begin}
# Only the existing no-argument weekly entry point publishes new public data.
if (( $# == 0 )); then
  if ! /usr/bin/env -i HOME=${quote(owner.homedir)} USER=${quote(owner.username)} \\
    PATH=${quote(runtime.ghDir + ':/usr/bin:/bin:/usr/sbin')} LANG=ko_KR.UTF-8 TZ=Asia/Seoul \\
    BF_SOURCE="$PWD" GH_PROMPT_DISABLED=1 \\
    ${quote(runtime.node)} ${quote(runtime.file)} --apply; then
    printf '%s\\n' '[Pages] 게시 단계 실패. 수집 결과는 보존했습니다.' >&2
  fi
fi
${end}
`
  );
}

function atomicFile(path: string, contents: string | Uint8Array, mode: number) {
  const tmp = path + '.' + randomUUID() + '.tmp';
  try {
    writeFileSync(tmp, contents, { flag: 'wx', mode, flush: true });
    chmodSync(tmp, mode);
    renameSync(tmp, path);
  } finally {
    rmSync(tmp, { force: true });
  }
}
function fileMode(path: string) {
  const info = lstatSync(path);
  if (!info.isFile() || info.nlink !== 1 || (process.getuid && info.uid !== process.getuid()))
    throw new Error('소유자 또는 파일 종류를 확인하세요.');
  return info.mode & 0o777;
}
function assertIdle(root: string) {
  if (lstatSync(join(root, 'data/run.lock'), { throwIfNoEntry: false }))
    throw new Error('현재 수집 중입니다.');
}
export function inspect(root: string, store: string) {
  if (!lstatSync(root).isDirectory() || !lstatSync(join(root, 'bin')).isDirectory())
    throw new Error('원본 폴더를 확인하세요.');
  const path = join(root, 'bin/run-weekly');
  const mode = fileMode(path);
  const actual = readFileSync(path, 'utf8');
  const installed = actual.includes(begin);
  const hash = digest(actual);
  const backup = join(store, `run-weekly-${hash.slice(0, 16)}.original`);
  if (!installed) return { actual, original: actual, installed, mode, path, backup };
  if (!existsSync(backup))
    throw new Error('연결한 후 실행 파일이 바뀌었거나 백업이 없습니다. 변경하지 않았습니다.');
  fileMode(backup);
  const original = readFileSync(backup, 'utf8');
  if (
    !actual.endsWith(end + '\n') ||
    !actual.startsWith(original.replace(anchor, '/usr/bin/env -i HOME=').trimEnd() + '\n\n' + begin)
  )
    throw new Error('원본 백업이 일치하지 않습니다.');
  return { actual, original, installed, mode, path, backup };
}
function replaceIfUnchanged(root: string, state: ReturnType<typeof inspect>, next: string) {
  assertIdle(root);
  if (fileMode(state.path) !== state.mode || readFileSync(state.path, 'utf8') !== state.actual)
    throw new Error('작업 중 실행 파일이 바뀌었습니다.');
  atomicFile(state.path, next, state.mode);
}

export function connect(
  root: string,
  store: string,
  state: ReturnType<typeof inspect>,
  runtime: Runtime,
) {
  const next = renderWrapper(state.original, runtime);
  if (next === state.actual) return state.backup;
  const backup = join(store, `run-weekly-${digest(next).slice(0, 16)}.original`);
  if (!existsSync(backup)) atomicFile(backup, state.original, 0o600);
  fileMode(backup);
  if (readFileSync(backup, 'utf8') !== state.original) throw new Error('백업 검증 실패');
  replaceIfUnchanged(root, state, next);
  return backup;
}
export function disconnect(root: string, state: ReturnType<typeof inspect>) {
  if (state.installed) replaceIfUnchanged(root, state, state.original);
}

async function run() {
  const root = sourceDir();
  const store = join(owner.homedir, '.local', 'share', 'business-finder-pages');
  const state = inspect(root, store);
  const mode = process.argv[2] ?? '--status';
  if (mode === '--status') {
    console.log(state.installed ? `연결됨 · 원본 백업 ${state.backup}` : '연결되지 않음');
    return;
  }
  if (process.platform !== 'darwin') throw new Error('기존 macOS 실행 파일용 명령입니다.');
  if (mode === '--remove') {
    disconnect(root, state);
    console.log('기존 실행 파일을 복원했습니다.');
    return;
  }
  if (mode !== '--install') throw new Error('사용법 · pnpm hook [--status|--install|--remove]');
  assertIdle(root);
  mkdirSync(store, { recursive: true, mode: 0o700 });
  const info = lstatSync(store);
  if (!info.isDirectory() || info.uid !== process.getuid!() || info.mode & 0o022)
    throw new Error('게시 도구 폴더 권한을 확인하세요.');
  const node = process.env.BF_PAGES_NODE || process.execPath;
  const ghDir = dirname(execFileSync('/usr/bin/which', ['gh'], { encoding: 'utf8' }).trim());
  const result = await build({
    entryPoints: [fileURLToPath(new URL('./publish.ts', import.meta.url))],
    bundle: true,
    platform: 'node',
    format: 'esm',
    target: 'node24',
    write: false,
    minify: true,
    legalComments: 'inline',
  });
  const bundle = result.outputFiles[0].contents;
  const file = join(store, `publish-${digest(bundle).slice(0, 16)}.mjs`);
  const runtime = { node, ghDir, file };
  const wrapper = renderWrapper(state.original, runtime);
  execFileSync('/bin/zsh', ['-n'], { input: wrapper });
  atomicFile(file, bundle, 0o600);
  // Verify a clean launchd-like environment and read the real public snapshot.
  // Installation itself cannot publish or start another collection.
  const preflight = execFileSync(node, [file], {
    encoding: 'utf8',
    cwd: root,
    timeout: 145000,
    env: {
      HOME: owner.homedir,
      USER: owner.username,
      PATH: ghDir + ':/usr/bin:/bin:/usr/sbin',
      LANG: 'ko_KR.UTF-8',
      TZ: 'Asia/Seoul',
      BF_SOURCE: root,
      GH_PROMPT_DISABLED: '1',
    },
  });
  if (!preflight.includes('[Pages]')) throw new Error('게시 도구 사전 점검 실패');
  console.log(preflight.trim());
  const backup = connect(root, store, state, runtime);
  console.log(`연결 완료 · 원본 백업 ${backup}`);
}
if (import.meta.main) await run();
