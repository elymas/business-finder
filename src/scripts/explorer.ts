const normalize = (txt: string) =>
  txt
    .normalize('NFKC')
    .toLocaleLowerCase('ko')
    .replace(/[\s·\-_,./]/g, '');
export function explore() {
  const query = document.querySelector<HTMLInputElement>('#query')!;
  const order = document.querySelector<HTMLSelectElement>('#order')!;
  const results = document.getElementById('results')!;
  const views = [...document.querySelectorAll<HTMLButtonElement>('[data-view]')];
  const filters = [...document.querySelectorAll<HTMLButtonElement>('[data-filter]')];
  const number = document.querySelector<HTMLElement>('[data-results]')!;
  const status = document.getElementById('search-status')!;
  const empty = document.getElementById('empty-results')!;
  const more = document.getElementById('more')!;
  const sourceFilter = document.getElementById('source-week')!;
  const cards = [...results.querySelectorAll<HTMLElement>('article')].map((el) => {
    const scores = el.dataset.score!.split(',').map(Number);
    const total = scores.reduce((a, b) => a + b, 0);
    return {
      el,
      scores,
      total,
      weeks: el.dataset.weeks!.split(' '),
      keywords: normalize(el.dataset.keywords!),
      index: Number(el.dataset.index),
      title: el.querySelector('h3')!.textContent!.trim(),
    };
  });
  const params = new URLSearchParams(location.search);
  const requested = params.get('source');
  let week = requested && cards.some((c) => c.weeks.includes(requested)) ? requested : '';
  query.value = (params.get('q') ?? '').slice(0, 100);
  order.value = Array.from(order.options).some((o) => o.value === params.get('sort'))
    ? params.get('sort')!
    : 'weekly';
  let active = filters.find((f) => f.dataset.filter === params.get('category')) ?? filters[0];
  let list = params.get('view') === 'list';
  const chunk = 9;
  let limit = Math.min(
    Math.max(Number.parseInt(params.get('show') ?? '0', 10) || 0, chunk),
    Math.max(cards.length, chunk),
  );
  function render(focusNew = false) {
    const terms = query.value.trim().split(/\s+/).map(normalize).filter(Boolean);
    const cat = active.dataset.filter;
    sourceFilter.hidden = !week;
    if (week)
      sourceFilter.querySelector('span')!.textContent =
        `${week.slice(0, 4)}년 ${Number(week.slice(-2))}주차 자료와 연결된 아이디어`;
    for (const button of filters) button.setAttribute('aria-pressed', String(active === button));
    for (const v of views) v.setAttribute('aria-pressed', String((v.dataset.view === 'list') === list));
    results.classList.toggle('list', list);
    const mode = order.value,
      index = ['solo', 'revenue', 'acquisition'].indexOf(mode);
    const matches = cards
      .filter(
        (c) =>
          (!week || c.weeks.includes(week)) &&
          (!cat || (cat === 'weekly' ? c.el.dataset.pick : c.el.dataset.category === cat)) &&
          terms.every((term) => c.keywords.includes(term)),
      )
      .sort((a, b) => {
        if (mode === 'title') return a.title.localeCompare(b.title, 'ko');
        if (mode === 'recent') return b.weeks[0].localeCompare(a.weeks[0]) || a.index - b.index;
        if (mode === 'weekly') return a.index - b.index;
        return (
          (index >= 0 ? b.scores[index] - a.scores[index] : 0) || b.total - a.total || a.index - b.index
        );
      });
    const visible = matches.slice(0, limit);
    const firstNew = focusNew ? visible.find((c) => c.el.hidden) : null;
    const shown = new Set(visible);
    cards.forEach((c) => (c.el.hidden = !shown.has(c)));
    const reordered = document.createDocumentFragment();
    for (const c of visible) reordered.append(c.el);
    results.append(reordered);
    empty.hidden = !!matches.length;
    number.textContent = String(matches.length);
    status.textContent = `결과 ${matches.length}개 중 ${visible.length}개 표시`;
    more.parentElement!.hidden = limit >= matches.length;
    more.querySelector('span')!.textContent = `${visible.length} / ${matches.length}`;
    if (firstNew) firstNew.el.querySelector('a')?.focus({ preventScroll: true });
    const url = new URL(location.href);
    for (const [key, value] of Object.entries({
      q: query.value.trim(),
      source: week,
      category: cat,
      sort: mode === 'weekly' ? '' : mode,
      view: list ? 'list' : '',
      show: limit > chunk ? String(limit) : '',
    }))
      if (value) url.searchParams.set(key, value);
      else url.searchParams.delete(key);
    if (url.href !== location.href) history.replaceState(history.state, '', url);
  }
  function resetPage() {
    limit = chunk;
    render();
  }
  query.addEventListener('input', resetPage);
  order.addEventListener('change', resetPage);
  filters.forEach((f) =>
    f.addEventListener('click', () => {
      active = f;
      resetPage();
      f.scrollIntoView({ inline: 'nearest', block: 'nearest' });
    }),
  );
  views.forEach((v) =>
    v.addEventListener('click', () => {
      list = v.dataset.view === 'list';
      render();
    }),
  );
  more.addEventListener('click', () => {
    limit = Math.min(cards.length, limit + chunk);
    render(true);
  });
  sourceFilter.querySelector('button')!.addEventListener('click', () => {
    week = '';
    resetPage();
    query.focus();
  });
  document.getElementById('clear')!.addEventListener('click', () => {
    query.value = '';
    week = '';
    active = filters[0];
    active.parentElement!.scrollLeft = 0;
    query.focus();
    resetPage();
  });
  document.addEventListener('keydown', (e) => {
    if (e.isComposing || e.ctrlKey || e.metaKey || e.altKey || document.querySelector('dialog[open]'))
      return;
    if (
      e.key === '/' &&
      !(e.target instanceof HTMLInputElement || e.target instanceof HTMLSelectElement)
    ) {
      e.preventDefault();
      query.focus();
      query.select();
    }
    if (e.key === 'Escape' && document.activeElement === query) {
      e.preventDefault();
      if (query.value) {
        query.value = '';
        resetPage();
      } else query.blur();
    }
  });
  render();
  active.parentElement!.scrollLeft = active.offsetLeft - active.parentElement!.offsetLeft - 30;
}
