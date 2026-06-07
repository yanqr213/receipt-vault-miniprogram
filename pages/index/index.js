const ReceiptCore = require('../../common/receiptCore');

const storage = ReceiptCore.createStorageAdapter(wx, 'receiptVaultState');

function defaultForm() {
  return {
    merchant: '',
    amount: '',
    date: ReceiptCore.todayString(),
    category: '餐饮',
    project: '默认',
    tagsText: '',
    reimbursable: false,
    note: ''
  };
}

function decorateReceipt(receipt) {
  return Object.assign({}, receipt, {
    amountText: receipt.amount.toFixed(2),
    tagsText: receipt.tags.join(' / ') || '无标签'
  });
}

function decorateDashboard(dashboard) {
  return Object.assign({}, dashboard, {
    totalText: dashboard.total.toFixed(2),
    reimbursementTotalText: dashboard.reimbursementTotal.toFixed(2),
    reimbursementCount: dashboard.reimbursementItems.length,
    hasMonths: dashboard.months.length > 0,
    hasReimbursementItems: dashboard.reimbursementItems.length > 0,
    hasReceipts: dashboard.receipts.length > 0,
    receipts: dashboard.receipts.map(decorateReceipt),
    reimbursementItems: dashboard.reimbursementItems.map(decorateReceipt),
    months: dashboard.months.map((item) => Object.assign({}, item, {
      totalText: item.total.toFixed(2)
    })),
    categories: dashboard.categories.map((item) => Object.assign({}, item, {
      totalText: item.total.toFixed(2)
    }))
  });
}

Page({
  data: {
    state: ReceiptCore.createEmptyState(),
    dashboard: decorateDashboard(ReceiptCore.getDashboard(ReceiptCore.createEmptyState())),
    form: defaultForm(),
    editingId: '',
    formTitle: '新增收据',
    saveButtonText: '保存收据',
    activeProjectText: '全部项目',
    selectedMonth: '',
    selectedTagsText: '',
    csvText: '',
    toastText: ''
  },

  onLoad() {
    const state = storage.load();
    const hydrated = state.receipts.length ? state : ReceiptCore.createSampleState();
    this.commit(hydrated, { csvText: ReceiptCore.exportCsv(hydrated.receipts) });
  },

  commit(state, extra) {
    const saved = storage.save(state);
    const filters = {
      selectedTags: saved.selectedTags,
      activeProject: saved.activeProject,
      searchText: saved.searchText,
      month: this.data ? this.data.selectedMonth : ''
    };
    this.setData(Object.assign({
      state: saved,
      dashboard: decorateDashboard(ReceiptCore.getDashboard(saved, filters)),
      formTitle: this.data && this.data.editingId ? '编辑收据' : '新增收据',
      saveButtonText: this.data && this.data.editingId ? '更新收据' : '保存收据',
      activeProjectText: saved.activeProject || '全部项目'
    }, extra || {}));
  },

  bindForm(event) {
    const key = event.currentTarget.dataset.key;
    this.setData({
      ['form.' + key]: event.detail.value
    });
  },

  bindSwitch(event) {
    this.setData({
      'form.reimbursable': event.detail.value
    });
  },

  bindCategory(event) {
    this.setData({
      'form.category': this.data.state.categories[event.detail.value]
    });
  },

  bindProject(event) {
    this.setData({
      'form.project': this.data.state.projects[event.detail.value]
    });
  },

  bindDate(event) {
    this.setData({
      'form.date': event.detail.value
    });
  },

  saveReceipt() {
    const payload = Object.assign({}, this.data.form, {
      tags: this.data.form.tagsText,
      amount: this.data.form.amount
    });
    try {
      const next = this.data.editingId
        ? ReceiptCore.editReceipt(this.data.state, this.data.editingId, payload)
        : ReceiptCore.addReceipt(this.data.state, payload);
      this.commit(next, {
        form: defaultForm(),
        editingId: '',
        formTitle: '新增收据',
        saveButtonText: '保存收据',
        csvText: ReceiptCore.exportCsv(next.receipts),
        toastText: this.data.editingId ? '已更新收据' : '已保存收据'
      });
    } catch (error) {
      wx.showToast({ title: error.message, icon: 'none' });
    }
  },

  editReceipt(event) {
    const id = event.currentTarget.dataset.id;
    const receipt = this.data.state.receipts.find((item) => item.id === id);
    if (!receipt) return;
    this.setData({
      editingId: id,
      formTitle: '编辑收据',
      saveButtonText: '更新收据',
      form: {
        merchant: receipt.merchant,
        amount: String(receipt.amount),
        date: receipt.date,
        category: receipt.category,
        project: receipt.project,
        tagsText: receipt.tags.join(' '),
        reimbursable: receipt.reimbursable,
        note: receipt.note
      },
      toastText: '正在编辑'
    });
  },

  deleteReceipt(event) {
    const id = event.currentTarget.dataset.id;
    const next = ReceiptCore.deleteReceipt(this.data.state, id);
    this.commit(next, {
      csvText: ReceiptCore.exportCsv(next.receipts),
      toastText: '已删除'
    });
  },

  clearEdit() {
    this.setData({
      editingId: '',
      formTitle: '新增收据',
      saveButtonText: '保存收据',
      form: defaultForm()
    });
  },

  bindSearch(event) {
    const next = Object.assign({}, this.data.state, {
      searchText: event.detail.value
    });
    this.commit(next);
  },

  bindSelectedTags(event) {
    const selectedTags = ReceiptCore.normalizeReceipt({
      merchant: 'tag-normalizer',
      amount: 1,
      tags: event.detail.value
    }).tags;
    const next = Object.assign({}, this.data.state, { selectedTags });
    this.setData({ selectedTagsText: event.detail.value });
    this.commit(next);
  },

  bindMonth(event) {
    const month = event.detail.value;
    this.setData({ selectedMonth: month });
    const filters = {
      selectedTags: this.data.state.selectedTags,
      activeProject: this.data.state.activeProject,
      searchText: this.data.state.searchText,
      month: month
    };
    this.setData({
      dashboard: decorateDashboard(ReceiptCore.getDashboard(this.data.state, filters))
    });
  },

  bindActiveProject(event) {
    const next = Object.assign({}, this.data.state, {
      activeProject: event.detail.value === '全部项目' ? '' : event.detail.value
    });
    this.commit(next);
  },

  copyCsv() {
    const csvText = ReceiptCore.exportCsv(this.data.dashboard.receipts);
    this.setData({ csvText });
    wx.setClipboardData({ data: csvText });
  },

  resetSample() {
    const next = ReceiptCore.createSampleState();
    this.commit(next, {
      form: defaultForm(),
      formTitle: '新增收据',
      saveButtonText: '保存收据',
      selectedMonth: '',
      selectedTagsText: '',
      csvText: ReceiptCore.exportCsv(next.receipts),
      toastText: '已恢复示例数据'
    });
  }
});
