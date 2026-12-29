import { lstatSync, readFileSync, readdirSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { parseCard, parseReport } from './parse.ts';
import { parseDataset, slug, isoWeek, type Dataset } from '../src/lib/schema.ts';

function list(root: string, folder: 'candidates' | 'reports') {
  const dir = join(root, folder);
  if (!lstatSync(dir).isDirectory()) throw new Error(`${folder} 폴더를 확인하세요.`);
  return readdirSync(dir)
    .filter((n) => n.endsWith('.md'))
    .sort()
    .map((name) => {
      const id = name.slice(0, -3);
      const valid = (folder === 'reports' ? isoWeek : slug).safeParse(id);
      if (!valid.success) throw new Error(`${folder} 파일 이름을 확인하세요.`);
      const path = join(dir, name);
      const file = lstatSync(path, { bigint: true });
      if (!file.isFile() || file.nlink !== 1n || !file.size || file.size > 16000000n)
        throw new Error(`${folder}/${id} 읽기 거부`);
      return { id, path, stamp: [file.ino, file.size, file.mtimeNs].join('/') };
    });
}
function manifest(root: string) {
  if (lstatSync(join(root, 'data', 'run.lock'), { throwIfNoEntry: false }))
    throw new Error('Business Finder 실행 중 · 잠금 해제 후 다시 시도하세요.');
  return { cards: list(root, 'candidates'), reports: list(root, 'reports') };
}

export function collect(root: string): Dataset {
  if (!lstatSync(root).isDirectory()) throw new Error('BF_SOURCE 폴더를 확인하세요.');
  const before = manifest(root);
  function parse<T>(file: { id: string; path: string }, parser: (id: string, raw: string) => T) {
    try {
      return parser(file.id, new TextDecoder('utf-8', { fatal: true }).decode(readFileSync(file.path)));
    } catch (error) {
      const label =
        error instanceof Error && error.message.startsWith('원본 형식 오류')
          ? error.message
          : '파일 읽기 실패';
      throw new Error(`${file.id} · ${label}`);
    }
  }
  const cards = before.cards.map((f) => parse(f, parseCard));
  const reports = before.reports.map((f) => parse(f, parseReport));
  if (JSON.stringify(manifest(root)) !== JSON.stringify(before))
    throw new Error('읽는 중 원본이 바뀌었습니다.');
  return parseDataset({ version: 1, cards, reports });
}

export function serialize(data: Dataset) {
  return JSON.stringify(parseDataset(data), null, 2) + '\n';
}

export function preventLoss(prior: Dataset, next: Dataset) {
  const ids = new Set(next.cards.map((c) => c.slug));
  const weeks = new Set(next.reports.map((r) => r.week));
  if (prior.cards.some((c) => !ids.has(c.slug)) || prior.reports.some((r) => !weeks.has(r.week)))
    throw new Error('이전 카드 또는 보고서가 사라졌습니다. 삭제·이름 변경은 수동 검토가 필요합니다.');
}

export function sourceDir() {
  if (!process.env.BF_SOURCE) throw new Error('BF_SOURCE에 Business Finder 원본 폴더를 지정하세요.');
  return resolve(process.env.BF_SOURCE);
}
