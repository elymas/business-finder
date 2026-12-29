import test from 'node:test';
import assert from 'node:assert/strict';
import { readFileSync, writeFileSync, unlinkSync, symlinkSync, statSync, linkSync } from 'node:fs';
import { join } from 'node:path';
import { collect, preventLoss, serialize } from '../scripts/collect.ts';
import { parseReport, parseCard } from '../scripts/parse.ts';
import { writeSnapshot } from '../scripts/sync.ts';
import { parseDataset, isoWeek } from '../src/lib/schema.ts';
import { card, fixture, id, report, week } from './fixtures.ts';

test('weekly export only includes public fields and preserves the score at publication', (t) => {
  const { root } = fixture(t);
  const d = collect(root);
  const c = d.cards[0],
    r = d.reports[0];
  assert.equal(c.buyer, '운영 책임자');
  assert.equal(c.scope, '한 장의 문서');
  assert.deepEqual(c.checks, ['모름', '해당', '통과', '설치형']);
  assert.deepEqual(c.scores, [2, 3, 1]);
  assert.deepEqual(c.sources[0], r.signals[0]);
  assert.equal(c.questions.length, 3);
  assert.deepEqual(r.top.picks, [{ slug: id, scores: [2, 1, 1] }]);
  assert.equal(r.previousMonth?.month, '2026-12');
  assert.equal(r.review.pending, 9);
  assert.doesNotMatch(
    serialize(d),
    /INTERNAL_ONLY|secret|#remove|확인중|가격 가설|개인 메모|bf:|www\.elsewhere|SHA256|인용:|항목 ID/,
  );
});

test('editing every private block is a no-op, including Markdown lookalikes', (t) => {
  const { root, candidate } = fixture(t);
  const first = collect(root);
  writeFileSync(
    candidate,
    card()
      .replaceAll('INTERNAL_ONLY_NEVER_PUBLISH', 'CHANGED PRIVATE VALUE')
      .replace('CHANGED PRIVATE VALUE', '### bcg — private\n## 신호\n1. another question?'),
  );
  assert.equal(serialize(collect(root)), serialize(first));
  writeFileSync(
    candidate,
    card().replace(
      'INTERNAL_ONLY_NEVER_PUBLISH',
      '<!-- bf:machine:signals -->\n<!-- /bf:machine:signals -->',
    ),
  );
  assert.throws(() => collect(root), /구역/);
});

test('repeated imports do not touch the file, new cards and reruns replace it atomically', (t) => {
  const { root, candidate } = fixture(t);
  const dest = join(root, 'output', 'public.json');
  const first = collect(root);
  assert.equal(writeSnapshot(first, dest), true);
  const before = statSync(dest).ino;
  assert.equal(writeSnapshot(collect(root), dest), false);
  assert.equal(statSync(dest).ino, before);
  writeFileSync(
    join(root, 'candidates', 'second-item.md'),
    card().replace('Paper Trail', 'Second Item'),
  );
  writeFileSync(
    join(root, 'reports', '2027-W02.md'),
    report('2027-W02').replace('2027-01-09', '2027-01-16'),
  );
  writeFileSync(candidate, card().replace('점수: 3', '점수: 4'));
  const second = collect(root);
  assert.equal(second.reports[1].week, '2027-W02');
  assert.equal(second.cards[0].scores[1], 4);
  assert.equal(second.cards.length, 2);
  assert.equal(writeSnapshot(second, dest), true);
  assert.throws(() => writeSnapshot(first, dest), /사라졌습니다/);
  assert.equal(readFileSync(dest, 'utf8'), serialize(second));
  assert.throws(() => preventLoss(second, first));
});

test('deny incomplete reports, invalid ratings, malformed markers and disconnected cards', (t) => {
  const { root, candidate, summary } = fixture(t);
  for (const bad of [
    report().replace('선별 신호 1', '선별 신호 2'),
    report().replace('합계 4', '합계 8'),
    report().replace('상위 후보 1', '상위 후보 0'),
    report().replace('paper-trail.md', 'no-such-card.md'),
    report().replace('분석 호출 수: 7회', ''),
    report().replace(week, '2027-W09'),
    report().replace('⑦ 수집 상태', '다른 구역'),
  ]) {
    writeFileSync(summary, bad);
    assert.throws(() => collect(root));
  }
  writeFileSync(summary, report());
  for (const bad of [
    card().replace('점수: 3', '점수: 8'),
    card().replace('bf:human:status', 'bf:human:memo'),
    card().replace('3. 마지막', '4. 마지막'),
    card().replace('1. 지금', '1. <img src=x>'),
    card().replace('지금 누가 맡나요?', 'nobody@example.invalid'),
    card().replace('지금 누가 맡나요?', '010-0000-0000'),
    card().replace('https://www.bcg.com', 'javascript:malformed'),
    card().replace('https://www.bcg.com', 'https://www.bcg.com.invalid'),
    card().replace('https://www.bcg.com', 'https://token@www.bcg.com'),
    card().replace('D1, D4', 'D1, D6'),
  ]) {
    writeFileSync(candidate, bad);
    assert.throws(() => collect(root));
  }
});

test('unknown public keys fail closed and accidental inclusion of a private path is rejected', (t) => {
  const { root } = fixture(t);
  const input = collect(root);
  assert.throws(() => parseDataset({ ...input, extra: 'should never ship' }));
  assert.throws(() => parseDataset({ ...input, cards: [{ ...input.cards[0], memo: 'private' }] }));
  assert.throws(() =>
    parseDataset({ ...input, cards: [{ ...input.cards[0], scope: '/Users/example/restricted' }] }),
  );
  assert.throws(() => parseDataset({ ...input, reports: [...input.reports, ...input.reports] }));
});

test('honor lock files and reject symlinks, hard links and source filenames outside the convention', (t) => {
  const { root, candidate } = fixture(t);
  const lock = join(root, 'data', 'run.lock');
  writeFileSync(lock, '{}');
  assert.throws(() => collect(root), /실행 중/);
  unlinkSync(lock);
  const alias = join(root, 'candidates', 'bad.md');
  symlinkSync(candidate, alias);
  assert.throws(() => collect(root), /읽기 거부/);
  unlinkSync(alias);
  linkSync(candidate, alias);
  assert.throws(() => collect(root), /읽기 거부/);
  unlinkSync(alias);
  writeFileSync(join(root, 'candidates', 'not a card.md'), 'test');
  assert.throws(() => collect(root), /파일 이름/);
});

test('empty weeks, month boundaries and a fifth-place tie are supported', () => {
  const raw = report()
    .replace(/1\. \[Paper Trail\].+/, '후보 없음.')
    .replace('후보 1개', '후보 0개')
    .replace(/### bcg — Business paper[\s\S]+?## ⑤/, '없음.\n\n## ⑤')
    .replace('신호 1건', '신호 0건');
  assert.deepEqual(parseReport(week, raw).top.picks, []);
  assert.equal(parseReport(week, raw).signals.length, 0);
  const line = report().match(/1\. \[Paper Trail\].+/)![0];
  const list = Array.from({ length: 5 }, (_, i) =>
    line.replace('1. [', `${i + 1}. [`).replace('paper-trail', `trial-${i}`),
  ).join('\n');
  const tied = report()
    .replace(
      line,
      list + '\n\n5위와 합계가 같아 빠진 후보 1개: [Paper Trail](../candidates/paper-trail.md)',
    )
    .replace('후보 1개', '후보 5개');
  assert.deepEqual(parseReport(week, tied).top.ties, [id]);
  assert.equal(
    parseReport(week, report().replace('지난달 후보 없음.', line)).previousMonth?.top.picks.length,
    1,
  );
  assert.equal(isoWeek.safeParse('2026-W53').success, true);
  assert.equal(isoWeek.safeParse('2027-W53').success, false);
  assert.equal(parseCard(id, card().replace(/\n/g, '\r\n')).name, 'Paper Trail');
});

test('the tracked public snapshot is valid, ordered and stable', () => {
  const file = readFileSync('data/public.json', 'utf8');
  const input = parseDataset(JSON.parse(file));
  assert.equal(serialize(input), file);
  assert.deepEqual(
    input.reports.map((r) => r.week),
    input.reports.map((r) => r.week).sort(),
  );
  assert.deepEqual(
    input.cards.map((c) => c.slug),
    input.cards.map((c) => c.slug).sort(),
  );
});

test('the January 2 scheduled run uses the previous ISO year and lists December picks separately', (t) => {
  const { root, summary, candidate } = fixture(t);
  const current = '2026-W53';
  const sample = report(current);
  const line = sample.match(/1\. \[Paper Trail\].+/)![0];
  const month = line.replace('수익 1/5', '수익 2/5').replace('합계 4', '합계 5');
  unlinkSync(summary);
  writeFileSync(
    join(root, 'reports', current + '.md'),
    sample
      .replace('2027-01-09', '2027-01-02')
      .replace('지난달 후보 없음.', month)
      .replace('신호 코드: D1, D4', '신호 코드: 미상'),
  );
  writeFileSync(candidate, card().replace('신호 코드: D1, D4', '신호 코드: 모름'));
  const data = collect(root);
  assert.deepEqual(data.cards[0].sources[0].codes, []);
  const [r] = data.reports;
  assert.equal(r.week, current);
  assert.equal(r.date, '2027-01-02');
  assert.equal(r.previousMonth?.month, '2026-12');
  assert.deepEqual(r.previousMonth?.top.picks[0].scores, [2, 2, 1]);
  assert.deepEqual(r.top.picks[0].scores, [2, 1, 1]);
  assert.deepEqual(r.signals[0].codes, []);
});
