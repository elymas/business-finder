import snapshot from '../../data/public.json';
import { editorial, type Category, type Editorial } from '../data/editorial';
import { issues } from '../data/issues';
import translations from '../data/translations.json';
import { parseDataset, publishers, themes, total, type Card, type Source, type Report } from './schema';

export const base = import.meta.env.BASE_URL.replace(/\/$/, '');
export const href = (path = '') => `${base}/${path.replace(/^\//, '')}`;
export const ideaHref = (slug: string) => href(`ideas/${slug}/`);
export const reportHref = (week: string) => href(`reports/${week}/`);
export const weekLabel = (week: string) => `${week.slice(0, 4)}년 ${Number(week.slice(-2))}주차`;
export const printDate = (date: string) => date.replaceAll('-', '.');
export const firmName = (s: Source) => publishers[s.firm][0];
export const translated = (s: Source) =>
  Object.hasOwn(translations, s.title) ? (translations as Record<string, string>)[s.title] : s.title;

const data = parseDataset(snapshot);
export const reports = [...data.reports].sort((a, b) => b.week.localeCompare(a.week));
export const latest = reports[0];
const weeksByUrl = new Map<string, Set<string>>();
for (const r of reports)
  for (const s of r.signals) {
    if (!s.url) continue;
    const weeks = weeksByUrl.get(s.url) ?? new Set<string>();
    weeks.add(r.week);
    weeksByUrl.set(s.url, weeks);
  }

const categoryRules: Array<[Category, RegExp]> = [
  ['금융·회계', /금융|회계|세무|보험|예금|은행|재무|채무|전표/],
  ['영업·마케팅', /영업|마케팅|브랜드|광고|캠페인|견적|제안서/],
  ['건설·에너지', /공정표|건설|전력|에너지|데이터센터|배터리|발전소/],
  ['제조·물류', /생산|조달|재고|납품|공장|물류|제조|로봇|공정|창고|공급망/],
  ['고객 서비스', /콜센터|청구|고객 지원|고객 서비스|상담|민원|환불/],
  ['AI·IT', /AI|IT|인공지능|소프트웨어|에이전트|개발|코드|서버|앱|보안/],
];
const defaultArt: Record<Category, string> = {
  '금융·회계': 'ap-ar-ops-agent',
  '영업·마케팅': 'campaign-localization-workflow-ai',
  'AI·IT': 'agent-telemetry-review',
  '제조·물류': 'safety-stock-drift-watch',
  '건설·에너지': 'ai-site-scheduling',
  '고객 서비스': 'call-center-ai-metrics',
  기타: 'sea-ai-pilot-value-check',
};
function autoCopy(c: Card): Editorial {
  const terms = `${c.buyer ?? ''} ${c.scope} ${c.name}`;
  const category = categoryRules.find(([, re]) => re.test(terms))?.[0] ?? '기타';
  return {
    title: c.name,
    category,
    summary: c.scope,
    context: '',
    experiment: `${c.buyer ? c.buyer + '에게' : '실무자에게'} 최근 처리한 사례 한 건을 처음부터 설명해 달라고 요청하세요. 가장 오래 기다린 단계와 그때 사용한 자료를 확인하고, 이 과정을 한 장의 표로 줄여 다시 보여주세요.`,
  };
}

function present(card: Card) {
  const curated = Object.hasOwn(editorial, card.slug) ? editorial[card.slug] : undefined;
  const copy = curated ?? autoCopy(card);
  const index = latest.top.picks.findIndex((p) => p.slug === card.slug);
  const art = curated ? card.slug : defaultArt[copy.category];
  const weeks = [
    ...new Set(card.sources.flatMap((s) => (s.url ? [...(weeksByUrl.get(s.url) ?? [])] : []))),
  ]
    .sort()
    .reverse();
  return {
    ...card,
    ...copy,
    weeks,
    art: href(`art/${art}.webp`),
    rank: index === -1 ? null : index + 1,
    total: total(card.scores),
    curated: Boolean(curated),
    keywords: [
      card.name,
      copy.title,
      copy.category,
      copy.summary,
      card.buyer,
      card.scope,
      ...card.sources.flatMap((s) => [
        firmName(s),
        s.title,
        translated(s),
        ...s.codes.map((c) => themes[c]),
      ]),
    ].join(' '),
  };
}
export type Idea = ReturnType<typeof present>;
export const ideas = data.cards
  .map(present)
  .sort(
    (a, b) =>
      (a.rank ?? Infinity) - (b.rank ?? Infinity) ||
      b.total - a.total ||
      b.scores[0] - a.scores[0] ||
      a.slug.localeCompare(b.slug),
  );
export const bySlug = new Map(ideas.map((i) => [i.slug, i]));
export const forSource = new Map<string, Idea[]>();
for (const item of ideas)
  for (const source of item.sources) {
    if (!source.url) continue;
    const related = forSource.get(source.url) ?? [];
    if (!related.includes(item)) related.push(item);
    forSource.set(source.url, related);
  }
export function relatedReports(item: Idea) {
  return reports.filter(
    (r) =>
      r.top.picks.some((p) => p.slug === item.slug) ||
      r.top.ties.includes(item.slug) ||
      item.weeks.includes(r.week),
  );
}
export function issueCopy(r: Report) {
  const existing = issues[r.week];
  const matches = (entry: Report | undefined) =>
    entry &&
    existing &&
    entry.top.picks.length === existing.ranked.length &&
    entry.top.picks.every((pick, i) => existing.ranked[i] === pick.slug + ' ' + pick.scores.join(''));
  const previous = reports[reports.findIndex((report) => report.week === r.week) + 1];
  if (matches(r) && (!existing.comparePrevious || matches(previous))) return existing;
  const names = r.top.picks.slice(0, 2).map((p) => bySlug.get(p.slug)!.title);
  const firms = [...new Set(r.signals.map(firmName))];
  const headline = names.length ? names.join(' · ') : weekLabel(r.week) + ' 시장 동향';
  const dominant = Object.entries(themes)
    .map(([id, name]) => ({
      name,
      count: r.signals.filter((s) => s.codes.some((c) => c === id)).length,
    }))
    .sort((a, b) => b.count - a.count)[0];
  const count = r.signals.length;
  const lead = count
    ? firms.join(', ') +
      '에서 선별한 자료 ' +
      count +
      '건을 살펴봤습니다.' +
      (dominant.count
        ? ' 이 중 ' + dominant.count + '건은 ‘' + dominant.name + '’와 관련이 있습니다.'
        : '')
    : '이번 주에 새로 선별된 자료가 없습니다. 이전에 소개한 아이디어에서 검증하고 싶은 가설을 살펴보세요.';
  const related = ideas.filter((i) => i.weeks.includes(r.week));
  const takeaway = related.length
    ? '이 자료와 연결된 아이디어는 ' +
      related.length +
      '개입니다. ‘' +
      related[0].title +
      '’부터 읽어보세요. ' +
      related[0].experiment
    : names.length
      ? '상위 후보 중 만나볼 수 있는 고객이 있는지 살펴보세요. 각 카드에서 구체적인 업무 범위와 인터뷰 질문을 확인할 수 있습니다.'
      : '이번 주에는 상위 후보가 없습니다. 아이디어 탐색에서 궁금한 분야를 골라보세요.';
  return { title: headline, lead, takeaway };
}
