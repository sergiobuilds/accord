# Vendor & Derived Third-Party Notices

This directory preserves upstream license texts for third-party code or templates whose patterns and verification scripts were adapted into Accord. Whenever a vendored or derived component is updated, record the changes in this file in the same commit.

See [THIRD_PARTY_NOTICES.md](../THIRD_PARTY_NOTICES.md) for the complete list of third-party components and licenses.

| Directory | Upstream Source | Modifications in Accord |
|---|---|---|
| `deepseek-harness/` | [deepseek-ai/deepseek-harness](https://github.com/deepseek-ai/deepseek-harness) (MIT License, preserved in `vendor/deepseek-harness/LICENSE`) | `LICENSE` is unmodified. Derived repository governance scripts in `scripts/` (`check-docs.py`, `check-code.py`, `check-file-layout.py`, `check-public-text.py`) and `.github/` (`workflows/public-text.yml`, `pull_request_template.md`) were adapted for Accord's Blood, React 19, and PostgreSQL repository layout, public-text rules, and CI workflows. |
