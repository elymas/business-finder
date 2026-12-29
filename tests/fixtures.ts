import { mkdirSync, mkdtempSync, writeFileSync, rmSync } from 'node:fs';
import { join } from 'node:path';
import { tmpdir } from 'node:os';
import type { TestContext } from 'node:test';
export const week = '2027-W01';
export const id = 'paper-trail';
const uri = 'https://www.bcg.com/publications/2026/paper';
const opaque = 'INTERNAL_ONLY_NEVER_PUBLISH';
function block(name: string, body: string, human = false) {
  const key = `${human ? 'human' : 'machine'}:${name}`;
  return `<!-- bf:${key} -->\n${body}\n<!-- /bf:${key} -->`;
}
export function card() {
  const human = (key: string) =>
    block(key, `${opaque} / ignored\n점수: 5/5\n- URL: https://elsewhere.invalid`, true);
  return (
    [
      '# Paper Trail',
      human('status'),
      block(
        'signals',
        `## 신호\n\n### bcg — Business paper\n\n- 항목 ID: 12\n- URL: ${uri}?secret=discard#remove\n- 캡처: http_html / full\n- 신호 코드: D1, D4\n- 인용: ${opaque}`,
      ),
      block('stage2', opaque),
      block('knowledge', opaque),
      block(
        'unit_problem',
        `## 단위 문제\n\n운영 책임자는 [추정 — 인터뷰에서 확인] ${opaque}\n\n경계: 한 장의 문서 [추정 — 인터뷰에서 확인]\n\n추정한 칸: buyer_title`,
      ),
      block('alternatives', opaque),
      human('sellers'),
      block(
        'contrarian',
        `## 관행 → 역발상\n\n- **가설** 업계는 수작업을 당연시한다 → 우리는 점검표를 준다 → 구매자는 시간을 얻는다 → 이길 수 있다는 가설: 업무 전문성 — 근거: ${opaque}\n  - 리포트도 같은 해법을 권함: 아니오`,
      ),
      block(
        'kill_checks',
        `### 예산을 가진 구매자 직함 특정 불가: 통과\n### 사업 라이선스·인증 필요: 모름\n### 고객 개인정보를 우리 서버로 반입해야만 동작: 통과 — 고객 환경 안 설치형 예외\n### 1인이 120시간(6주×20시간) 안에 첫 동작 버전 불가: 해당`,
      ),
      block('feasibility', `점수: 2/5\n${opaque}`),
      human('founder_access'),
      block('revenue', `점수: 3/5\n가격 가설 8만원\n${opaque}`),
      block('acquisition', `점수: 1/5\n${opaque}`),
      block(
        'interview_questions',
        '## 인터뷰 질문 3개\n\n1. 지금 누가 맡나요?\n2. 얼마나 자주 하나요?\n3. 마지막 사례는 언제인가요?',
      ),
      human('memo'),
      human('interviews'),
    ].join('\n\n') + '\n'
  );
}

export function report(label = week) {
  return `# 주간 보고서 ${label}

## 지난달 요약 (2026-12)

<!-- 월간 요약: 2027-01 -->

지난달 후보 없음.

실행 시작: 2027-01-09T20:00:07.000000+09:00

<!-- 보고서 월: 2027-01 -->

## ① 경고

- 경고: ${opaque}

## ② 요약

- 이번 주 선별 신호 1건, 상위 후보 1개.
- 원문 미수집 0건, 사람 조사 대기 9건.
- 인용 불일치 1건, 근거 미확인 2건; 경고 1건, 분석 호출 7회.

## ③ 상위 후보

합계는 정렬용이며 사람의 판단을 대신하지 않습니다.

1. [Paper Trail](../candidates/paper-trail.md) — 1인 실행 2/5 · 수익 1/5 · 인수 매력 1/5 (합계 4) — 가치제안: ${opaque} — 확인중 — 이번 주

## ④ 새로 선별된 신호

### bcg — Business paper

- 항목 ID: 12
- 신호 코드: D1, D4
- 인용: ${opaque}
- URL: <${uri}>
- 캡처: 전문(http_html)

## ⑤ 원문 미수집

${opaque}

## ⑥ 사람 조사 대기

${opaque}

## ⑦ 수집 상태

${opaque}

분석 호출 수: 7회
`;
}
export function fixture(t: TestContext) {
  const root = mkdtempSync(join(tmpdir(), 'business finder-'));
  t.after(() => rmSync(root, { recursive: true, force: true }));
  for (const sub of ['candidates', 'reports', 'data', 'bin', 'storage']) mkdirSync(join(root, sub));
  const candidate = join(root, 'candidates', id + '.md');
  const summary = join(root, 'reports', week + '.md');
  writeFileSync(candidate, card());
  writeFileSync(summary, report());
  return { root, candidate, summary };
}
