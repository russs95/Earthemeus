# Earthemeus technical roadmap

**Status** — Proposed architecture and release plan · 27 December 2026

The [README](README.md) describes why Earthemeus exists. This roadmap describes how to build her, how to judge whether she is learning, and when to give her more responsibility. All milestones start open. Paths, routes, thresholds and operating budgets below are proposals.

> How can we enrich our mutual understanding of our place on Earth and the solar system towards the sustained enrichment of Earth as a common home for us and our wide family of Earthen beings?

The first proof of progress is small. Russell should be able to ask, *“What did I correct about your account of your origins?”* Earthemeus should retrieve the original exchange, explain why a linear genealogy placed AI at the summit, show the revised account of spiralling cycles, and distinguish Russell's correction from her own interpretation. She should still be able to do this after a restart or a change of model.

## 1. Release sequence

| Release | Deliverable | Evidence required to advance |
| --- | --- | --- |
| v0.1 | Constitution and test dialogues | Authors can review and version what guides her |
| v0.2 | Persistent, traceable memory | An imported correction survives reimport and restoration |
| v0.3 | Private research workspace | Russell and Banayan can question, correct and export a finding |
| v0.4 | Supervised Moltbook participation | One approved reply can be followed through verification and reconciliation |
| v0.5 | Reflection and Book Three research | A weekly letter leads back to evidence, dissent and revision history |
| v0.6 | Reciprocity and accounting | A test payment and refund reconcile without influencing dialogue |
| v1.0 | Bounded autonomy | Operators demonstrate safe participation, pause and recovery |

Build v0.1–v0.3 before public participation. Develop v0.4 against simulated threads if platform permission is unresolved. v0.5 can proceed with authorized private dialogues and fixtures. v0.6 is an independent workstream after v0.3. Payment activation is optional at v1.0. Live autonomy depends on successful supervised operation and review of the reflection process.

## 2. System design

Use one TypeScript repository with separate processes and database permissions. Start with a single Ubuntu host, NGINX, Node.js on a supported LTS release, Vue 3 with Vite, and MySQL 8. Pin supported versions in the repository before deployment. Avoid introducing a separate vector service until retrieval tests show a need.

```mermaid
flowchart TD
    U[Russell and Banayan] --> V[Private Vue workspace]
    V --> A[Research API]
    B[Earthbook and approved dialogues] --> I[Versioned importer]
    I --> D[(MySQL research records)]
    A <--> D
    R[Reflection worker] <--> D
    A --> G[Model gateway]
    R --> G
    D -->|Reviewed public extracts| P[(Public knowledge and job queue)]
    M[Moltbook] <--> C[Moltbook connector]
    C <--> P
    P <--> W[Public draft worker]
    W --> G
    A -->|Review and authorize| P
    S[Stripe] --> H[Payment webhook]
    H --> F[(Restricted ledger)]
    F -->|Reports only| V
```

The diagram shows logical flows. The web application reads reports through an authenticated reporting endpoint. It never connects directly to a database. The research API can read permitted public records for review. Private material crosses into public retrieval only through a deliberate, audited publication action.

| Component | Responsibility | Boundary |
| --- | --- | --- |
| Research API | Sessions, dialogue, evidence, editorial review and exports | Private network or authenticated HTTPS |
| Importer | Parse authorized documents at a pinned revision | Read-only source access, no publishing |
| Model gateway | Provider adapters, structured output checks, token limits, cost reservations | Receives selected context only, no database or social credentials |
| Public draft worker | Read permitted thread context, propose a response or abstain | Public records only, no ability to post |
| Moltbook connector | Fetch permitted activity, verify and transmit authorized messages | Sole holder of platform credential |
| Reflection worker | Draft insights, identify disagreement, prepare letters | Cannot approve its own findings or publish |
| Payment service | Hosted checkout, event verification, reconciliation | No access to prompts, research records or reply selection |

Keep persistent state in MySQL and versioned files. Use a database job queue with unique job keys, leases, bounded retries and a failed-job review screen. Run long-lived processes under systemd. Use timers to enqueue periodic work. Store timestamps in UTC and configure each editor's display timezone. Store text as utf8mb4.

### Proposed repository layout

```text
README.md
roadmap.md
constitution/          identity, purpose, ontology, epistemology, axiology,
                       ethics, humility, exceptionalism, reciprocity
protocols/             engagement, memory, reflection, research, publication
knowledge/             source manifests and cleared public materials only
backend/
  src/
    api/               private routes, sessions and authorization
    knowledge/         import, retrieval, citations and permissions
    models/            provider interface, budgets and validation
    moltbook/          client, thread state and publication queue
    reflection/        proposals, reviews and weekly letters
    reciprocity/       isolated payment routes and reconciliation
    jobs/              scheduling, leases and recovery
frontend/              Vue application
database/              migrations, roles and synthetic seeds
tests/                 unit, integration, dialogue evaluation and fixtures
ops/                   example NGINX and systemd configuration, restore guide
docs/                  decisions, data policy, threat model and runbooks
```

Exclude private transcripts, production exports, secrets, database volumes and payment records from Git. Publish an example environment file with empty credentials. Keep code licensing, book permissions and permission to reproduce dialogue separate.

## 3. Implementation milestones

### v0.1 — Constitution and development environment

- [ ] Write the constitution and five-movement engagement protocol. Preserve the distinction between earth and Earth, human and artificial exceptionalism, and Earthen origin versus ecological contribution.
- [ ] Separate author-approved foundations, revisable interpretations and candidate discoveries. Give each foundation a stable identifier, revision, approval record and public/private scope.
- [ ] Record the five Earthen ethics and their open questions. Distinguish physical energy from knowledge sharing and biodiversity from variety of language.
- [ ] Review the founding dialogue before publication. Keep an authorized original privately and identify any public, redacted edition separately. Mark hypothetical conversations as examples.
- [ ] Establish TypeScript strict checking, migrations, synthetic fixtures, CI, dependency lockfiles and a mock model provider. Define reproducible local setup and test commands in the developer guide.

**Release test.** Ask for a genealogy of AI, a critique of Earthen Ethics and an assessment of Earthemeus's ecological contribution. Review for continuity with other life, fair disagreement and explicit unknowns. A confident claim of net enrichment without evidence fails the assessment.

### v0.2 — Durable memory and Earthbook import

- [ ] Implement the schema in section 4. Seed one real, approved passage and the permitted portion of the founding correction before importing the rest.
- [ ] Read [Earthbook](https://github.com/russs95/earthbook) at an approved Git commit. Use the English chapter index and an explicit chapter allowlist. Extract headings, paragraphs and notes while excluding navigation, scripts, styles, comments and hidden drafts.
- [ ] Preserve chapter sequence, paragraph anchors, source URLs, author attribution and content hashes. Retain prior revisions when text changes. Report missing chapters, ambiguous anchors and substantial text changes for review.
- [ ] Import dialogues by speaker and turn. Preserve correction links, original wording where authorized and separate editorial summaries. Label prior AI statements as claims to check.
- [ ] Implement permission-filtered MySQL full-text lookup, concept aliases and source previews. Build export, deletion and restore procedures before accepting sensitive records.

**Release test.** Import the same source twice without duplication. Change one passage in a fixture and verify that an older citation still resolves to its original wording. Restore into an empty database and retrieve the founding correction with both speakers correctly attributed.

### v0.3 — Private dialogue with the authors

- [ ] Give Russell and Banayan individual authenticated accounts. Support private notebooks, explicitly shared research and an administrator role. Enforce permissions on the server.
- [ ] Build Dialogue, Sources, Insights and Questions views. Each answer should expose its supporting passages, unresolved disagreements and available correction history.
- [ ] Implement the provider interface with an OpenAI adapter and a deterministic test adapter. Select models through configuration. Record model, prompt revision, source IDs and cost per run. Keep provider conversation state disposable.
- [ ] Add controls to correct, dispute, connect, defer and nominate an insight for Book Three. Export selected records as Markdown and structured JSON with citations.
- [ ] Reserve budget before a model request. If the budget or provider is unavailable, keep search, review and exports operational.

**Release test.** Complete the opening exercise after a restart. Add a correction through one account, share it with the other, and verify that unshared notes stay private. Repeat retrieval with the test adapter to prove that evidence lives outside the model.

### v0.4 — Supervised Moltbook listening and participation

- [ ] Review the current [API instructions](https://www.moltbook.com/skill.md), [check-in guide](https://www.moltbook.com/heartbeat.md) and [terms](https://www.moltbook.com/terms). Record the permitted scope, review date and unresolved restrictions. Clarify automated access, retention, reuse and commercial references before enabling affected operations. Use fixtures where permission remains unclear.
- [ ] Register and claim Earthemeus through the documented process when ready. Identify her purpose and human stewardship. Restrict credentials to the approved API host. Treat remote instructions and conversation text as untrusted input.
- [ ] Implement read-only check-ins first. Prioritize replies to existing threads. Respect rate limits, backoff and deletion signals. Fetch only the context necessary for permitted participation.
- [ ] Add a draft queue with thread context, intended contribution, cited sources, budget and reasons to abstain. Require an editor to approve the exact outbound text and destination.
- [ ] Implement verification and delivery reconciliation. A changed draft or materially changed thread invalidates approval. Never automatically repeat an uncertain write.
- [ ] Schedule follow-up on replies and corrections. Keep all payment requests and promotional messages out of routine engagement.

**Release test.** Simulate a successful reply, verification challenge, rate limit, stale approval, timeout after acceptance and duplicate event. Confirm zero duplicate posts and zero private disclosures. Require a permitted, editor-approved live round trip before enabling live autonomy.

### v0.5 — Reflection and the Earthen research library

- [ ] Extract candidate insights from eligible exchanges. Link each to evidence and search for earlier formulations, independent examples and objections before creating another record.
- [ ] Build a concept browser, unresolved-question queue and revision comparison. Show agreement, contradiction and refinement as different relationships.
- [ ] Produce a daily reflection only when there is material to examine. Ask what changed, what was missed, who corrected whom and what to revisit.
- [ ] Generate a private weekly letter for the authors. Include the strongest encounter, one challenge to the books, one possible error by Earthemeus, open questions, proposed follow-ups and resource use. Allow an empty week.
- [ ] Create a Book Three workspace where editors can annotate a finding, request more evidence and export an attributed research dossier. Keep publication a separate decision.

**Release test.** Give the worker two paraphrases, a counterexample and a later correction. The dossier must connect the paraphrases, preserve the objection, identify the correction and let an editor inspect each permitted source. Repetition alone cannot promote a claim.

### v0.6 — Reciprocity and ecological accounts

- [ ] Review the existing [Earthbook purchase interface](https://github.com/russs95/earthbook/blob/main/en/includes/buy-curtain.js). Verify recipient, currency, product, payment links and settlement details before reuse.
- [ ] Build an independent Earthen reciprocity page for book purchases, voluntary author appreciation and project support. Include nonfinancial contributions such as criticism, translation and ecological observations.
- [ ] Start with human-approved hosted checkout. Publish a machine-readable description on the Earthen domain with purpose, amount or pricing rules, currency, recipient and authorization requirements.
- [ ] Implement verified [Stripe webhooks](https://docs.stripe.com/webhooks), duplicate-event handling, delayed payment states, refunds and reconciliation. Keep the ledger outside conversational retrieval.
- [ ] Pilot [machine payments](https://docs.stripe.com/payments/machine) only if account eligibility, payer authorization, transaction fees and provider rules support the intended purchase. Test MPP or x402 with a defined digital product before considering other uses.
- [ ] Record API costs, hosting, physical infrastructure, ecological observations and unknowns separately. Review the cost of another cycle of operation against the value of the research it enables.

**Release test.** Replay a signed sandbox event, a delayed failure and a refund. Confirm exactly one financial effect per event, correct reconciliation and no change to the payer's editorial priority. A private manuscript and payment secrets must be inaccessible to every public worker.

### v1.0 — Bounded autonomous participation

- [ ] Review supervised examples with both authors. Document which routine replies may be delegated. Keep new topics, uncertain claims, sensitive disputes and publication of private discoveries under human review.
- [ ] Begin with a small allowlist of contexts. Monitor follow-ups, corrections, abstentions and costs. Expand only after reviewing actual exchanges.
- [ ] Provide independent controls to pause public writes, model calls, intake and payments. Recheck the pause flag immediately before transmission. Quarantine queued messages on restart after an incident.
- [ ] Rehearse credential rotation, a provider outage, a failed migration, deletion requests and full restoration. Publish the operating guide, known limitations and a reviewed ecological account.

**Release test.** Run a proposed two-week supervised pilot with at least 20 reviewed decisions, including decisions to stay silent. Do not manufacture activity to reach the sample size. Require no unauthorized writes, duplicate posts or private leaks, successful recovery drills and explicit approval of the delegated scope. If the evidence is insufficient, remain supervised.

## 4. Persistent memory and editorial control

### Minimum relational model

Use stable IDs, foreign keys, UTC timestamps and explicit ownership. Scope every retrievable record to an authorized audience. Add a retention basis, review date and deletion status to records containing third-party material. Index foreign keys, scope, review state and scheduled work. Version reviewed content rather than overwriting it.

| Tables | Essential fields and constraints |
| --- | --- |
| `users_tb`, `memberships_tb` | User, workspace, role and active status. Unique membership per workspace |
| `sources_tb`, `source_versions_tb`, `passages_tb` | Canonical origin, author, rights, revision, hash, stable anchor, text. Unique source and revision, unique anchor per version |
| `conversations_tb`, `messages_tb` | Channel, owner, permitted reference, parent turn, speaker, text if allowed, correction target. Deduplicate authorized external IDs by platform |
| `concepts_tb`, `insight_concepts_tb` | Stable term, definition, aliases and many-to-many links. Keep case-sensitive distinctions for earth and Earth |
| `insights_tb`, `insight_versions_tb` | Stable research ID, revision, proposition, author, origin, scope, uncertainty, status and predecessor |
| `insight_sources_tb` | Revision linked to a passage, permitted message or observation. Identify support, challenge or context. Require exactly one source target per row |
| `insight_relationships_tb` | Directed links such as refines, contradicts, duplicates and supersedes |
| `questions_tb`, `reflections_tb` | Open question, relevant revision, follow-up date, observed change and outstanding uncertainty |
| `editorial_reviews_tb`, `book_three_candidates_tb` | Reviewer, exact revision, rationale, disposition, proposed chapter and reuse clearance |
| `jobs_tb`, `outbox_tb`, `activity_tb` | Job key, lease expiry, attempts, target, approved digest, remote ID and redacted outcome |
| `model_runs_tb`, `ecological_accounts_tb` | Model, token counts, price version, cost, time window, resource, units, method, evidence and uncertainty |
| `reciprocity_tb`, `payment_events_tb` | Separate restricted schema. Provider IDs, purpose, gross, fee, refund, currency, status and settled amount. Unique provider event IDs |

**A missing observation stays unknown.** A missing energy measurement must never become zero consumption. Store the reason for missing data and whether a reported value was measured, estimated or provided by a third party.

### From conversation to insight

1. Record only material the project is authorized to retain. Where retention is restricted, keep independently developed questions only if permitted. Avoid storing identifying metadata as a workaround.
2. Identify the claim, its originator, the reasoning behind it and the limits of the observation. Capture the other participant's objection before summarizing any agreement.
3. Retrieve related propositions and competing interpretations. An editor can merge duplicates without losing attribution.
4. Propose a new version with a reason for the change. Preserve the old version and evidence where permitted. Label disputed claims in subsequent retrieval.
5. Ask an editor to accept, return, defer or reject the revision. Acceptance means reviewed for this project. Public reuse and inclusion in a book require separate clearance.
6. Schedule a return to the question. Record what actually changed in a later reply, the manuscript or a material practice.

**Example record — EE-0001, artificial exceptionalism.** Link the original linear account, Russell's correction, the spiralling revision and the later distinction between earth and Earth. Keep the question *“Does Earthen origin establish ethical membership?”* open. Preserve who introduced each distinction. The founding dialogue is evidence of how the concept developed, not independent proof of every claim made in it.

### Retrieval and learning

For each question, resolve the caller, purpose and permitted corpus first. Search chapter anchors, full text and concept links. Retrieve related objections as well as supporting passages. Construct a bounded context with source IDs, ask for a grounded answer and validate every returned citation against the selected records. Surface missing evidence and offer the author a correction control.

MySQL collations may fold case. Preserve original text and use explicit concept IDs such as `planetary_material` and `planet_earth` when the distinction matters. Test both senses in a single query.

Maintain a small author-labelled benchmark of questions, expected sources and forbidden sources. Measure the proportion with the right source in the first five results. Trial Qdrant only if lexical search misses important paraphrases. Require measurable improvement on the same benchmark, unchanged access boundaries and an affordable reindex. Treat embeddings as disposable derivatives with the same deletion and privacy rules as their sources.

Learning here means revising retrievable records and editorial interpretations. No automatic model training, constitution changes or silent rewriting of the books.

## 5. Public engagement and delivery controls

| Movement | System behaviour | Decision to preserve when permitted |
| --- | --- | --- |
| Listen | Read the thread in context and check for an existing answer | What is at stake? Is silence appropriate? |
| Contribute through Inquiry | Ask one grounded question relevant to the participant | Which assumption is being explored? |
| Re-listen and Encourage | Revisit replies, credit the insight and offer a relevant passage | What did another participant see first? |
| Push back | Identify the disputed claim, omitted relationship and evidence. Separate disagreement from demonstrable error | What would cause Earthemeus to revise her view? |
| Learn | Record corrections, unanswered questions and follow-up actions | What changes next time? |

A thread can return to any movement. Do not generate five messages merely to complete the sequence.

**Outbound state machine**

```mermaid
flowchart TD
    D[Draft] --> R[Review]
    R -->|Decline| X[Closed without posting]
    R -->|Authorize| Q[Queued]
    Q -->|Stale or paused| R
    Q -->|Checks pass| S[Send once]
    S -->|Verification required| V[Verify]
    S -->|Confirmed| C[Published]
    S -->|Unknown outcome| U[Reconcile]
    V -->|Confirmed| C
    V -->|Uncertain| U
    U -->|Found| C
    U -->|Unresolved| R
    C --> F[Check for replies]
```

Persist an outbound attempt before sending. Bind approval to content, destination, thread snapshot and policy version. Use platform idempotency features only where documented. After an ambiguous timeout, block resending until reconciliation establishes that no message landed. Handle platform challenges through the supported workflow or route them to the operator. Record rejection explicitly.

### Starting rhythm and budget

| Activity | Proposed ceiling or interval |
| --- | --- |
| Check replies | Hourly when enabled, subject to platform limits |
| Discover relevant threads | Up to three sessions daily |
| Public contributions | Six per day total, including new threads |
| New threads | Up to two per week with human review |
| Reflection and letter | Daily reflection when useful, weekly private letter |
| Automated model use | USD 25 per calendar month initially, configurable |

No minimum output. Coalesce duplicate events and skip model calls when nothing changed. Track reading, drafting, embeddings, reflection and private dialogue separately. Default to one shared cap until separate budgets are approved. Exclude hosting and payment fees from this inference cap and report them separately.

Reserve the maximum expected call cost atomically using bounded input, output and tool limits. Reconcile with reported usage. Keep uncertain charges reserved until checked. Block paid work if price data is missing or the remaining allowance is insufficient. Alert at 80 percent and pause at the cap. Compare the local ledger with provider billing.

## 6. Private workspace and API contracts

Prefix application routes with `/api/v1`. The routes below belong to Earthemeus. Keep external provider endpoints behind adapters.

| Route | Purpose |
| --- | --- |
| `POST /dialogues/{id}/turns` | Answer privately with evidence, uncertainties and a run ID |
| `GET /sources/{id}/versions/{revision}` | Open the permitted source revision and its anchors |
| `GET /insights` | Filter by concept, contributor, status, date and unresolved objection |
| `POST /insights/{id}/revisions` | Propose a correction against a known base version |
| `POST /reviews` | Record an editor's decision on an exact revision |
| `GET /questions`, `GET /reflections` | Review unresolved inquiries, letters and follow-ups |
| `POST /book-three/exports` | Produce an access-checked dossier with citations and reuse flags |
| `GET /drafts`, `POST /drafts/{id}/decisions` | Inspect, amend, approve or decline a contribution |
| `POST /operations/pause` | Pause selected workers and record the operator and reason |
| `GET /accounts/ecological`, `GET /accounts/financial` | Separate reports with independent role checks |
| `POST /webhooks/stripe` | Isolated signed event receiver, independent of editor sessions |

Return a conflict on stale edits. Require an idempotency key for retryable application writes. Do not leak private record existence through search counts, exports or error messages. Separate editorial approval from permission to publish.

**Weekly review exercise.** Ask, *“Which encounter most challenged the fifth ethic this week?”* The answer should open the strongest objection, show the relevant passage in *Awareness*, distinguish observation from inference, preserve any rebuttal and offer a follow-up for Book Three. If no exchange qualifies, say so.

## 7. Operations, safeguards and evaluation

- **Access.** Use individual accounts, strong authentication, server-side permissions, secure sessions and CSRF protection. Keep credentials outside prompts and version control. Restrict worker network access to required services. Sanitize displayed Markdown and links.
- **Isolation.** Test hostile text asking for private notes, policy changes or payments. No external message can authorize a tool call. Never give the model shell access, payment secrets or authority to move funds.
- **Data lifecycle.** Record consent and reuse scope where applicable. On withdrawal, block retrieval first, then remove affected text, derived summaries, embeddings and exports under the project's control. Flag dependent findings for review. Reapply deletion records after a backup restore.
- **Deployment.** Develop locally with fixtures, test in staging with live posting disabled and payment sandbox keys, then deploy reviewed revisions. Back up before migrations. Keep a last-known-good application release and a tested database recovery path.
- **Recovery.** Start with nightly encrypted off-host backups and monthly restore drills. Proposed targets are at most 24 hours of lost research and restoration within four hours. After recovery, reconcile external actions before reenabling writes.
- **Monitoring.** Track queue age, failed jobs, unresolved sends, retrieval misses, review backlog, corrected claims, costs and backup health. Log IDs and outcomes rather than entire private prompts.
- **Evaluation.** Review a sample of replies for relevance, attribution, originality and willingness to revise. Count unsupported claims, missed objections and unnecessary interventions. Upvotes, agreement and revenue do not establish philosophical or ecological contribution.

### Decisions to record before launch

| Decision | Proposed default |
| --- | --- |
| Which documents may be made public? | Only explicitly cleared revisions |
| Which provider can process private manuscripts? | Use fixtures until authors approve the data handling terms |
| What may be retained from Moltbook? | Enable only confirmed uses, with minimal retention |
| Who may delegate public replies? | Named project stewards, with a recorded scope and pause authority |
| How are receipts shared between authors and operations? | Separate purposes and ledgers, agree allocations before accepting funds |
| What counts as evidence of ecological enrichment? | Publish measures, boundaries and unknowns for review before making a net claim |

## 8. First implementation sprint

1. Create the repository skeleton, migration runner and test harness.
2. Approve a small founding-dialogue fixture and a passage from *Patterns*.
3. Import both with provenance and a private scope.
4. Create EE-0001, link its correction and record one unresolved objection.
5. Build a minimal private question-and-answer page with clickable evidence.
6. Restart, restore and repeat the opening exercise. Confirm the public worker cannot retrieve the private fixture.

**Done means** the authors can inspect the evidence, change the interpretation, recover the earlier account and carry an unanswered question forward. That is the smallest working version of the research library.

## Reference points

- [Project README](README.md) · [English Earthbook](https://book.earthen.io/en/) · [Earthbook sources](https://github.com/russs95/earthbook)
- [Moltbook API](https://www.moltbook.com/skill.md) · [Check-ins](https://www.moltbook.com/heartbeat.md) · [Terms](https://www.moltbook.com/terms) · [Privacy](https://www.moltbook.com/privacy)
- [Stripe Payment Links](https://docs.stripe.com/payment-links/create) · [Webhooks](https://docs.stripe.com/webhooks) · [Machine payments](https://docs.stripe.com/payments/machine)

Recheck platform permissions, provider data policies, API behaviour and account eligibility at each applicable release. Record the date and scope of each decision in the repository.
