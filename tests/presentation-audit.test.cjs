const test = require('node:test');
const assert = require('node:assert/strict');
const fs = require('node:fs');
const vm = require('node:vm');
const ts = require('typescript');
const React = require('react');
const { renderToStaticMarkup } = require('react-dom/server');

function load(file, mocks = {}) {
  const module = { exports: {} };
  vm.runInNewContext(ts.transpileModule(fs.readFileSync(file, 'utf8'), {
    compilerOptions: { jsx: ts.JsxEmit.ReactJSX, module: ts.ModuleKind.CommonJS, target: ts.ScriptTarget.ES2022, esModuleInterop: true }
  }).outputText, { module, exports: module.exports, FormData, require: name => Object.hasOwn(mocks, name) ? mocks[name] : require(name) });
  return module.exports;
}
const all = node => Array.isArray(node) ? node.flatMap(all) : !node || typeof node !== 'object' ? [] : [node, ...all(node.props?.children)];
const Link = ({ children, prefetch, ...props }) => React.createElement('a', props, children);
const hooks = require('./form-hooks.cjs');

test('a missing QR offers a safe return without requiring inventory privileges', () => {
  const Page = load('app/dashboard/not-found.tsx', { 'next/link': Link }).default;
  const html = renderToStaticMarkup(Page());
  assert.match(html, /href="\/dashboard"/);
  assert.match(html, /href="\/dashboard\/personal"/);
  assert.doesNotMatch(html, /\/dashboard\/inventory/);
});

test('requests require an explicit choice even when cancellation is the only action', () => {
  const ui = hooks();
  const { RequestStatusForm } = load('app/dashboard/requests/forms.tsx', {
    react: ui.react, './model': load('app/dashboard/requests/model.ts'), './material-fields': {}, './actions': {}
  });
  const tree = ui.render(RequestStatusForm, { status: 'pending', requestId: 'id', options: ['cancelled'] });
  const select = all(tree).find(n => n.type === 'select');
  assert.equal(select.props.defaultValue, '');
  assert.equal(select.props.required, true);
  assert.deepEqual(all(select).filter(n => n.type === 'option').map(n => n.props.value), ['', 'cancelled']);
});

test('a request keeps quantity and notes after validation fails', async () => {
  const ui = hooks(), fields = hooks();
  const { RequestMaterialFields } = load('app/dashboard/requests/material-fields.tsx', { react: fields.react, './actions': {} });
  const { CreateRequestModal } = load('app/dashboard/requests/forms.tsx', {
    react: { ...ui.react, useId: () => 'id' }, './model': {}, './material-fields': { RequestMaterialFields },
    './actions': { createRequest: async () => ({ error: 'Revisa la solicitud' }) }
  });
  const render = () => all(ui.render(CreateRequestModal, { headquarters: [{ id: 'site' }], personal: true }));
  const controls = () => all(fields.render(RequestMaterialFields, { headquartersId: 'site', personal: true }));
  const quantity = () => controls().find(n => n.props.name === 'quantity').props;
  const notes = () => render().find(n => n.props.name === 'notes').props;
  notes().onChange({ target: { value: 'Entrenamiento' } });
  quantity().onChange({ target: { value: '4' } });
  await render().find(n => n.type === 'form').props.action(new FormData());
  assert.ok(render().some(n => n.props.role === 'alert'));
  assert.equal(quantity().value, '4');
  assert.equal(notes().value, 'Entrenamiento');
});

test('one destination follows exact pack totals, multiple destinations preserve manual quantities', () => {
  const ui = hooks();
  const { ReceiptForm } = load('app/dashboard/receiving/receipt-form.tsx', {
    react: ui.react, './model': load('app/dashboard/receiving/model.ts'), './actions': {}, '../checklists/id': {}
  });
  const props = { barcode: { id: 'sku', units_per_pack: 1.125, inventory_items: { unit: 'kg' } },
    containers: [], locations: [], onLock() {} };
  const render = () => all(ui.render(ReceiptForm, props));
  const packs = value => render().find(n => n.props.type === 'number').props.onChange({ target: { value } });
  const quantities = () => render().filter(n => n.props.inputMode === 'decimal').map(n => n.props.value);
  packs('3');
  assert.deepEqual(quantities(), ['3,375']);
  render().find(n => n.props.children === 'Añadir destino').props.onClick();
  packs('4');
  assert.deepEqual(quantities(), ['3,375', '']);
  render().find(n => n.props['aria-label'] === 'Quitar destino 2').props.onClick();
  assert.deepEqual(quantities(), ['4,5']);
});

test('public landing explains current roles without promising editor stock mutations', () => {
  const access = load('app/auth/access.tsx', { 'next/link': Link, 'next/image': () => null, './access.css': {}, './sign-in/form': { SignInForm: () => null } });
  const Page = load('app/page.tsx', { 'next/link': Link, './auth/access': access }).default;
  const html = renderToStaticMarkup(Page());
  for (const role of ['Administrador', 'Editor', 'Lector', 'Voluntario']) assert.ok(html.includes(role));
  assert.match(html, /mode=activate/);
  assert.match(html, /mode=recover/);
  assert.doesNotMatch(html, /Base inicial|Modelo inicial|Ruta de construcción|Operador|Registra entradas\/salidas/);
  assert.match(html, /crea fichas de artículos/);
});

test('dashboard only offers administration to admins and exposes operational sections to all roles', async () => {
  for (const role of ['admin', 'editor', 'reader']) {
    const page = load('app/dashboard/page.tsx', {
      'next/link': Link,
      './icons': load('app/dashboard/icons.tsx'),
      '@/lib/auth/context': { requireAccess: async () => ({ roleCode: role, isAdmin: role === 'admin', profile: { headquarters_id: 'site' }, supabase: { from: () => ({ select() { return this }, eq() { return this }, count: 0 }) } }) }
    }).default;
    const html = renderToStaticMarkup(await page());
    for (const route of ['templates', 'users', 'headquarters']) {
      assert.equal(html.includes(`href="/dashboard/${route}"`), role === 'admin');
    }
    for (const route of ['inventory', 'locations', 'requests', 'receiving', 'checklists']) {
      assert.ok(html.includes(`href="/dashboard/${route}"`));
    }
    assert.match(html, /Panel de trabajo/);
    assert.equal(html.includes("Recibir material"), role === 'admin');
    assert.equal(html.includes("Consultar código"), role !== 'admin');
    assert.equal(html.includes("Puedes añadir un artículo"), role !== 'reader');
    assert.match(html, /href="\/dashboard\/inventory\?status=low"/);
    assert.match(html, /href="\/dashboard\/inventory\?status=expired"/);
    assert.match(html, /href="\/dashboard\/inventory\?operational_status=repair"/);
  }
});

function templateHarness({ isAdmin = true, failSecondPage = false } = {}) {
  const calls = [];
  const TemplateTable = () => null;
  const CreateTemplateModal = () => null;
  const AssignFieldToTemplateModal = () => null;
  const page = load('app/dashboard/templates/page.tsx', {
    '@/lib/inventory/categories': load('lib/inventory/categories.ts'),
    'next/link': Link,
    'next/navigation': { redirect: href => { throw new Error('REDIRECT:' + href); } },
    './subnav': { TemplatesSubnav: () => null },
    './template-table': { TemplateTable },
    './forms': { CreateTemplateModal, AssignFieldToTemplateModal, EditTemplateForm: () => null, RemoveTemplateFieldForm: () => null },
    '@/lib/auth/context': { requireAccess: async () => ({ isAdmin, supabase: {
      from(table) {
        const call = { table, from: 0, to: 499 }; calls.push(call);
        const builder = { select: () => builder, order: () => builder,
          range: (from, to) => { call.from = from; call.to = to; return builder; },
          returns: async () => failSecondPage && call.from > 0 ? { data: null, error: { message: 'offline' } } : {
            error: null, data: Array.from({ length: 501 }, (_, i) => ({
              id: String(i), code: String(i), name: `Entry ${i}`, field_key: `field_${i}`, label: `Field ${i}`,
              category_code: 'tools', inventory_categories: null, inventory_template_fields: []
            })).slice(call.from, call.to + 1)
          }
        };
        return builder;
      }
    } }) }
  }).default;
  return { page, calls, TemplateTable, CreateTemplateModal, AssignFieldToTemplateModal };
}

test('templates and both option catalogues are fetched beyond one Supabase page', async () => {
  const h = templateHarness(); const tree = await h.page();
  const table = all(tree).find(node => node.type === h.TemplateTable);
  assert.equal(table.props.rows.length, 501);
  assert.equal(all(tree).find(node => node.type === h.CreateTemplateModal).props.categories.length, 501);
  const assign = all(table.props.rows[0].details).find(node => node.type === h.AssignFieldToTemplateModal);
  assert.equal(assign.props.fields.length, 501);
  for (const name of ['inventory_templates', 'inventory_categories', 'inventory_fields']) {
    assert.deepEqual(h.calls.filter(call => call.table === name).map(call => call.from), [0, 500]);
  }
});

test('a failed later catalogue page cannot show a misleading partial list', async () => {
  await assert.rejects(templateHarness({ failSecondPage: true }).page(), /No se han podido cargar/);
});

test('non-admins are redirected before querying configuration catalogues', async () => {
  const h = templateHarness({ isAdmin: false });
  await assert.rejects(h.page(), /REDIRECT:\/dashboard/);
  assert.equal(h.calls.length, 0);
});

test('expiry uses Madrid calendar days, including the UTC midnight boundary', () => {
  const { inventoryToday, currentInventoryStatus, filterInventoryStatus } = load('lib/inventory/expiry-status.ts');
  assert.equal(inventoryToday(new Date('2026-09-29T22:30:00Z')), '2026-09-30');
  assert.equal(inventoryToday(new Date('2026-01-01T22:30:00Z')), '2026-01-01');
  assert.equal(currentInventoryStatus({ status: 'ok', current_stock: 1, expiration_date: '2026-09-30' }, '2026-09-30'), 'ok');
  assert.equal(currentInventoryStatus({ status: 'ok', current_stock: 1, expiration_date: '2026-09-29' }, '2026-09-30'), 'expired');
  const calls = [];
  const query = Object.fromEntries(['eq', 'gt', 'lt', 'or'].map(op => [op, (...args) => calls.push([op, ...args])]));
  filterInventoryStatus(query, 'expired', '2026-09-30');
  assert.deepEqual(calls, [['gt', 'current_stock', 0], ['lt', 'expiration_date', '2026-09-30']]);
});

test('category mutations refresh their own page and saved recipient preferences refresh users', async () => {
  for (const fail of [false, true]) {
    const revalidated = [];
    const result = { data: [], error: fail ? { message: 'Rejected' } : null };
    const builder = {
      select: () => builder, eq: () => builder, insert: () => builder,
      update: () => builder, delete: () => builder, upsert: () => builder,
      maybeSingle: async () => ({ data: { code: 'tools', is_active: true }, error: result.error }),
      then: (resolve, reject) => Promise.resolve(result).then(resolve, reject)
    };
    const supabase = { from: () => builder };
    const actions = load('app/dashboard/actions.ts', {
      'next/cache': { revalidatePath: path => revalidated.push(path) },
      '@/lib/supabase/server': { createClient: async () => supabase },
      '@/lib/members/provision': { provisionMember: () => { throw new Error('Unexpected provisioning'); } },
      '@/lib/auth/context': { requireAccess: async () => ({ isAdmin: true, supabase, user: { id: '11111111-1111-4111-8111-111111111111' } }) },
      '@/lib/inventory/validation': {},
      '@/lib/inventory/product-source': load('lib/inventory/product-source.ts')
    });
    const category = new FormData(); category.set('code', 'tools'); category.set('name', 'Herramientas');
    for (const [name, args] of [
      ['createInventoryCategory', [undefined, category]], ['updateInventoryCategory', [category]], ['deleteInventoryCategory', [category]]
    ]) {
      revalidated.length = 0;
      const response = await actions[name](...args);
      assert.equal(Boolean(response.success), !fail, name);
      assert.equal(revalidated.includes('/dashboard/templates/categories'), !fail, name);
    }
    revalidated.length = 0;
    const preferences = new FormData(); preferences.set('notificationEmail', 'audit@example.org'); preferences.set('expiryWarningDays', '14');
    const response = await actions.saveNotificationPreferences(undefined, preferences);
    assert.equal(Boolean(response.success), !fail);
    assert.equal(revalidated.includes('/dashboard/users'), !fail);
  }
});
