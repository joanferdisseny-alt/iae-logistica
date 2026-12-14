function hooks() {
  const slots = [], effects = []; let index = 0;
  const slot = initial => { const i = index++; if (!slots[i]) slots[i] = { value: typeof initial === 'function' ? initial() : initial }; return slots[i]; };
  const react = {
    useState: initial => { const h = slot(initial); return [h.value, value => { h.value = typeof value === 'function' ? value(h.value) : value; }]; },
    useRef: initial => slot(() => ({ current: initial })).value,
    useEffect: (fn, deps) => { const h = slot(null); if (!h.deps || deps.some((v, i) => v !== h.deps[i])) { h.deps = deps; effects.push(() => { h.cleanup?.(); h.cleanup = fn(); }); } },
    useActionState: (fn, initial) => { const h = slot(initial); return [h.value, async form => { h.value = await fn(h.value, form); return h.value; }, false]; }
  };
  return { react, render: (Component, props) => { index = 0; const tree = Component(props); while (effects.length) effects.shift()(); return tree; }, unmount: () => slots.forEach(h => h.cleanup?.()) };
}
module.exports = hooks;
