const test = require('node:test');
const assert = require('node:assert/strict');
const core = require('../common/receiptCore');

const NOW = '2026-06-07';

function fresh() {
  return core.createEmptyState(NOW);
}

test('createEmptyState returns usable defaults', () => {
  const state = fresh();
  assert.equal(state.version, 1);
  assert.deepEqual(state.receipts, []);
  assert.ok(state.categories.includes('餐饮'));
  assert.ok(state.projects.includes('默认'));
});

test('addReceipt inserts newest receipt first', () => {
  let state = fresh();
  state = core.addReceipt(state, { merchant: 'A', amount: 10, date: '2026-06-01' }, NOW);
  state = core.addReceipt(state, { merchant: 'B', amount: 20, date: '2026-06-02' }, NOW);
  assert.equal(state.receipts[0].merchant, 'B');
  assert.equal(state.receipts.length, 2);
});

test('addReceipt normalizes money and tags', () => {
  const state = core.addReceipt(fresh(), {
    merchant: 'Taxi',
    amount: '12.345',
    tags: '差旅, 报销 差旅'
  }, NOW);
  assert.equal(state.receipts[0].amount, 12.35);
  assert.deepEqual(state.receipts[0].tags, ['差旅', '报销']);
});

test('addReceipt rejects missing merchant', () => {
  assert.throws(() => core.addReceipt(fresh(), { amount: 10 }, NOW), /商户不能为空/);
});

test('addReceipt rejects non-positive amount', () => {
  assert.throws(() => core.addReceipt(fresh(), { merchant: 'Bad', amount: 0 }, NOW), /金额必须大于 0/);
});

test('editReceipt updates an existing receipt', () => {
  let state = core.addReceipt(fresh(), { merchant: 'Hotel', amount: 500 }, NOW);
  const id = state.receipts[0].id;
  state = core.editReceipt(state, id, { amount: 520, note: '含早餐' }, NOW);
  assert.equal(state.receipts[0].amount, 520);
  assert.equal(state.receipts[0].note, '含早餐');
});

test('editReceipt throws for unknown id', () => {
  assert.throws(() => core.editReceipt(fresh(), 'missing', { amount: 1 }, NOW), /未找到收据/);
});

test('deleteReceipt removes the selected receipt', () => {
  let state = core.addReceipt(fresh(), { merchant: 'A', amount: 10 }, NOW);
  const id = state.receipts[0].id;
  state = core.deleteReceipt(state, id, NOW);
  assert.equal(state.receipts.length, 0);
});

test('filterReceipts searches merchant note project and tags', () => {
  const state = core.createSampleState(NOW);
  const byMerchant = core.filterReceipts(state.receipts, { searchText: '高铁' });
  const byNote = core.filterReceipts(state.receipts, { searchText: '客户沟通' });
  const byTag = core.filterReceipts(state.receipts, { selectedTags: '办公' });
  assert.equal(byMerchant.length, 1);
  assert.equal(byNote[0].merchant, '蓝瓶咖啡');
  assert.equal(byTag[0].merchant, '文具店');
});

test('filterReceipts supports project category month and reimbursable', () => {
  const state = core.createSampleState(NOW);
  const result = core.filterReceipts(state.receipts, {
    activeProject: '客户项目',
    category: '交通',
    month: '2026-06',
    reimbursable: true
  });
  assert.equal(result.length, 1);
  assert.equal(result[0].merchant, '高铁票');
});

test('summarizeByMonth groups and totals by month', () => {
  const summary = core.summarizeByMonth(core.createSampleState(NOW).receipts);
  assert.equal(summary[0].month, '2026-06');
  assert.equal(summary[0].count, 2);
  assert.equal(summary[0].total, 354.5);
});

test('summarizeByCategory sorts largest totals first', () => {
  const summary = core.summarizeByCategory(core.createSampleState(NOW).receipts);
  assert.equal(summary[0].category, '交通');
  assert.equal(summary[0].total, 268.5);
});

test('getReimbursementItems includes flag or reimbursement tag', () => {
  let state = fresh();
  state = core.addReceipt(state, { merchant: 'Flag', amount: 1, reimbursable: true }, NOW);
  state = core.addReceipt(state, { merchant: 'Tag', amount: 2, tags: '报销' }, NOW);
  state = core.addReceipt(state, { merchant: 'No', amount: 3 }, NOW);
  const items = core.getReimbursementItems(state.receipts);
  assert.equal(items.length, 2);
  assert.deepEqual(items.map((item) => item.merchant).sort(), ['Flag', 'Tag']);
});

test('getDashboard returns totals tags months and reimbursement totals', () => {
  const dashboard = core.getDashboard(core.createSampleState(NOW));
  assert.equal(dashboard.count, 3);
  assert.equal(dashboard.total, 397.4);
  assert.ok(dashboard.tags.includes('报销'));
  assert.equal(dashboard.reimbursementTotal, 354.5);
});

test('exportCsv creates escaped CSV text', () => {
  const state = core.addReceipt(fresh(), {
    merchant: '店铺, A',
    amount: 12,
    date: '2026-06-01',
    category: '其他',
    project: '默认',
    note: '含"引号"',
    tags: ['报销']
  }, NOW);
  const csv = core.exportCsv(state.receipts);
  assert.match(csv, /^日期,商户,金额,类别,项目,标签,可报销,备注/);
  assert.match(csv, /"店铺, A"/);
  assert.match(csv, /"含""引号"""/);
});

test('createStorageAdapter saves and loads localStorage-like data', () => {
  const memory = core.createMemoryStorage();
  const adapter = core.createStorageAdapter(memory, 'x');
  const saved = adapter.save(core.addReceipt(fresh(), { merchant: 'Saved', amount: 8 }, NOW));
  const loaded = adapter.load();
  assert.equal(saved.receipts.length, 1);
  assert.equal(loaded.receipts[0].merchant, 'Saved');
});

test('createStorageAdapter supports wx-style sync storage', () => {
  const bag = {};
  const wxLike = {
    getStorageSync(key) {
      return bag[key];
    },
    setStorageSync(key, value) {
      bag[key] = value;
    },
    removeStorageSync(key) {
      delete bag[key];
    }
  };
  const adapter = core.createStorageAdapter(wxLike, 'wx-key');
  adapter.save(core.addReceipt(fresh(), { merchant: 'Wx', amount: 9 }, NOW));
  assert.equal(adapter.load().receipts[0].merchant, 'Wx');
  adapter.clear();
  assert.equal(adapter.load().receipts.length, 0);
});

test('normalizeState recovers invalid persisted data safely', () => {
  const state = core.normalizeState({
    receipts: [{ merchant: 'Recovered', amount: '10.1', tags: 'a b' }],
    categories: ['自定义'],
    projects: ['项目A']
  }, NOW);
  assert.equal(state.receipts[0].amount, 10.1);
  assert.ok(state.categories.includes('自定义'));
  assert.ok(state.projects.includes('项目A'));
});
