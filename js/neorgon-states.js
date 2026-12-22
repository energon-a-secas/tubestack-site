/* ══════════════════════════════════════════════════════════════
   Neorgon States Kit: states.js (ES module)
   Canonical source: packages/neorgon-ui/states/
   Vendored per site as js/neorgon-states.js. Do not edit copies.

   A blank panel, an empty list and a zero all look like an answer. This says
   which one the visitor is looking at: still working, failed, or truly empty.

     const status = createStatus(document.getElementById('status'), { region: list })
     await status.run(() => loadCatalog(), { label: 'Loading the catalog' })

   run() shows the label only if the work outlasts `delay`, so a fast load never
   flashes; offers another try when it fails; and ignores a slow answer that a
   newer run() has replaced.
   ══════════════════════════════════════════════════════════════ */

const WORDS = {
  en: { loading: 'Loading', slow: 'This is taking longer than usual.', failed: 'This could not be loaded', check: 'Check the connection and try again.', retry: 'Try again' },
  es: { loading: 'Cargando', slow: 'Está tardando más de lo normal.', failed: 'No se pudo cargar', check: 'Revisa la conexión e inténtalo de nuevo.', retry: 'Reintentar' },
};
const words = () => WORDS[/^es(?:-|$)/i.test(document.documentElement.lang || '') ? 'es' : 'en'];

/**
 * @param {HTMLElement} host    Next to the content it speaks for. Empty, or holding the first label.
 * @param {object} [options]
 * @param {HTMLElement} [options.region]  The content itself: aria-busy while working. Never hidden or emptied here.
 * @param {number} [options.delay=250]    How long work may run before anything shows.
 * @param {number} [options.slow=8000]    When to admit it is slow.
 */
export function createStatus(host, { region = null, delay = 250, slow = 8000 } = {}) {
  let timers = [];
  let turn = 0;
  host.classList.add('neo-status');
  host.setAttribute('role', 'status'); // polite; a failure is read out too, without cutting the reader off
  // A label written in the HTML shows before any script has run. Keep it up.
  host.hidden = !host.childElementCount;

  const stop = () => { timers.forEach(clearTimeout); timers = []; };
  const busy = (on) => { if (region) region.setAttribute('aria-busy', String(on)); };

  function paint(state, title, note = '', actions = []) {
    host.dataset.state = state;
    host.replaceChildren();
    const mark = document.createElement('span');
    mark.className = 'neo-status__mark';
    mark.setAttribute('aria-hidden', 'true');
    const text = document.createElement('span');
    text.className = 'neo-status__text';
    const strong = document.createElement('span');
    strong.className = 'neo-status__title';
    strong.textContent = title;
    text.append(strong);
    if (note) {
      const small = document.createElement('span');
      small.className = 'neo-status__note';
      small.textContent = note;
      text.append(small);
    }
    host.append(mark, text);
    if (actions.length) {
      const row = document.createElement('span');
      row.className = 'neo-status__actions';
      for (const { label, onClick } of actions) {
        const b = document.createElement('button');
        b.type = 'button';
        b.textContent = label;
        b.addEventListener('click', onClick);
        row.append(b);
      }
      host.append(row);
    }
    host.hidden = false;
  }

  const api = {
    /** Say what is being waited for: "Loading the Santiago metro", not "Please wait". */
    loading(label = words().loading) {
      stop();
      busy(true);
      if (!host.childElementCount) host.hidden = true;
      timers.push(setTimeout(() => paint('loading', `${label}…`), delay));
      timers.push(setTimeout(() => paint('loading', `${label}…`, words().slow), slow));
    },
    /** Name what failed. `retry` is what the button runs; extra actions are fallbacks. */
    failed(title = words().failed, { note = words().check, retry = null, actions = [] } = {}) {
      stop();
      busy(false);
      paint('failed', title, note, [...(retry ? [{ label: words().retry, onClick: retry }] : []), ...actions]);
    },
    /** Only once the answer has arrived and there is nothing in it. */
    empty(title, { note = '', actions = [] } = {}) {
      stop();
      busy(false);
      paint('empty', title, note, actions);
    },
    clear() {
      stop();
      busy(false);
      host.hidden = true;
      host.replaceChildren();
      delete host.dataset.state;
    },
    /** Resolves to the task's value, or undefined when it failed or was replaced. */
    async run(task, { label, failed, note, actions } = {}) {
      const mine = ++turn;
      api.loading(label);
      try {
        const value = await task();
        if (mine !== turn) return undefined;
        api.clear();
        return value;
      } catch (error) {
        if (mine !== turn) return undefined;
        console.error(error);
        api.failed(failed, { note, actions, retry: () => api.run(task, { label, failed, note, actions }) });
        return undefined;
      }
    },
  };
  return api;
}
