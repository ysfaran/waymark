---
kind: adr
description: Explains why repositories require scopes on every Waymark Document or disable them entirely
tags: [architecture, waymark-config, waymark-documents, waymark-metadata]
---

# Enable scopes repository-wide

When only some documents have scopes, choosing a scope during Document
Discovery can hide relevant documents from every available choice.
Repositories therefore require at least one declared scope on every Waymark
Document by default, or disable scopes and skip that step entirely.

This supersedes the optional-scope rule in [ADR 0005](0005-use-explicit-flat-document-scopes.md).
Scopes remain flat and explicit. A repository can declare a shared or temporary
scope during migration. It matches like any other scope.
