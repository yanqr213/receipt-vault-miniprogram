(function () {
  'use strict';

  var core = window.ReceiptCore;
  var storage = core.createStorageAdapter(window.localStorage, 'receiptVaultState');
  var state = storage.load();
  var editingId = '';
  var currentDashboard = core.getDashboard(state);

  if (!state.receipts.length) {
    state = core.createSampleState();
    storage.save(state);
  }

  var els = {
    form: document.getElementById('receiptForm'),
    formTitle: document.getElementById('formTitle'),
    cancelEdit: document.getElementById('cancelEdit'),
    categorySelect: document.getElementById('categorySelect'),
    projectSelect: document.getElementById('projectSelect'),
    projectFilter: document.getElementById('projectFilter'),
    searchText: document.getElementById('searchText'),
    selectedTags: document.getElementById('selectedTags'),
    monthFilter: document.getElementById('monthFilter'),
    totalAmount: document.getElementById('totalAmount'),
    receiptCount: document.getElementById('receiptCount'),
    reimbursementTotal: document.getElementById('reimbursementTotal'),
    reimbursementCount: document.getElementById('reimbursementCount'),
    tagCount: document.getElementById('tagCount'),
    tagList: document.getElementById('tagList'),
    csvOutput: document.getElementById('csvOutput'),
    monthSummary: document.getElementById('monthSummary'),
    categorySummary: document.getElementById('categorySummary'),
    reimbursementList: document.getElementById('reimbursementList'),
    receiptList: document.getElementById('receiptList'),
    receiptTemplate: document.getElementById('receiptTemplate'),
    copyCsv: document.getElementById('copyCsv'),
    resetSample: document.getElementById('resetSample')
  };

  function money(value) {
    return '¥' + core.roundMoney(value).toFixed(2);
  }

  function setOptions(select, values, firstLabel) {
    var current = select.value;
    select.innerHTML = '';
    if (firstLabel) {
      var first = document.createElement('option');
      first.value = '';
      first.textContent = firstLabel;
      select.appendChild(first);
    }
    values.forEach(function (value) {
      var option = document.createElement('option');
      option.value = value;
      option.textContent = value;
      select.appendChild(option);
    });
    select.value = values.indexOf(current) >= 0 || (firstLabel && current === '') ? current : '';
  }

  function getFilters() {
    return {
      searchText: els.searchText.value,
      selectedTags: els.selectedTags.value,
      month: els.monthFilter.value,
      activeProject: els.projectFilter.value
    };
  }

  function commit(nextState) {
    state = storage.save(nextState);
    render();
  }

  function renderSummary(container, rows, type) {
    container.innerHTML = '';
    if (!rows.length) {
      container.innerHTML = '<div class="empty">暂无汇总</div>';
      return;
    }
    rows.forEach(function (row) {
      var item = document.createElement('div');
      item.className = 'summary-row';
      if (type === 'month') {
        item.innerHTML = '<span>' + row.month + '</span><span>' + row.count + ' 张</span><b>' + money(row.total) + '</b>';
      } else {
        item.innerHTML = '<span>' + row.category + '</span><span>' + row.count + ' 张</span><b>' + money(row.total) + '</b>';
      }
      container.appendChild(item);
    });
  }

  function renderReceipts(container, receipts, options) {
    container.innerHTML = '';
    if (!receipts.length) {
      container.innerHTML = '<div class="empty">' + (options.empty || '没有匹配的收据') + '</div>';
      return;
    }
    receipts.forEach(function (receipt) {
      var node = els.receiptTemplate.content.firstElementChild.cloneNode(true);
      node.querySelector('[data-field="merchant"]').textContent = receipt.merchant;
      node.querySelector('[data-field="meta"]').textContent = receipt.date + ' · ' + receipt.category + ' · ' + receipt.project;
      node.querySelector('[data-field="tags"]').textContent = receipt.tags.join(' / ') || '无标签';
      node.querySelector('[data-field="note"]').textContent = receipt.note || '';
      node.querySelector('[data-field="amount"]').textContent = money(receipt.amount);
      node.querySelector('[data-action="edit"]').dataset.id = receipt.id;
      node.querySelector('[data-action="delete"]').dataset.id = receipt.id;
      if (options.readonly) {
        node.querySelector('[data-action="edit"]').remove();
        node.querySelector('[data-action="delete"]').remove();
      }
      container.appendChild(node);
    });
  }

  function render() {
    state = core.normalizeState(state);
    currentDashboard = core.getDashboard(state, getFilters());
    setOptions(els.categorySelect, state.categories);
    setOptions(els.projectSelect, state.projects);
    setOptions(els.projectFilter, state.projects, '全部项目');

    els.totalAmount.textContent = money(currentDashboard.total);
    els.receiptCount.textContent = currentDashboard.count + ' 张收据';
    els.reimbursementTotal.textContent = money(currentDashboard.reimbursementTotal);
    els.reimbursementCount.textContent = currentDashboard.reimbursementItems.length + ' 条待整理';
    els.tagCount.textContent = currentDashboard.tags.length;
    els.tagList.textContent = currentDashboard.tags.join(' / ') || '暂无标签';
    els.csvOutput.value = core.exportCsv(currentDashboard.receipts);

    renderSummary(els.monthSummary, currentDashboard.months, 'month');
    renderSummary(els.categorySummary, currentDashboard.categories, 'category');
    renderReceipts(els.reimbursementList, currentDashboard.reimbursementItems, { readonly: true, empty: '暂无可报销条目' });
    renderReceipts(els.receiptList, currentDashboard.receipts, { readonly: false });
  }

  function resetForm() {
    editingId = '';
    els.form.reset();
    els.form.date.value = core.todayString();
    els.formTitle.textContent = '新增收据';
    els.cancelEdit.classList.add('hidden');
    els.categorySelect.value = '餐饮';
    els.projectSelect.value = '默认';
  }

  function readForm() {
    var formData = new FormData(els.form);
    return {
      merchant: formData.get('merchant'),
      amount: formData.get('amount'),
      date: formData.get('date'),
      category: formData.get('category'),
      project: formData.get('project'),
      tags: formData.get('tagsText'),
      reimbursable: formData.get('reimbursable') === 'on',
      note: formData.get('note')
    };
  }

  els.form.addEventListener('submit', function (event) {
    event.preventDefault();
    try {
      var next = editingId
        ? core.editReceipt(state, editingId, readForm())
        : core.addReceipt(state, readForm());
      commit(next);
      resetForm();
    } catch (error) {
      window.alert(error.message);
    }
  });

  els.receiptList.addEventListener('click', function (event) {
    var action = event.target.dataset.action;
    var id = event.target.dataset.id;
    if (!action || !id) return;
    if (action === 'delete') {
      commit(core.deleteReceipt(state, id));
      return;
    }
    var receipt = state.receipts.find(function (item) { return item.id === id; });
    if (!receipt) return;
    editingId = id;
    els.form.merchant.value = receipt.merchant;
    els.form.amount.value = receipt.amount;
    els.form.date.value = receipt.date;
    els.categorySelect.value = receipt.category;
    els.projectSelect.value = receipt.project;
    els.form.tagsText.value = receipt.tags.join(' ');
    els.form.reimbursable.checked = receipt.reimbursable;
    els.form.note.value = receipt.note;
    els.formTitle.textContent = '编辑收据';
    els.cancelEdit.classList.remove('hidden');
  });

  [els.searchText, els.selectedTags, els.monthFilter, els.projectFilter].forEach(function (input) {
    input.addEventListener('input', render);
    input.addEventListener('change', render);
  });

  els.cancelEdit.addEventListener('click', resetForm);

  els.copyCsv.addEventListener('click', function () {
    var csv = core.exportCsv(currentDashboard.receipts);
    els.csvOutput.value = csv;
    if (navigator.clipboard && navigator.clipboard.writeText) {
      navigator.clipboard.writeText(csv);
    }
  });

  els.resetSample.addEventListener('click', function () {
    commit(core.createSampleState());
    resetForm();
  });

  resetForm();
  render();
})();
