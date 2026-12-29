import { existsSync, readFileSync, renameSync, mkdirSync, writeFileSync, rmSync } from 'node:fs';
import { dirname } from 'node:path';
import { fileURLToPath } from 'node:url';
import { parseDataset, type Dataset } from '../src/lib/schema.ts';
import { collect, serialize, preventLoss, sourceDir } from './collect.ts';
export const contentFile = fileURLToPath(new URL('../data/public.json', import.meta.url));
export function writeSnapshot(next: Dataset, file = contentFile, allowRemoval = false) {
  const body = serialize(next);
  if (existsSync(file)) {
    const previous = readFileSync(file, 'utf8');
    if (previous === body) return false;
    if (!allowRemoval) preventLoss(parseDataset(JSON.parse(previous)), next);
  }
  const temp = `${file}.${process.pid}.tmp`;
  mkdirSync(dirname(file), { recursive: true });
  try {
    writeFileSync(temp, body, { flag: 'wx', mode: 0o644 });
    renameSync(temp, file);
  } finally {
    rmSync(temp, { force: true });
  }
  return true;
}
if (import.meta.main) {
  try {
    const data = collect(sourceDir());
    const changed = writeSnapshot(data, contentFile, process.argv.includes('--allow-removal'));
    console.log(
      `${changed ? '공개본 갱신' : '변경 없음'} · 카드 ${data.cards.length}개 · 보고서 ${data.reports.length}편 · 최신 ${data.reports.at(-1)!.week}`,
    );
  } catch (error) {
    console.error(error instanceof Error ? error.message : '공개본 생성 실패');
    process.exitCode = 1;
  }
}
