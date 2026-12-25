# Waymark

Waymark helps coding agents find repository documentation without interpreting
the agent's task.

## Language

**Coding Agent**:
The caller that decides which documentation criteria matter for its current
task and queries Waymark with those criteria.
_Avoid_: User, Waymark agent

**Document Discovery**:
The guided, incremental process a **Coding Agent** starts with to find relevant
**Waymark Documents**. Waymark offers **Vocabulary** to narrow the results
when needed, and the agent decides what to read and when to proceed.
_Avoid_: Document Loading, semantic search

**Waymark Configuration**:
The repository-wide declaration of **Vocabulary**, rules for recognizing and
validating **Waymark Metadata**, and paths to ignore during **Document Loading**.
_Avoid_: Package configuration, document index

**Vocabulary**:
The **Document Scopes**, **Document Kinds**, and **Document Tags** declared
in the **Waymark Configuration**, including their descriptions.
_Avoid_: Document metadata, used identifiers

**Document Loading**:
The process of collecting and classifying candidate Markdown and MDX files
across the repository or within a selected directory. It yields **Waymark
Documents** and **Unregistered Documents** or reports validation errors.
_Avoid_: Document Discovery, indexing

**Document Classification**:
The determination of whether a candidate file is a **Waymark Document**, an
**Unregistered Document**, or invalid under the **Waymark Configuration**.
_Avoid_: Document Discovery, registration

**Waymark Document**:
A repository Markdown or MDX file that declares valid **Waymark Metadata**.
_Avoid_: Indexed document, registered file

**Unregistered Document**:
A candidate Markdown or MDX file with no **Waymark Metadata** recognized under
the **Waymark Configuration**. Malformed frontmatter or invalid metadata
causes a validation error.
_Avoid_: Invalid document, missing document

**Waymark Metadata**:
The frontmatter declaration that identifies a Markdown or MDX file as a
**Waymark Document**. It specifies a **Document Kind** and **Document
Description** and may include **Document Scopes** and **Document Tags**.
_Avoid_: Document attributes, index fields

**Document Scope**:
An optional part of a repository to which a Waymark Document applies. A
document may apply to multiple scopes regardless of where its file is stored.
_Avoid_: Document location, directory

**Unscoped Document**:
A **Waymark Document** with no **Document Scope**. It is eligible for
repository-wide selection and excluded by any explicit scope selection.
_Avoid_: Unregistered Document, global document

**Document Kind**:
The single primary role of a Waymark Document, expressing why a coding agent
would read it.
_Avoid_: Document type, kind tag

**Document Tag**:
An optional subject facet of a Waymark Document, expressing what the document
is about. A document may have any number of tags.
_Avoid_: Kind, label

**Document Description**:
A concise selection cue stating a Waymark Document's contents and scope so a
coding agent can decide whether to open it.
_Avoid_: Summary, agent instruction

**Content Pattern**:
An optional regular expression used to include or exclude metadata-selected
Waymark Documents by their Markdown bodies.
_Avoid_: Content Query, semantic query

**Metadata Filter**:
Explicit criteria supplied by a coding agent to select Waymark Documents by
Document Scope, Document Kind, and Document Tag.
_Avoid_: Relevance query, search prompt

**Waymark Retro**:
A task-bound review of one coding-agent session's complete interaction with
Waymark that identifies evidence-backed discovery problems and proposes fixes.
It is read-only unless a user separately approves follow-up changes.
_Avoid_: Documentation audit, Discovery Retrospective
