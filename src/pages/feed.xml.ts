import type { APIRoute } from 'astro';
import { reports, href, issueCopy, reportHref, weekLabel } from '../lib/library';
const escape = (v: string) =>
  v.replaceAll('&', '&amp;').replaceAll('<', '&lt;').replaceAll('>', '&gt;').replaceAll('"', '&quot;');
export const GET: APIRoute = ({ site }) => {
  const items = reports.map((r) => {
    const url = new URL(reportHref(r.week), site);
    const { title, lead } = issueCopy(r);
    return `<item>
      <title>${weekLabel(r.week)} · ${escape(title)}</title>
      <link>${url}</link>
      <guid isPermaLink="true">${url}</guid>
      <pubDate>${new Date(r.date).toUTCString()}</pubDate>
      <description>${escape(lead)}</description>
    </item>`;
  });
  return new Response(
    `<?xml version="1.0" encoding="UTF-8"?>
    <rss version="2.0" xmlns:atom="http://www.w3.org/2005/Atom">
      <channel>
        <title>Business Finder · 주간 보고서</title>
        <link>${new URL(href('reports/'), site)}</link>
        <atom:link href="${new URL(href('feed.xml'), site)}" rel="self" type="application/rss+xml"/>
        <description>글로벌 리포트에서 발굴한 1인 창업 아이디어와 주간 보고서</description>
        <language>ko-KR</language>
        ${items.join('\n')}
      </channel>
    </rss>`,
    { headers: { 'Content-Type': 'application/rss+xml; charset=utf-8' } },
  );
};
