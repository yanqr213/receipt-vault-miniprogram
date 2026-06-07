# Changelog

All notable changes to this project will be documented in this file.

## [0.1.0] - 2026-06-07

### Added

- Initial WeChat Mini Program for local receipt and reimbursement management.
- Zero-build browser preview under `browser-preview/`.
- Shared business core in `common/receiptCore.js`.
- Manual receipt entry with merchant, amount, date, category, project, tags, note, and reimbursement status.
- Edit, delete, filtering, monthly summaries, category summaries, reimbursement pack, and CSV export.
- Local storage adapters for WeChat sync storage and browser-style storage.
- Node built-in smoke tests covering core workflows.
- GitHub Actions CI for tests and syntax checks.
