(function (root, factory) {
  if (typeof module === 'object' && module.exports) {
    module.exports = factory();
  } else {
    root.ReceiptCore = factory();
  }
})(typeof globalThis !== 'undefined' ? globalThis : this, function () {
  'use strict';

  var DEFAULT_CATEGORIES = [
    '餐饮',
    '交通',
    '住宿',
    '办公',
    '差旅',
    '客户',
    '订阅',
    '其他'
  ];

  var DEFAULT_PROJECTS = ['默认', '个人', '公司', '客户项目'];

  function clone(value) {
    return JSON.parse(JSON.stringify(value));
  }

  function todayString(now) {
    var date = now ? new Date(now) : new Date();
    return date.toISOString().slice(0, 10);
  }

  function uid(prefix) {
    return (prefix || 'rv') + '-' + Date.now().toString(36) + '-' + Math.random().toString(36).slice(2, 8);
  }

  function toNumber(value) {
    if (typeof value === 'number') {
      return Number.isFinite(value) ? value : 0;
    }
    var normalized = String(value == null ? '' : value).replace(/,/g, '').trim();
    var parsed = Number(normalized);
    return Number.isFinite(parsed) ? parsed : 0;
  }

  function roundMoney(value) {
    return Math.round((toNumber(value) + Number.EPSILON) * 100) / 100;
  }

  function normalizeText(value) {
    return String(value == null ? '' : value).trim();
  }

  function normalizeDate(value, fallback) {
    var text = normalizeText(value);
    return /^\d{4}-\d{2}-\d{2}$/.test(text) ? text : fallback || todayString();
  }

  function normalizeTags(value) {
    if (Array.isArray(value)) {
      return unique(value.map(normalizeText).filter(Boolean));
    }
    return unique(
      String(value == null ? '' : value)
        .split(/[,，#\s]+/)
        .map(normalizeText)
        .filter(Boolean)
    );
  }

  function unique(list) {
    var seen = {};
    var out = [];
    list.forEach(function (item) {
      var key = String(item);
      if (!seen[key]) {
        seen[key] = true;
        out.push(item);
      }
    });
    return out;
  }

  function createEmptyState(now) {
    return {
      version: 1,
      receipts: [],
      categories: DEFAULT_CATEGORIES.slice(),
      projects: DEFAULT_PROJECTS.slice(),
      selectedTags: [],
      activeProject: '',
      searchText: '',
      reimbursementTag: '报销',
      updatedAt: todayString(now)
    };
  }

  function normalizeReceipt(input, existing, now) {
    var base = existing || {};
    var source = input || {};
    var createdAt = base.createdAt || todayString(now);
    var receipt = {
      id: source.id || base.id || uid('receipt'),
      merchant: normalizeText(source.merchant || base.merchant),
      amount: roundMoney(source.amount != null ? source.amount : base.amount),
      date: normalizeDate(source.date || base.date, todayString(now)),
      category: normalizeText(source.category || base.category || '其他'),
      project: normalizeText(source.project || base.project || '默认'),
      note: normalizeText(source.note != null ? source.note : base.note),
      tags: normalizeTags(source.tags != null ? source.tags : base.tags),
      reimbursable: Boolean(source.reimbursable != null ? source.reimbursable : base.reimbursable),
      createdAt: createdAt,
      updatedAt: todayString(now)
    };

    if (!receipt.merchant) {
      throw new Error('商户不能为空');
    }
    if (receipt.amount <= 0) {
      throw new Error('金额必须大于 0');
    }
    return receipt;
  }

  function addReceipt(state, input, now) {
    var next = normalizeState(state, now);
    var receipt = normalizeReceipt(input, null, now);
    next.receipts.unshift(receipt);
    next.categories = unique(next.categories.concat(receipt.category));
    next.projects = unique(next.projects.concat(receipt.project));
    next.updatedAt = todayString(now);
    return next;
  }

  function editReceipt(state, id, patch, now) {
    var next = normalizeState(state, now);
    var found = false;
    next.receipts = next.receipts.map(function (receipt) {
      if (receipt.id !== id) {
        return receipt;
      }
      found = true;
      return normalizeReceipt(Object.assign({}, receipt, patch, { id: id }), receipt, now);
    });
    if (!found) {
      throw new Error('未找到收据');
    }
    next.categories = unique(next.categories.concat(next.receipts.map(function (item) { return item.category; })));
    next.projects = unique(next.projects.concat(next.receipts.map(function (item) { return item.project; })));
    next.updatedAt = todayString(now);
    return next;
  }

  function deleteReceipt(state, id, now) {
    var next = normalizeState(state, now);
    next.receipts = next.receipts.filter(function (receipt) {
      return receipt.id !== id;
    });
    next.updatedAt = todayString(now);
    return next;
  }

  function normalizeState(state, now) {
    var base = Object.assign(createEmptyState(now), clone(state || {}));
    base.receipts = Array.isArray(base.receipts)
      ? base.receipts.map(function (receipt) {
          return normalizeReceipt(receipt, receipt, now);
        })
      : [];
    base.categories = unique(DEFAULT_CATEGORIES.concat(base.categories || [], base.receipts.map(function (item) { return item.category; })));
    base.projects = unique(DEFAULT_PROJECTS.concat(base.projects || [], base.receipts.map(function (item) { return item.project; })));
    base.selectedTags = normalizeTags(base.selectedTags || []);
    base.activeProject = normalizeText(base.activeProject);
    base.searchText = normalizeText(base.searchText);
    base.reimbursementTag = normalizeText(base.reimbursementTag || '报销');
    base.updatedAt = normalizeDate(base.updatedAt, todayString(now));
    return base;
  }

  function getAllTags(receipts) {
    return unique((receipts || []).reduce(function (tags, receipt) {
      return tags.concat(receipt.tags || []);
    }, [])).sort(function (a, b) {
      return a.localeCompare(b, 'zh-Hans-CN');
    });
  }

  function filterReceipts(receipts, filters) {
    var criteria = filters || {};
    var selectedTags = normalizeTags(criteria.tags || criteria.selectedTags || []);
    var query = normalizeText(criteria.searchText || criteria.query).toLowerCase();
    var project = normalizeText(criteria.project || criteria.activeProject);
    var category = normalizeText(criteria.category);
    var month = normalizeText(criteria.month);
    var reimbursable = criteria.reimbursable;

    return (receipts || []).filter(function (receipt) {
      var haystack = [receipt.merchant, receipt.category, receipt.project, receipt.note, (receipt.tags || []).join(' ')]
        .join(' ')
        .toLowerCase();
      var hasTags = selectedTags.every(function (tag) {
        return (receipt.tags || []).indexOf(tag) >= 0;
      });
      return (
        (!query || haystack.indexOf(query) >= 0) &&
        (!project || receipt.project === project) &&
        (!category || receipt.category === category) &&
        (!month || receipt.date.slice(0, 7) === month) &&
        (reimbursable == null || receipt.reimbursable === Boolean(reimbursable)) &&
        hasTags
      );
    });
  }

  function summarizeByMonth(receipts) {
    var map = {};
    (receipts || []).forEach(function (receipt) {
      var month = receipt.date.slice(0, 7);
      if (!map[month]) {
        map[month] = { month: month, count: 0, total: 0, categories: {} };
      }
      map[month].count += 1;
      map[month].total = roundMoney(map[month].total + receipt.amount);
      map[month].categories[receipt.category] = roundMoney((map[month].categories[receipt.category] || 0) + receipt.amount);
    });
    return Object.keys(map)
      .sort()
      .reverse()
      .map(function (month) {
        return map[month];
      });
  }

  function summarizeByCategory(receipts) {
    var map = {};
    (receipts || []).forEach(function (receipt) {
      if (!map[receipt.category]) {
        map[receipt.category] = { category: receipt.category, count: 0, total: 0 };
      }
      map[receipt.category].count += 1;
      map[receipt.category].total = roundMoney(map[receipt.category].total + receipt.amount);
    });
    return Object.keys(map)
      .sort(function (a, b) {
        return map[b].total - map[a].total || a.localeCompare(b, 'zh-Hans-CN');
      })
      .map(function (category) {
        return map[category];
      });
  }

  function getReimbursementItems(receipts, options) {
    var criteria = options || {};
    var tag = normalizeText(criteria.tag || '报销');
    return (receipts || [])
      .filter(function (receipt) {
        return receipt.reimbursable || (tag && (receipt.tags || []).indexOf(tag) >= 0);
      })
      .sort(function (a, b) {
        return a.date < b.date ? 1 : a.date > b.date ? -1 : b.amount - a.amount;
      });
  }

  function getDashboard(state, filters) {
    var normalized = normalizeState(state);
    var visible = filterReceipts(normalized.receipts, filters || normalized);
    var reimbursementItems = getReimbursementItems(visible, { tag: normalized.reimbursementTag });
    var total = roundMoney(visible.reduce(function (sum, item) { return sum + item.amount; }, 0));
    var reimbursementTotal = roundMoney(reimbursementItems.reduce(function (sum, item) { return sum + item.amount; }, 0));
    return {
      receipts: visible,
      total: total,
      count: visible.length,
      tags: getAllTags(normalized.receipts),
      months: summarizeByMonth(visible),
      categories: summarizeByCategory(visible),
      reimbursementItems: reimbursementItems,
      reimbursementTotal: reimbursementTotal
    };
  }

  function csvEscape(value) {
    var text = String(value == null ? '' : value);
    if (/[",\r\n]/.test(text)) {
      return '"' + text.replace(/"/g, '""') + '"';
    }
    return text;
  }

  function exportCsv(receipts) {
    var header = ['日期', '商户', '金额', '类别', '项目', '标签', '可报销', '备注'];
    var rows = (receipts || []).map(function (receipt) {
      return [
        receipt.date,
        receipt.merchant,
        receipt.amount.toFixed(2),
        receipt.category,
        receipt.project,
        (receipt.tags || []).join('|'),
        receipt.reimbursable ? '是' : '否',
        receipt.note
      ];
    });
    return [header].concat(rows).map(function (row) {
      return row.map(csvEscape).join(',');
    }).join('\n');
  }

  function createMemoryStorage(initialValue) {
    var value = initialValue || '';
    return {
      getItem: function () {
        return value;
      },
      setItem: function (key, nextValue) {
        value = String(nextValue);
      },
      removeItem: function () {
        value = '';
      },
      dump: function () {
        return value;
      }
    };
  }

  function createStorageAdapter(storage, key) {
    var storeKey = key || 'receiptVaultState';
    return {
      load: function () {
        try {
          var text = '';
          if (storage && typeof storage.getItem === 'function') {
            text = storage.getItem(storeKey);
          } else if (storage && typeof storage.getStorageSync === 'function') {
            text = storage.getStorageSync(storeKey);
          }
          return text ? normalizeState(JSON.parse(text)) : createEmptyState();
        } catch (error) {
          return createEmptyState();
        }
      },
      save: function (state) {
        var normalized = normalizeState(state);
        var text = JSON.stringify(normalized);
        if (storage && typeof storage.setItem === 'function') {
          storage.setItem(storeKey, text);
        } else if (storage && typeof storage.setStorageSync === 'function') {
          storage.setStorageSync(storeKey, text);
        }
        return normalized;
      },
      clear: function () {
        if (storage && typeof storage.removeItem === 'function') {
          storage.removeItem(storeKey);
        } else if (storage && typeof storage.removeStorageSync === 'function') {
          storage.removeStorageSync(storeKey);
        }
      }
    };
  }

  function createSampleState(now) {
    var state = createEmptyState(now || '2026-06-07');
    [
      {
        merchant: '高铁票',
        amount: 268.5,
        date: '2026-06-03',
        category: '交通',
        project: '客户项目',
        tags: ['差旅', '报销'],
        reimbursable: true,
        note: '深圳北到广州南'
      },
      {
        merchant: '蓝瓶咖啡',
        amount: 86,
        date: '2026-06-04',
        category: '客户',
        project: '客户项目',
        tags: ['会议', '报销'],
        reimbursable: true,
        note: '客户沟通'
      },
      {
        merchant: '文具店',
        amount: 42.9,
        date: '2026-05-29',
        category: '办公',
        project: '公司',
        tags: ['办公'],
        reimbursable: false,
        note: '文件夹和标签纸'
      }
    ].forEach(function (item) {
      state = addReceipt(state, item, now || '2026-06-07');
    });
    return state;
  }

  return {
    DEFAULT_CATEGORIES: DEFAULT_CATEGORIES,
    DEFAULT_PROJECTS: DEFAULT_PROJECTS,
    addReceipt: addReceipt,
    createEmptyState: createEmptyState,
    createMemoryStorage: createMemoryStorage,
    createSampleState: createSampleState,
    createStorageAdapter: createStorageAdapter,
    deleteReceipt: deleteReceipt,
    editReceipt: editReceipt,
    exportCsv: exportCsv,
    filterReceipts: filterReceipts,
    getAllTags: getAllTags,
    getDashboard: getDashboard,
    getReimbursementItems: getReimbursementItems,
    normalizeReceipt: normalizeReceipt,
    normalizeState: normalizeState,
    roundMoney: roundMoney,
    summarizeByCategory: summarizeByCategory,
    summarizeByMonth: summarizeByMonth,
    todayString: todayString
  };
});
