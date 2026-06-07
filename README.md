# Receipt Vault Mini Program

Receipt Vault 是一个本地优先的微信小程序和浏览器预览双入口项目，用来管理收据、发票线索和报销资料。它不需要后端，不上传任何数据，适合个人、小团队或差旅场景快速记录费用。

第一屏就是工具本身：录入收据、查看本月汇总、筛选标签、整理报销包，并复制 CSV 文本给表格软件或报销系统。

## 功能

- 手动录入商户、金额、日期、类别、项目、备注、标签和是否报销。
- 编辑和删除本地收据记录。
- 按搜索词、标签、月份、类别、项目和报销状态筛选。
- 月度汇总、分类汇总和当前筛选总额。
- 报销包清单：勾选“加入报销包”或使用 `报销` 标签即可进入清单。
- CSV 导出文本：可复制到剪贴板，再粘贴到 Excel、Numbers、WPS 或报销系统。
- 本地存储：微信小程序使用 `wx.setStorageSync`，浏览器预览使用 `localStorage`。
- 无后端、无账号、无网络依赖。

## 目录结构

```text
.
├── app.js / app.json / app.wxss
├── common/receiptCore.js
├── pages/index/
│   ├── index.js
│   ├── index.wxml
│   └── index.wxss
├── browser-preview/
│   ├── index.html
│   ├── app.js
│   └── styles.css
├── tests/smoke.test.js
└── .github/workflows/ci.yml
```

`common/receiptCore.js` 是业务核心，微信小程序、浏览器预览和 Node 测试共用它，避免两套入口出现计算不一致。

## 微信开发者工具导入

1. 打开微信开发者工具。
2. 选择“导入项目”。
3. 项目目录选择本仓库根目录。
4. AppID 可使用测试号或 `touristappid`。
5. 导入后打开 `pages/index/index`，即可录入、筛选和复制 CSV。

本项目不依赖 `miniprogram_npm`，也不需要构建步骤。

## 浏览器预览

直接打开：

```text
browser-preview/index.html
```

也可以用任意静态服务器托管仓库根目录，然后访问 `/browser-preview/`。浏览器预览用于快速体验和自动化验证，数据保存在当前浏览器的 `localStorage`。

## 测试

项目使用 Node.js 内置测试框架，不需要安装第三方依赖。

```bash
npm test
npm run check
```

CI 会执行：

```bash
npm test
npm run check
```

当前测试覆盖新增、编辑、删除、筛选、月度汇总、分类汇总、报销包、CSV 导出、本地存储适配和状态恢复。

## 数据与隐私

Receipt Vault 默认只在本机保存数据：

- 微信小程序：`wx.setStorageSync('receiptVaultState', ...)`
- 浏览器预览：`localStorage['receiptVaultState']`

仓库中没有服务器代码，也不会请求外部 API。删除小程序缓存或浏览器站点数据会清空记录，请在需要长期留存时先复制 CSV。

## 限制

- 没有 OCR、拍照识别或发票验真。
- 没有云同步，多设备之间不会自动共享数据。
- CSV 是文本导出，不会直接生成 `.xlsx` 文件。
- 浏览器预览用于验证交互和业务逻辑，不完全等同于微信运行时。

## 发布建议

- 发布前在微信开发者工具中检查真机预览、存储权限和剪贴板体验。
- 根据团队报销规则调整默认类别、项目和报销标签。
- 如需云同步，应单独设计鉴权、数据加密、导入导出和隐私说明。

## English

Receipt Vault is a local-first WeChat Mini Program with a zero-build browser preview. It helps individuals and small teams capture receipts, reimbursement notes, and lightweight personal finance records without a backend.

The first screen is the actual tool: add a receipt, filter by tags or month, review monthly totals, prepare a reimbursement pack, and copy CSV text for spreadsheets or reimbursement systems.

### Features

- Manually record merchant, amount, date, category, project, note, tags, and reimbursement status.
- Edit and delete local receipt records.
- Filter by search text, tags, month, category, project, and reimbursement status.
- View monthly summaries, category summaries, filtered totals, and receipt counts.
- Build a reimbursement pack from checked items or receipts tagged with `报销`.
- Export the current filtered list as CSV text.
- Store data locally with WeChat sync storage or browser `localStorage`.
- No backend, no account system, and no network dependency.

### Import Into WeChat DevTools

1. Open WeChat DevTools.
2. Choose Import Project.
3. Select the repository root as the project directory.
4. Use a test AppID or `touristappid`.
5. Open `pages/index/index` and start using the receipt tool.

No npm build or `miniprogram_npm` step is required.

### Browser Preview

Open `browser-preview/index.html` directly, or serve the repository root with any static server and visit `/browser-preview/`.

The browser preview is intended for quick review and automated checks. Data is stored in the current browser's `localStorage`.

### Tests

The project uses Node.js built-in tests and has no third-party runtime dependency.

```bash
npm test
npm run check
```

The CI workflow runs `npm test` and syntax checks for the shared core, browser preview script, and smoke tests.

### Privacy And Limitations

All data stays on the local device by default. The project does not include a backend or call external APIs. Clearing WeChat storage or browser site data will remove saved receipts.

Current limitations: no OCR, no invoice verification, no cloud sync, and CSV text export only. The browser preview validates the shared logic and basic interaction, but it is not a full WeChat runtime replacement.

## License

MIT
