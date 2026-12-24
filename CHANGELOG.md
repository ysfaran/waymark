# Changelog

All notable changes to Waymark are documented in this file.

## [0.6.1](https://github.com/ysfaran/waymark/compare/v0.6.0...v0.6.1) (2026-12-24)


### Documentation

* **readme:** show how Waymark steers agents to relevant docs ([#38](https://github.com/ysfaran/waymark/issues/38)) ([2d3a6b4](https://github.com/ysfaran/waymark/commit/2d3a6b45b8413f5b50c93cf2a2fdb37ce547ab50))

## [0.6.0](https://github.com/ysfaran/waymark/compare/v0.5.0...v0.6.0) (2026-12-17)


### ⚠ BREAKING CHANGES

* **cli:** Put the category before --scopes in waymark show. Replace waymark show --scopes backend tags with waymark show tags --scopes backend.
* **cli:** Waymark's `ignore` list now uses Git ignore syntax. For root-only matches, replace `*.md` with `/*.md` and `vendor/` with `/vendor/`. To ignore files directly under `docs` while keeping subdirectories visible, follow `docs/*` with `"!docs/*/"`.

### Features

* **cli:** support space-separated lists and Git ignore rules, bundle the CLI ([#36](https://github.com/ysfaran/waymark/issues/36)) ([f7964c7](https://github.com/ysfaran/waymark/commit/f7964c746140be39be5b395f7cdbed568914fe04))

## [0.5.0](https://github.com/ysfaran/waymark/compare/v0.4.1...v0.5.0) (2026-12-15)


### ⚠ BREAKING CHANGES

* **cli:** find --query and -q have been removed. Use --grep with a regular expression.

### Features

* **cli:** replace document queries with grep filters ([#26](https://github.com/ysfaran/waymark/issues/26)) ([f9f096c](https://github.com/ysfaran/waymark/commit/f9f096c585c34cc7cc9b256122105f22dce9c380))


### Miscellaneous Chores

* **release:** restore the beta version line ([#28](https://github.com/ysfaran/waymark/issues/28)) ([2e7964b](https://github.com/ysfaran/waymark/commit/2e7964b5c52e2233c5e34f7520703877c3f48161))

## [0.4.1](https://github.com/ysfaran/waymark/compare/v0.4.0...v0.4.1) (2026-09-30)


### Bug Fixes

* **cli:** ignore agent instructions and installed skills by default ([#19](https://github.com/ysfaran/waymark/issues/19)) ([b7f19e8](https://github.com/ysfaran/waymark/commit/b7f19e8b8f05ece75b9358daf71b7d0852cd88a8))

## [0.4.0](https://github.com/ysfaran/waymark/compare/v0.3.1...v0.4.0) (2026-09-29)


### Features

* **skills:** add Waymark retrospective ([#17](https://github.com/ysfaran/waymark/issues/17)) ([28c0705](https://github.com/ysfaran/waymark/commit/28c0705f1350e9ad69c87294ddfc8d614f0eca6f))

## [0.3.1](https://github.com/ysfaran/waymark/compare/v0.3.0...v0.3.1) (2026-09-26)


### Bug Fixes

* **cli:** support root document inventory ([#14](https://github.com/ysfaran/waymark/issues/14)) ([6c61727](https://github.com/ysfaran/waymark/commit/6c617278dc20bf938f3ef07c0975893483de9825))

## [0.3.0](https://github.com/ysfaran/waymark/compare/v0.2.2...v0.3.0) (2026-09-25)


### Features

* **cli:** add document scope option ([#12](https://github.com/ysfaran/waymark/issues/12)) ([2a6b67f](https://github.com/ysfaran/waymark/commit/2a6b67f00244de004a0c1eb47548ace90a720e7d))

## [0.2.2](https://github.com/ysfaran/waymark/compare/v0.2.1...v0.2.2) (2026-09-18)


### Bug Fixes

* **cli:** align help text with documentation ([#10](https://github.com/ysfaran/waymark/issues/10)) ([dbabc14](https://github.com/ysfaran/waymark/commit/dbabc14244d775cc8a38166d11a386674e282610))

## [0.2.1](https://github.com/ysfaran/waymark/compare/v0.2.0...v0.2.1) (2026-08-13)


### Documentation

* **readme:** explain where Waymark fits ([ffe25dc](https://github.com/ysfaran/waymark/commit/ffe25dc15f1651519ad34e9e67f7fee90c69ef62))

## [0.2.0](https://github.com/ysfaran/waymark/compare/v0.1.1...v0.2.0) (2026-08-03)


### Features

* **cli:** change require-tags shorthand to -T ([#3](https://github.com/ysfaran/waymark/issues/3)) ([70a95f6](https://github.com/ysfaran/waymark/commit/70a95f6f876e4b48040d778d15bc9189c6020646))

## [0.1.1](https://github.com/ysfaran/waymark/compare/v0.1.0...v0.1.1) (2026-08-03)


### Features

* **cli:** add Waymark documentation discovery CLI ([ea0e515](https://github.com/ysfaran/waymark/commit/ea0e515479b323448b2a76c84c343ea314786093))

## 0.1.0 (2026-07-31)

- Initial public release.
