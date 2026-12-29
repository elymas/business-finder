import type { Card, Report, Selection, Source, Scores } from '../src/lib/schema.ts';
import { total } from '../src/lib/schema.ts';

function requireFormat(ok: unknown, issue: string): asserts ok {
  if (!ok) throw new Error(`원본 형식 오류 · ${issue}`);
}
const clean = (v: string) =>
  v
    .replace(/[\u200b\ufeff]/g, '')
    .replace(/\s+/g, ' ')
    .trim();
function one(text: string, regex: RegExp, label: string): RegExpMatchArray {
  const hits = [...text.matchAll(regex)];
  requireFormat(hits.length === 1, label);
  return hits[0];
}

// This sequence mirrors bizfinder/cards/render.py. Treat human blocks as opaque:
// do not search them for headings, URLs, scores or purported machine input.
const order = [
  'human:status',
  'machine:signals',
  'machine:stage2',
  'machine:knowledge',
  'machine:unit_problem',
  'machine:alternatives',
  'human:sellers',
  'machine:contrarian',
  'machine:kill_checks',
  'machine:feasibility',
  'human:founder_access',
  'machine:revenue',
  'machine:acquisition',
  'machine:interview_questions',
  'human:memo',
  'human:interviews',
] as const;
function machineParts(text: string) {
  const tokens = [...text.matchAll(/<!-- (\/?)bf:(human|machine):([a-z0-9_]+) -->/g)];
  requireFormat(tokens.length === order.length * 2, '카드 구역 수');
  const found: Record<string, string> = Object.create(null);
  let previous = 0;
  for (const [i, key] of order.entries()) {
    const begin = tokens[i * 2],
      end = tokens[i * 2 + 1];
    requireFormat(
      begin[0] === `<!-- bf:${key} -->` && end[0] === `<!-- /bf:${key} -->`,
      '카드 구역 순서',
    );
    const before = text.slice(previous, begin.index).trim();
    if (i === 0) {
      requireFormat(/^# [^\r\n]+$/.test(before), '카드 이름');
      found.name = clean(before.slice(2));
    } else requireFormat(!before, '구역 밖 내용');
    if (begin[2] === 'machine') {
      found[begin[3]] = text.slice(begin.index! + begin[0].length, end.index).trim();
    }
    previous = end.index! + end[0].length;
  }
  requireFormat(!text.slice(previous).trim(), '마지막 구역');
  return found;
}

function publicUrl(value: string) {
  if (value === 'URL 미상') return null;
  const raw = value.replace(/^<([^<>]+)>$/, '$1');
  const url = URL.parse(raw);
  requireFormat(
    url && !url.username && !url.password && url.protocol === 'https:' && !/[\s\\<>]/.test(raw),
    '공개 URL',
  );
  // Only publish the canonical path. Drop tracking parameters, query keys and fragments.
  return url.origin + url.pathname;
}

function sources(text: string): Source[] {
  const sections = text.trim().split(/^### /m);
  const heading = sections.shift()?.trim();
  if (!sections.length) {
    requireFormat(heading === '없음.' || heading === '모름', '자료 목록');
    return [];
  }
  requireFormat(!heading, '자료 제목');
  return sections.map((part) => {
    const [, firm, title] = one(part, /^([a-z_]+) — (.+)$/gm, '출처');
    const url = publicUrl(one(part, /^- URL: (.+)$/gm, '자료 주소')[1]);
    const rawCodes = one(part, /^- 신호 코드: *(.*)$/gm, '신호 코드')[1].trim();
    const codes = rawCodes && !['미상', '모름'].includes(rawCodes) ? rawCodes.split(/,\s*/) : [];
    const cap = one(part, /^- 캡처: (.+)$/gm, '원문 범위')[1]
      .split(' / ')
      .at(-1)!;
    const coverage = /^(?:전문|full)/.test(cap)
      ? '전문'
      : /^(?:미리보기|preview)/.test(cap)
        ? '미리보기'
        : /^(?:요약|summary)/.test(cap)
          ? '요약'
          : '미상';
    return {
      firm: firm as Source['firm'],
      title: clean(title),
      url,
      codes: codes as Source['codes'],
      coverage,
    };
  });
}

const checks = [
  '사업 라이선스·인증 필요',
  '1인이 120시간(6주×20시간) 안에 첫 동작 버전 불가',
  '예산을 가진 구매자 직함 특정 불가',
  '고객 개인정보를 우리 서버로 반입해야만 동작',
];

export function parseCard(slug: string, raw: string): Card {
  const part = machineParts(raw.replace(/\r\n/g, '\n'));
  const scope = clean(
    one(part.unit_problem, /^경계: (.+)$/gm, '문제 범위')[1].replace(
      /\[추정\s*—\s*인터뷰에서 확인\]/g,
      '',
    ),
  );
  const unit = part.unit_problem.split('\n')[2] ?? '';
  const person = unit.match(/^(.{1,100}?)(?:은\(는\)|는\(은\)|은|는)\s/u);
  const buyer = person && !person[1].includes('모름') ? clean(person[1]) : null;
  const proposition = part.contrarian
    .match(/^- \*\*가설\*\* (.*)\n  - 리포트도 같은 해법을 권함: (?:예|아니오)$/m)?.[1]
    .split('→');
  requireFormat(proposition?.length === 4, '가치 제안');
  const offer = clean(proposition[1]).replace(/^우리는 /, '');
  const benefit = clean(proposition[2]).replace(/^구매자는 /, '');
  const scores = ['feasibility', 'revenue', 'acquisition'].map((axis) =>
    Number(one(part[axis], /^점수: ([1-5])\/5(?: .*|)$/gm, '카드 점수')[1]),
  ) as Scores;
  const details = [
    ...part.kill_checks.matchAll(/^### (.+?): (해당|통과|모름)( — 고객 환경 안 설치형 예외)?$/gm),
  ];
  requireFormat(details.length === 4, '탈락 조건');
  const results = checks.map((name, i) => {
    const result = details.find((item) => item[1] === name);
    requireFormat(result && (!result[3] || (i === 3 && result[2] === '통과')), '확인 과제');
    return result[3] ? '설치형' : result[2];
  }) as Card['checks'];
  const qs = [...part.interview_questions.matchAll(/^(\d+)\. (.+)$/gm)];
  requireFormat(
    qs.length === 3 && qs.every(([, , s], i) => Number(qs[i][1]) === i + 1 && clean(s)),
    '질문 3개',
  );
  const questions = qs.map((q) => clean(q[2])) as Card['questions'];
  return {
    slug,
    name: part.name,
    scope,
    buyer,
    offer,
    benefit,
    checks: results,
    scores,
    questions,
    sources: sources(part.signals.replace(/^## 신호\n+/, '')),
  };
}

const linkPattern = /\]\(\.\.\/candidates\/([a-z0-9-]+)\.md\)/g;
function ranking(block: string): Selection {
  const picks: Selection['picks'] = [];
  const ties: string[] = [];
  for (const line of block.split('\n')) {
    if (
      !line.trim() ||
      /^(?:합계는 정렬용이며 사람의 판단을 대신하지 않습니다\.|(?:지난달 )?후보 없음\.|<!-- 월간 요약: \d{4}-\d{2} -->)$/.test(
        line,
      )
    )
      continue;
    const links = [...line.matchAll(linkPattern)].map((m) => m[1]);
    const tied = line.match(/^5위와 합계가 같아 빠진 후보 (\d+)개: /);
    if (tied) {
      requireFormat(links.length === Number(tied[1]) && !ties.length, '공동 순위');
      ties.push(...links);
      continue;
    }
    const result = line.match(
      /^(\d+)\. \[.+?\]\(\.\.\/candidates\/[a-z0-9-]+\.md\) — 1인 실행 ([1-5])\/5 · 수익 ([1-5])\/5 · 인수 매력 ([1-5])\/5 \(합계 (\d+)\) — 가치제안: /,
    );
    requireFormat(
      result && links.length === 1 && Number(result[1]) === picks.length + 1,
      '보고서 상위 후보',
    );
    const scores = result.slice(2, 5).map(Number) as Scores;
    requireFormat(total(scores) === Number(result[5]), '보고서 점수 합계');
    picks.push({ slug: links[0], scores });
  }
  return { picks, ties };
}
const headers = [
  '① 경고',
  '② 요약',
  '③ 상위 후보',
  '④ 새로 선별된 신호',
  '⑤ 원문 미수집',
  '⑥ 사람 조사 대기',
  '⑦ 수집 상태',
];
export function parseReport(week: string, raw: string): Report {
  const text = raw.replace(/\r\n/g, '\n').trim();
  requireFormat(text.startsWith(`# 주간 보고서 ${week}\n`), '보고서 주차');
  const [runLine, started] = one(text, /^실행 시작: (\S+)$/gm, '실행 일자');
  requireFormat(
    /^\d{4}-\d{2}-\d{2}T.*\+09:00$/.test(started) && Number.isFinite(Date.parse(started)),
    '한국 표준시',
  );
  const date = started.slice(0, 10);
  const sections = text.split(/^## /m);
  sections.shift();
  let previousMonth: Report['previousMonth'] = null;
  if (sections[0]?.startsWith('지난달 요약')) {
    const [name, block] = sections
      .shift()!
      .split(runLine)[0]
      .split(/\n(.*)/s);
    previousMonth = {
      month: one(name, /^지난달 요약 \((\d{4}-\d{2})\)$/g, '요약 월')[1],
      top: ranking(block),
    };
  }
  requireFormat(
    sections.length === headers.length && headers.every((h, i) => sections[i].startsWith(h + '\n')),
    '보고서 일곱 구역',
  );
  const bodies = sections.map((s, i) => s.slice(headers[i].length).trim());
  requireFormat(/(^|\n)분석 호출 수: \d+회$/.test(bodies[6]), '보고서 끝');
  const summary = one(
    bodies[1],
    /^- 이번 주 선별 신호 (\d+)건, 상위 후보 (\d+)개\.\n- 원문 미수집 (\d+)건, 사람 조사 대기 (\d+)건\.\n- 인용 불일치 (\d+)건, 근거 미확인 (\d+)건; 경고 (\d+)건, 분석 호출 \d+회\.$/g,
    '요약 집계',
  );
  const [signalCount, pickCount, missing, pending, mismatched, unverified, warnings] = summary
    .slice(1)
    .map(Number);
  const top = ranking(bodies[2]);
  const signals = sources(bodies[3]);
  requireFormat(signals.length === signalCount && top.picks.length === pickCount, '보고서 집계 대조');
  return {
    week,
    date,
    top,
    previousMonth,
    signals,
    review: { missing, pending, mismatched, unverified, warnings },
  };
}
