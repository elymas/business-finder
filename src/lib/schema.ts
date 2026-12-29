import { z } from 'zod';

// Only these public publishers may be linked from either type of source file.
export const publishers = {
  mckinsey: ['McKinsey', 'www.mckinsey.com'],
  bcg: ['BCG', 'www.bcg.com'],
  pwc_global: ['PwC', 'www.pwc.com'],
  samil_pwc: ['삼일PwC', 'www.pwc.com'],
  strategyand: ['Strategy&', 'www.strategyand.pwc.com'],
  deloitte_us: ['Deloitte', 'www.deloitte.com'],
  deloitte_kr: ['딜로이트 코리아', 'www.deloitte.com'],
  accenture: ['Accenture', 'www.accenture.com'],
  capgemini: ['Capgemini', 'www.capgemini.com'],
} as const;
export type Firm = keyof typeof publishers;

export const themes = {
  D1: '가치사슬 변화',
  D2: '규제·정책 변화',
  D3: '기술 비용 변화',
  D4: '기업의 대응 한계',
  D5: '공급·인력 부족',
} as const;

// A new key is private by default. Never allow HTML, embedded URLs or contact
// details into free text. Do not echo rejected input into CI or launchd logs.
const sensitive =
  /[\p{Cc}\p{Cf}<>@]|(?:https?|file|data|javascript):|www\.|(?:\/Users\/|\/home\/|~\/)|(?:[A-Z]:\\)|(?:\+?82[\s.-]?)?0?1[016789][\s.-]?\d{3,4}[\s.-]?\d{4}|(?:gh[pousr]_|github_pat_|sk-(?:ant-)?[a-zA-Z0-9_-]{8})|(?:password|api[_ -]?key|bearer|secret|access[_ -]?token)\s*[:= ]|(?:메모(?!리)|인터뷰 기록|창업자 접근성|비공개|가격 가설|외부에 제시하지|bf:human|근거 ID|SHA256)/iu;
const field = (limit: number) =>
  z
    .string()
    .min(1)
    .max(limit)
    .refine(
      (s) =>
        s === s.trim() &&
        !sensitive.test(s) &&
        !/(?:[$₩]\s*\d|\d[\d,.]*\s*(?:만\s*)?원(?:씩|\/|$|\s))/.test(s),
      '공개 텍스트 검사를 통과하지 못했습니다.',
    );
export const slug = z
  .string()
  .min(1)
  .max(160)
  .regex(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
export const isoWeek = z
  .string()
  .regex(/^\d{4}-W(?:0[1-9]|[1-4]\d|5[0-3])$/)
  .refine((value) => {
    if (!value.endsWith('W53')) return true;
    const year = Number(value.slice(0, 4));
    const start = new Date(Date.UTC(year, 0, 1)).getUTCDay();
    return start === 4 || (start === 3 && new Date(Date.UTC(year, 1, 29)).getUTCMonth() === 1);
  });
const rating = z.int().min(1).max(5);
const scores = z.tuple([rating, rating, rating]);
const firm = z.enum(Object.keys(publishers) as [Firm, ...Firm[]]);
const code = z.enum(['D1', 'D2', 'D3', 'D4', 'D5']);
const source = z
  .strictObject({
    firm,
    title: field(400),
    url: z.string().max(2048).nullable(),
    codes: z.array(code).max(5),
    coverage: z.enum(['전문', '미리보기', '요약', '미상']),
  })
  .refine(({ url, firm }) => {
    if (url === null) return true;
    try {
      const link = new URL(url);
      return (
        link.protocol === 'https:' &&
        link.host === publishers[firm][1] &&
        !link.username &&
        !link.password &&
        link.origin + link.pathname === url &&
        !sensitive.test(decodeURIComponent(link.pathname)) &&
        !/[\s\\<>"']/.test(url)
      );
    } catch {
      return false;
    }
  }, '출처 주소를 확인하세요.');

export const checkNames = [
  '사업에 별도의 인허가가 필요한가?',
  '혼자 120시간 안에 첫 버전을 만들 수 있는가?',
  '예산을 집행할 담당자를 특정할 수 있는가?',
  '고객의 개인정보를 외부로 옮기지 않고 쓸 수 있는가?',
] as const;
const verdict = z.enum(['모름', '통과', '해당']);
const checkResults = z.tuple([verdict, verdict, verdict, z.enum(['모름', '통과', '해당', '설치형'])]);
const question = field(500);
const card = z.strictObject({
  slug,
  name: field(140),
  scope: field(400),
  // Preserve the difference between the buyer hypothesis and confirmed report metadata.
  buyer: field(140).nullable(),
  offer: field(360),
  benefit: field(360),
  checks: checkResults,
  scores,
  questions: z.tuple([question, question, question]),
  sources: z.array(source).min(1),
});
const ranked = z.strictObject({ slug, scores });
const selection = z
  .strictObject({
    picks: z.array(ranked).max(5),
    ties: z.array(slug),
  })
  .refine(({ picks, ties }) => {
    const ids = [...picks.map((p) => p.slug), ...ties];
    return (
      new Set(ids).size === ids.length &&
      (!ties.length || picks.length === 5) &&
      picks.every((pick, i) => !i || total(pick.scores) <= total(picks[i - 1].scores))
    );
  }, '후보의 순서와 중복 여부를 확인하세요.');
const count = z.int().nonnegative();
const report = z.strictObject({
  week: isoWeek,
  date: z.iso.date(),
  top: selection,
  previousMonth: z
    .strictObject({ month: z.string().regex(/^\d{4}-(0[1-9]|1[0-2])$/), top: selection })
    .nullable(),
  signals: z.array(source),
  review: z.strictObject({
    missing: count,
    pending: count,
    mismatched: count,
    unverified: count,
    warnings: count,
  }),
});
export const dataset = z
  .strictObject({
    version: z.literal(1),
    cards: z.array(card),
    reports: z.array(report).min(1),
  })
  .superRefine(({ cards, reports }, ctx) => {
    const slugs = new Set(cards.map((c) => c.slug));
    if (slugs.size !== cards.length) ctx.addIssue({ code: 'custom', message: '중복 카드' });
    if (new Set(reports.map((r) => r.week)).size !== reports.length)
      ctx.addIssue({ code: 'custom', message: '중복 주차' });
    for (const r of reports) {
      for (const list of [r.top, r.previousMonth?.top]) {
        if (list && [...list.picks.map((p) => p.slug), ...list.ties].some((s) => !slugs.has(s)))
          ctx.addIssue({ code: 'custom', message: `${r.week} 보고서의 카드 연결 실패` });
      }
    }
  });

export type Dataset = z.infer<typeof dataset>;
export type Card = z.infer<typeof card>;
export type Report = z.infer<typeof report>;
export type Source = z.infer<typeof source>;
export type Scores = z.infer<typeof scores>;
export type Selection = z.infer<typeof selection>;
export function total(scores: Scores) {
  return scores[0] + scores[1] + scores[2];
}

export function parseDataset(value: unknown): Dataset {
  const parsed = dataset.safeParse(value);
  if (!parsed.success) {
    // Give a maintainer useful paths but never the rejected contents.
    const paths = parsed.error.issues.map((issue) => issue.path.join('.') || '참조 관계').slice(0, 10);
    throw new Error(`공개 데이터 검증 실패 (${paths.join(', ')})`);
  }
  return parsed.data;
}
