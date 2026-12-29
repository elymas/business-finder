const scope = 'bfinder:saved:v1';
let memory = new Set<string>();
let available = true;

export function saved() {
  if (!available) return memory;
  try {
    const raw: unknown = JSON.parse(localStorage.getItem(scope) ?? '[]');
    const current = new Set(document.querySelector<HTMLElement>('[data-ids]')?.dataset.ids?.split(' '));
    memory = new Set(
      Array.isArray(raw) ? raw.filter((v) => typeof v === 'string' && current.has(v)) : [],
    );
  } catch {
    available = false;
  }
  return memory;
}

let toastId = 0;
export function toast(message: string) {
  const box = document.querySelector<HTMLElement>('.toast')!;
  box.querySelector('span')!.textContent = message;
  box.classList.add('visible');
  clearTimeout(toastId);
  toastId = window.setTimeout(() => box.classList.remove('visible'), 2600);
}

function renderSaved() {
  const list = saved();
  document.querySelectorAll('[data-count]').forEach((el) => (el.textContent = String(list.size)));
  document.querySelectorAll<HTMLButtonElement>('[data-save]').forEach((el) => {
    const on = list.has(el.dataset.save!);
    const action = on ? '저장 해제' : '저장';
    el.setAttribute('aria-pressed', String(on));
    el.setAttribute('aria-label', el.dataset.name + ' ' + action);
    el.title = action;
    const text = el.querySelector('span');
    if (text) text.textContent = on ? '저장됨' : '저장';
  });
  document.dispatchEvent(new CustomEvent('bf:saved'));
}

async function copy(text: string, message: string) {
  try {
    await navigator.clipboard.writeText(text);
    toast(message);
  } catch {
    const dialog = document.querySelector<HTMLDialogElement>('.copy-dialog')!;
    const area = dialog.querySelector('textarea')!;
    area.value = text;
    dialog.showModal();
    area.focus();
    area.select();
  }
}

export function initCommon() {
  renderSaved();
  document.addEventListener('click', (e) => {
    if (!(e.target instanceof Element)) return;
    const el = e.target.closest<HTMLButtonElement>('[data-save]');
    if (el) {
      const list = saved();
      const id = el.dataset.save!;
      const on = !list.has(id);
      if (on) list.add(id);
      else list.delete(id);
      try {
        localStorage.setItem(scope, JSON.stringify([...list]));
      } catch {
        available = false;
      }
      renderSaved();
      toast(
        !available
          ? '저장 공간을 쓸 수 없어 이 페이지에서만 변경됩니다.'
          : on
            ? '저장함에 담았습니다.'
            : '저장함에서 뺐습니다.',
      );
    }
    const button = e.target.closest<HTMLButtonElement>('[data-copy]');
    if (button) {
      const id = button.dataset.copy!;
      const value =
        id === 'url'
          ? new URL(location.pathname, location.origin).href
          : document.getElementById(id)?.textContent?.trim();
      if (value) void copy(value, button.dataset.message ?? '링크를 복사했습니다.');
    }
  });
  addEventListener('pageshow', renderSaved);
  addEventListener('storage', (event) => {
    if (!event.key || event.key === scope) renderSaved();
  });
}
