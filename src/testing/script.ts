/** How the fake script behaves. */
export interface FakeScriptOptions {
  /** Whether each widget solves as soon as it renders: true unless set. Otherwise, solve it with `fakeWidget`. */
  readonly autoSolve?: boolean
}

/**
 * A fake of Turnstile's script, for a browser test: `window.turnstile` renders widgets that hand out tokens the fake
 * siteverify passes for the page's hostname and the widget's action. `window.turnstileFake` drives them and lists what
 * each widget was rendered with. An action taken while no widget is on the page applies to the next one.
 */
export const fakeScript = (options: FakeScriptOptions = {}) => `(() => {
  const autoSolve = ${String(options.autoSolve ?? true)};
  const widgets = new Map();
  const renders = [];
  let count = 0;
  // An action on no widget waits for the next one, which a test may drive before it has rendered.
  const pending = [];
  const act = (id, action) => {
    const key = id ?? [...widgets.keys()].at(-1);
    if (key === undefined) pending.push(action);
    else action(widgets.get(key));
  };
  const tokenFor = (options) =>
    ["turnstile-test", options.action ?? "", location.hostname, crypto.randomUUID()].join(":");
  const fake = {
    renders,
    live: () => [...widgets.keys()],
    solve: (id) => act(id, (options) => options?.callback?.(tokenFor(options))),
    issue: (token, id) => act(id, (options) => options?.callback?.(token)),
    expire: (id) => act(id, (options) => options?.["expired-callback"]?.()),
    fail: (id) => act(id, (options) => options?.["error-callback"]?.("300030")),
  };
  window.turnstileFake = fake;
  window.turnstile = {
    render(element, options) {
      const id = "turnstile-fake-" + ++count;
      widgets.set(id, options);
      const { callback, ...shown } = options;
      renders.push({ id, ...Object.fromEntries(Object.entries(shown).filter(([, value]) => typeof value !== "function")) });
      element.setAttribute("data-turnstile-fake", id);
      element.textContent = "Turnstile (fake)";
      const queued = pending.splice(0);
      setTimeout(() => {
        if (!widgets.has(id)) return;
        if (queued.length === 0 && autoSolve) fake.solve(id);
        for (const action of queued) action(widgets.get(id));
      }, 0);
      return id;
    },
    remove(id) { widgets.delete(id); },
    reset() {},
    getResponse() {},
  };
})();`
