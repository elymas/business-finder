import { readFileSync } from 'node:fs';
import { test, expect, type Page } from '@playwright/test';
import { AxeBuilder } from '@axe-core/playwright';
import { parseDataset } from '../src/lib/schema';

const data = parseDataset(JSON.parse(readFileSync('data/public.json', 'utf8')));
const latest = data.reports.at(-1)!;
const issue = 'reports/' + latest.week + '/';
const example = 'fincontent-review-queue';
const detail = 'ideas/' + example + '/';
const first = data.cards.find((c) => c.slug === example)!;
const screens = ['', detail, 'reports/', issue, 'about/', 'saved/'];

async function open(page: Page, path = '') {
  const res = await page.goto('./' + path);
  // Firefox reports HTTP 304 when following a link to a cached page.
  expect(res?.ok() || res?.status() === 304).toBeTruthy();
  await page.evaluate(() => document.fonts.ready);
}

test('search, sort, show more, switch views and clear without losing the query on return', async ({
  page,
}) => {
  await open(page);
  const rows = page.locator('#results article:visible');
  const search = page.getByRole('searchbox', { name: '아이디어 검색' });
  await expect(rows).toHaveCount(9);
  await expect(page.locator('[data-results]')).toHaveText(String(data.cards.length));
  await page.getByRole('button', { name: '더 보기' }).click();
  await expect(rows).toHaveCount(18);
  await expect(rows.nth(9).getByRole('link')).toBeFocused();
  await page.getByRole('button', { name: '목록 보기' }).click();
  await page.getByLabel('정렬 순서').selectOption('solo');
  await expect(rows).toHaveCount(9);
  const scores = await rows.evaluateAll((items) =>
    items.map((el) => Number(el.getAttribute('data-score')![0])),
  );
  expect(scores).toEqual(scores.slice().sort((a, b) => b - a));
  await page.locator('[data-filter="금융·회계"]').click();
  await search.fill('금융 리스크·법무');
  await expect(page.locator(`article[data-id="${example}"]`)).toBeVisible();
  const filtered = page.url();
  await page.reload();
  await expect(page.locator('#results')).toHaveClass(/list/);
  await expect(page.locator('#order')).toHaveValue('solo');
  await expect(search).toHaveValue('금융 리스크·법무');
  await page.locator(`article[data-id="${example}"] h3 a`).click();
  await expect(page.locator('.questions li')).toHaveCount(3);
  await page.locator('a[data-back]').click();
  await expect(page).toHaveURL(filtered);
  await search.fill('doesnotexist999');
  await expect(page.locator('#empty-results')).toBeVisible();
  await expect(page.getByRole('status').filter({ hasText: '결과 0개' })).toHaveCount(1);
  await page.getByRole('button', { name: '검색과 필터 초기화' }).click();
  await expect(search).toHaveValue('');
  await expect(rows).toHaveCount(9);
  await expect(page.locator('[data-filter=""]')).toHaveAttribute('aria-pressed', 'true');
  if (latest.top.picks.length) {
    await page.locator('[data-filter=weekly]').click();
    await expect(rows).toHaveCount(latest.top.picks.length);
  }
});

test('saved ideas can be compared, reopened and removed', async ({ page }) => {
  await open(page);
  const cards = page.locator('#results article:visible');
  for (const i of [0, 1]) await cards.nth(i).locator('button').click();
  await expect(page.locator('.saved-link [data-count]')).toHaveText('2');
  await page.locator('.saved-link').click();
  await page.reload();
  await expect(page.locator('#saved-items article:visible')).toHaveCount(2);
  await page.getByRole('button', { name: '비교하기' }).click();
  await expect(page.locator('table')).toBeVisible();
  await expect(page.locator('thead th:visible')).toHaveCount(3);
  await expect(page.getByRole('rowheader', { name: '첫 실험' })).toBeVisible();
  await page.getByRole('button', { name: '카드 보기' }).click();
  for (const left of [1, 0]) {
    await page.locator('#saved-items article:visible').first().locator('button').click();
    await expect(page.locator('h1 [data-count]')).toHaveText(String(left));
    await expect(page.locator('#compare')).toBeHidden();
  }
  await expect(page.locator('#saved-empty')).toBeVisible();
});
test('readers can browse the ideas based on this issue’s sources independently of the top five', async ({
  page,
}) => {
  const report = [...data.reports]
    .reverse()
    .find((r) =>
      r.signals.some((s) => s.url && data.cards.some((c) => c.sources.some((src) => src.url === s.url))),
    )!;
  const related = data.cards.filter((c) =>
    c.sources.some((src) => src.url && report.signals.some((s) => s.url === src.url)),
  );
  await open(page, 'reports/' + report.week + '/');
  await page.locator('#signals a[href*="?source="]').click();
  await expect(page.locator('#source-week')).toBeVisible();
  await expect(page.locator('[data-results]')).toHaveText(String(related.length));
  await page.reload();
  const sample = page.locator('#results article:visible').first();
  expect(related.map((c) => c.slug)).toContain(await sample.getAttribute('data-id'));
  await page.getByRole('button', { name: '자료 주차 필터 해제' }).click();
  await expect(page.locator('[data-results]')).toHaveText(String(data.cards.length));
  await page.getByLabel('정렬 순서').selectOption('recent');
  await expect(sample).toHaveAttribute('data-weeks', new RegExp('^' + report.week));
});

test('when clipboard is unavailable a dialog provides the three questions and the canonical link', async ({
  page,
  baseURL,
}) => {
  await page.addInitScript(() => Object.defineProperty(navigator, 'clipboard', { value: undefined }));
  await open(page, detail);
  await page.getByRole('link', { name: '인터뷰 질문' }).click();
  await page.getByRole('button', { name: '질문 복사' }).click();
  const field = page.getByRole('textbox', { name: '복사할 내용' });
  await expect(field).toBeFocused();
  await expect(field).toHaveValue(first.questions.map((q, i) => `${i + 1}. ${q}`).join('\n\n'));
  await page.keyboard.press('Escape');
  await expect(page.getByRole('dialog')).toBeHidden();
  await page.getByRole('button', { name: '링크 복사' }).click();
  await expect(field).toHaveValue(new URL(detail, baseURL).href);
  await page.getByRole('button', { name: '닫기' }).click();
});

test('weekly selection, publication metadata, sources, links and historical issues stay distinct', async ({
  page,
}) => {
  await open(page);
  await page.getByRole('link', { name: '주간 보고서 읽기' }).click();
  await expect(page).toHaveURL(new RegExp(issue + '$'));
  await expect(page.locator('.issue-header time')).toHaveAttribute('datetime', latest.date);
  await expect(page.locator('#picks ol:not(.monthly)>li')).toHaveCount(latest.top.picks.length);
  await expect(page.locator('.sources li:visible')).toHaveCount(latest.signals.length);
  await page.locator('nav[aria-label="메인 메뉴"]').getByRole('link', { name: '주간 보고서' }).click();
  await expect(page.locator('.archive li')).toHaveCount(data.reports.length);
  // A rerun can legitimately change the counts of any archived issue.
  const sample = [...data.reports]
    .reverse()
    .find(
      (r) =>
        r.top.picks.length &&
        new Set(r.signals.map((s) => s.firm)).size > 1 &&
        new Set(r.signals.flatMap((s) => s.codes)).size > 1,
    )!;
  await open(page, 'reports/' + sample.week + '/');
  const publishers = Array.from(new Set(sample.signals.map((s) => s.firm)));
  const codes = Array.from(new Set(sample.signals.flatMap((s) => s.codes)));
  const visible = page.locator('.sources li:visible');
  const filter = (id: string) => page.locator('[data-publisher="' + id + '"]');
  for (const id of publishers) {
    await filter(id).click();
    await expect(visible).toHaveCount(sample.signals.filter((s) => s.firm === id).length);
  }
  const [firstCode, secondCode] = codes;
  const matching = sample.signals.filter((s) => s.codes.includes(firstCode));
  await page.locator('[data-trend="' + firstCode + '"]').click();
  await expect(page.locator('#source-theme')).toHaveValue(firstCode);
  await expect(visible).toHaveCount(matching.length);
  await filter(matching[0].firm).click();
  await expect(visible).toHaveCount(matching.filter((s) => s.firm === matching[0].firm).length);
  await page.locator('#source-theme').selectOption(secondCode);
  const selected = sample.signals.filter((s) => s.codes.includes(secondCode));
  await expect(visible).toHaveCount(selected.length);
  for (const id of publishers) {
    if (selected.some((s) => s.firm === id)) await expect(filter(id)).toBeEnabled();
    else await expect(filter(id)).toBeDisabled();
  }
  await page.locator('#source-theme').selectOption('');
  await expect(visible).toHaveCount(sample.signals.length);
  await expect(page.locator('#quality')).toContainText('인용 불일치');
  await page.locator('.ranks a').first().click();
  await expect(page.locator('.idea-lead')).toBeVisible();
  await open(page, 'reports/2026-W50/');
  await expect(page.locator('.sources small').filter({ hasText: '찾을 수 없습니다' })).toHaveCount(1);
});

test('page remains readable and navigable without scripting', async ({ browser, baseURL }) => {
  const page = await browser.newPage({ javaScriptEnabled: false, baseURL });
  try {
    await page.goto('./');
    await expect(page.locator('#results article:visible')).toHaveCount(data.cards.length);
    await expect(page.locator('.enhanced:visible')).toHaveCount(0);
    await page.locator('article h3 a').first().click();
    await expect(page.locator('#interview li')).toHaveCount(3);
    await expect(page.locator('#sources')).toBeVisible();
    await page.goto('./' + issue);
    await expect(page.locator('.sources li')).toHaveCount(latest.signals.length);
  } finally {
    await page.close();
  }
});

test('keyboard navigation and search shortcuts', async ({ page, browserName }) => {
  test.skip(browserName === 'webkit', 'Mobile WebKit uses touch by default');
  await open(page);
  await page.keyboard.press('Tab');
  await expect(page.locator('.skip')).toBeFocused();
  await page.keyboard.press('Enter');
  await expect(page).toHaveURL(/#content$/);
  await page.keyboard.press('/');
  await expect(page.locator('#query')).toBeFocused();
  await page.keyboard.type('mckinsey');
  await expect(page.locator('#query')).toHaveValue('mckinsey');
  await page.keyboard.press('Escape');
  await expect(page.locator('#query')).toHaveValue('');
});

test('responsive pages keep the full document inside the viewport and load images', async ({
  page,
  browserName,
}) => {
  const issues: string[] = [];
  page.on('pageerror', (e) => issues.push(e.message));
  for (const path of screens) {
    await open(page, path);
    for (const width of browserName === 'chromium'
      ? [320, 375, 540, 768, 1024, 1440, 1920]
      : [page.viewportSize()!.width]) {
      await page.setViewportSize({ width, height: 880 });
      const overflow = await page.evaluate(() => document.documentElement.scrollWidth - innerWidth);
      expect.soft(overflow, `${path} at ${width}px`).toBeLessThanOrEqual(1);
    }
    const failed = await page.evaluate(async () => {
      const images = Array.from(document.images).filter((im) => im.offsetWidth > 0);
      await Promise.allSettled(
        images.map((im) => {
          im.loading = 'eager';
          return im.decode();
        }),
      );
      return images.filter((im) => !im.naturalWidth).map((im) => im.src);
    });
    expect(failed).toEqual([]);
  }
  expect(issues).toEqual([]);
});

test('WCAG A and AA checks across page templates and comparison view', async ({ page, browserName }) => {
  test.skip(browserName !== 'chromium', 'Scan once per run');
  test.setTimeout(90000);
  for (const path of [...screens, 'compare']) {
    if (path === 'compare') {
      await page.evaluate(
        (ids) => localStorage.setItem('bfinder:saved:v1', JSON.stringify(ids)),
        data.cards.slice(0, 2).map((c) => c.slug),
      );
      await page.reload();
      await page.locator('#compare').click();
    } else await open(page, path);
    const result = await new AxeBuilder({ page })
      .withTags(['wcag2a', 'wcag2aa', 'wcag21a', 'wcag21aa', 'best-practice'])
      .analyze();
    expect
      .soft(
        result.violations.map((v) => [v.id, v.nodes[0]?.target, v.nodes[0]?.failureSummary]),
        path || 'home',
      )
      .toEqual([]);
  }
});
