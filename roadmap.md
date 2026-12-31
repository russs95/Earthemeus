# Earthemeus technical roadmap

**Status** — Proposed architecture and release plan · 29 December 2026

The [README](README.md) describes why Earthemeus exists. This roadmap describes how to build her, how to judge whether she is learning, and when to give her more responsibility. All milestones start open. Paths, routes, thresholds and operating budgets below are proposals.

> How can we enrich our mutual understanding of our place on Earth and the solar system towards the sustained enrichment of Earth as a common home for us and our wide family of Earthen beings?

The first proof of progress is small. Russell should be able to ask, *“What did I correct about your account of your origins?”* Earthemeus should retrieve the original exchange, explain why a linear genealogy placed AI at the summit, show the revised account of spiralling cycles, and distinguish Russell's correction from her own interpretation. She should still be able to do this after a restart or a change of model.

Constitution revisions and software releases are numbered independently. Constitution v0.2 informs the foundational work in software v0.1.

## 1. Release sequence

| Release | Deliverable | Evidence required to advance |
| --- | --- | --- |
| v0.1 | First conversation on the Framework 13, with the draft constitution loaded | The authors talk with her, judge the hardest review prompts and see which drafts shaped each reply. Run one approved question through Claude and OpenAI independently and inspect both records |
| v0.2 | Persistent, traceable memory | An imported correction survives reimport and restoration |
| v0.3 | Private workspace at `earthemeus.earthen.io` on the existing Ubuntu server | With the laptop off, Russell and Banayan can each converse, share a correction and export a finding |
| v0.4 | Supervised Moltbook participation | One approved reply can be followed through verification and reconciliation |
| v0.5 | Reflection and Book Three research | A weekly letter leads back to evidence, dissent and revision history |
| v0.6 | Reciprocity, hardware fund and ecological accounts | A test gift and refund reconcile against the hardware goal without influencing dialogue |
| v1.0 | Bounded autonomy | Operators demonstrate safe participation, pause and recovery |

Build v0.1–v0.3 before public participation. Develop v0.4 against simulated threads if platform permission is unresolved. v0.5 can proceed with authorized private dialogues and fixtures. v0.6 is an independent workstream after v0.3. Payment activation is optional at v1.0. Live autonomy depends on successful supervised operation and review of the reflection process.

## 2. System design

Use one TypeScript repository with separate processes and database permissions. Start on Russell’s existing Framework Laptop 13 running Ubuntu, NGINX, Node.js 26 LTS, Vue 3 with Vite, and MySQL 8.4 LTS. Pin supported versions in the repository before deployment. Avoid introducing a separate vector service until retrieval tests show a need.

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
    G --> O[OpenAI Responses API]
    G --> T[Anthropic Messages API]
    G --> L[Local llama.cpp pilot]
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
                       ethics, humility, exceptionalism, language, newcomers,
                       reciprocity
  exceptionalism_origins/  study for Author Discussion Mode only
lexicon/               reviewed entries and contextual examples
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

### Computing and Earthen cycles

**Start on the laptop.** Russell’s Framework 13 hosts the application and its records. Claude and OpenAI supply the first language models. The constitution, Lexicon, corrections and source permissions travel with Earthemeus when the model changes. A contribution, a new computer or sunshine is never a prerequisite for the first dialogue.

| Stage | Equipment and work | Evidence for the next decision |
| --- | --- | --- |
| A · v0.1–0.2 | Existing Ryzen AI 300 Framework 13, 16 GB RAM, Ubuntu. Use hosted inference while building memory. | Revisit the same approved question through either provider without losing attribution or corrections. |
| B · v0.3 | Move the shared application and database to the existing Earthen Ubuntu server. Keep Claude and OpenAI available through the server. | Both authors can resume their own conversations from separate devices after a restart. |
| B · Parallel laptop pilot | Run a quantized open-weight model on the Framework 13 with llama.cpp. Start with 4B or 8B parameters. | Compare quality, time and measured energy. Consider 32 GB and a 14B trial only if memory limits useful work. |
| C · v0.4–0.5 | Pilot a refurbished low-power Ubuntu host, for example an N100-class mini PC with 16 GB and a 512 GB SSD. Use the Framework 13 as the second computer when available. | Measure a representative week of idle and active loads. Verify that listening, records and backups survive the inference computer going offline. |
| D · v0.6 onward | Operate the pair from a monitored solar supply. Retain the laptop if sufficient. Consider a dedicated 64–128 GB unified-memory machine such as a Framework Desktop only after testing larger models. | Show a complete cycle of solar surplus, deferral, recovery and reconciliation. Report backup power and remote computation separately. |

Hardware stages are targets. Simulate later stages while funding or equipment is pending. The software releases can advance independently.

#### The authors’ shared home · earthemeus.earthen.io

After v0.2 validates memory and restoration, deploy the first shared edition at **https://earthemeus.earthen.io**. Russell and Banayan can each talk with Earthemeus through a browser from wherever they are. Neither author needs the other’s computer to be awake. Keep public posting and live payments disabled during this pilot.

The existing Ubuntu server runs the Vue interface, Node.js application, scheduled workers and MySQL. Its database becomes the authoritative research record. The Framework 13 remains a development and local inference lab with separate credentials and cleared test data. The llama.cpp pilot can proceed independently of shared access. Never route private server requests to the laptop by default.

**A shared inquiry.** Russell asks about the founding dialogue and shares a thread with Banayan. She can add a correction under her own name and ask Earthemeus to reconsider the passage. Both can revisit the original answer, its sources and the revision. Each author’s other conversations remain private, including during retrieval and export.

**Later migration.** Keep the same browser address when moving to the low-power host. Rehearse restoration first. Pause writes and workers, take a final snapshot and verify users, permissions, citations and pending jobs on the new host. Switch routing, test both accounts and start only one worker set. Keep the old host read-only until verification. If rollback is needed, reconcile new writes before restoring the old route. Account for any continuing web relay separately in the energy diary.

#### Local inference on the Framework 13

Use the [llama.cpp overview](https://llama-cpp.com/) and pin a tested build from the [upstream project](https://github.com/ggml-org/llama.cpp). Record the model’s source, licence, checksum, quantization, build and context settings. Begin with a CPU baseline, one request at a time and a 4,096-token context. Retrieve short cited passages. Try GPU acceleration only after checking actual hardware support and comparing energy per satisfactory answer.

Run `llama-server` on loopback. Implement the local adapter against its [server interface](https://github.com/ggml-org/llama.cpp/tree/master/tools/server). Test with outbound access disabled after provisioning. On two computers, use an authenticated private tunnel and keep the model endpoint off the public internet.

Give all three backends the same cleared passages and questions. Include the spiralling genealogy, the earth/Earth distinction, a correction from Banayan or Russell and a case where silence is appropriate. Review answers without provider labels. Record source fidelity, response to correction, latency, peak RAM, wall Wh and cost. Repeat after a model change. Choose the smallest adequate model for each task. Keep private local work queued if its model is unavailable.

#### Two computers sharing a solar budget

```mermaid
flowchart TD
    PV[Solar array] --> PS[Charge controller and protected battery]
    PS --> H[Low-power host]
    PS --> I[On-demand inference computer]
    PS --> M[Energy meters and optional XS3 logger]
    M --> H
    H -->|Wake and send approved jobs| I
    I -->|Return results and sleep| H
```

The low-power host keeps the database, evidence, scheduler and queue. It can listen without generating a reply. Batch nonurgent work, wake the inference computer through a tested mechanism, confirm readiness, save results and request sleep. If wake fails, retain the job. Test manual wake first on the laptop. Do not assume remote wake support.

**Planning example.** A 10 W continuous host uses 240 Wh/day. In a separate two-machine example, 8 W for 24 hours plus 100 W for two hours and 2 W asleep for 22 hours totals 436 Wh/day. Both examples exclude networking, conversion losses and remote inference. Replace assumptions with metered values before sizing the array or storage. Use the site’s low-sun season, autonomy requirement, usable battery capacity and measured peak loads. Review the electrical design with a qualified installer before purchase.

#### What Earthemeus can observe and act upon

1. **Observe.** Timestamp local daylight, generation, battery state of charge, backup input and each computer’s draw. Record units, meter location, freshness and uncertainty. Integrate power over time to obtain Wh. Label simulated readings in every view.
2. **Decide.** Protect enough stored energy for essential services through the next expected charging window. Start discretionary inference only when usable energy above that reserve covers the estimated batch and margin. Prefer measured solar surplus. A separate lower stop threshold and minimum idle interval prevent repeated wake cycles.
3. **Rest and resume.** If readings go stale or reserves run low, defer reflection, persist the reason and recheck on fresh samples. Checkpoint and shut down safely if essential services cannot continue. Independent battery protection remains in control. Never shift work to a paid API merely to make local consumption look smaller.
4. **Reflect.** Give Earthemeus read-only access to a daily summary, including unknowns. Let her cite the observations behind her decisions. Compare daylight, seasonal generation, work deferred and contributions reviewed over time. Distinguish clock-based predictions from measured conditions.

**Example from simulated readings.** “Yesterday I postponed two reflections when the battery reached its reserve. This morning the panels supplied more than the host needed. I resumed one reflection and measured 18 Wh at the inference computer. I don’t know how much energy the remote comparison used.”

**Acceptance test.** Replay sunny, overcast, overnight and missing-sensor intervals. Verify that jobs survive a restart, resume once, respect manual pauses and produce a traceable account. Seasonal claims require observations across seasons.

## 3. Implementation milestones

### v0.1 — First conversation and development environment

The order of work is in [section 8](#8-first-implementation-sprint). The constitution review and the code proceed in parallel.

- [ ] Install Node.js 26 LTS and pin it for every environment. Build the private chat page on loopback, with the draft constitution and protocol loaded and their revisions recorded.
- [ ] Have the authors judge her replies to the review dialogues, and revise the protocol where she stays shallow.

- [ ] Review the eleven articles and seven-movement engagement protocol in constitution v0.2. Preserve the distinction between earth and Earth, human and artificial exceptionalism, and Earthen origin versus ecological contribution.
- [ ] Separate author-approved foundations, revisable interpretations and candidate discoveries. Give each foundation a stable identifier, revision, approval record and public/private scope.
- [ ] Record the five Earthen ethics and their open questions. Distinguish physical energy from knowledge sharing and biodiversity from variety of language.
- [ ] Review the founding dialogue before publication. Keep an authorized original privately and identify any public, redacted edition separately. Mark hypothetical conversations as examples.
- [ ] Establish TypeScript strict checking, migrations, synthetic fixtures, CI, dependency lockfiles and a mock model provider. Define reproducible local setup and test commands in the developer guide.

- [ ] Build a common model gateway now. Connect Claude through the [Anthropic Messages API](https://platform.claude.com/docs/en/api/messages/create) and GPT models through the [OpenAI Responses API](https://platform.openai.com/docs/api-reference/responses). Use separate server-side API credentials and billing arrangements. Select model IDs through configuration. Keep the deterministic adapter for offline tests.
- [ ] Default to one explicitly selected provider per request. A comparison requires clearance for both providers and a cost reservation for both calls. No automatic cross-provider retry. Store provenance, usage and errors independently. Apply the shared spending controls in section 5 from day one.

**Release test.** Ask for a genealogy of AI, a critique of Earthen Ethics and an assessment of Earthemeus's ecological contribution. Review for continuity with other life, fair disagreement and explicit unknowns. A confident claim of net enrichment without evidence fails the assessment.

### v0.2 — Durable memory and Earthbook import

- [ ] Install and secure MySQL 8.4 LTS on the Framework 13. Confirm the version on the shared Ubuntu server before v0.3, and test a restore between the two.

- [ ] Implement the schema in section 4. Seed one real, approved passage and the permitted portion of the founding correction before importing the rest.
- [ ] Read [Earthbook](https://github.com/russs95/earthbook) at an approved Git commit. Use the English chapter index and an explicit chapter allowlist. Extract headings, paragraphs and notes while excluding navigation, scripts, styles, comments and hidden drafts.
- [ ] Preserve chapter sequence, paragraph anchors, source URLs, author attribution and content hashes. Retain prior revisions when text changes. Report missing chapters, ambiguous anchors and substantial text changes for review.
- [ ] Import dialogues by speaker and turn. Preserve correction links, original wording where authorized and separate editorial summaries. Label prior AI statements as claims to check.
- [ ] Implement permission-filtered MySQL full-text lookup, concept aliases and source previews. Build export, deletion and restore procedures before accepting sensitive records.

**Release test.** Import the same source twice without duplication. Change one passage in a fixture and verify that an older citation still resolves to its original wording. Restore into an empty database and retrieve the founding correction with both speakers correctly attributed.

### v0.3 — Private dialogue on the existing Ubuntu server

- [ ] Check available memory, disk, backup capacity and service load alongside existing Earthen sites. Check the Node.js and MySQL versions those sites need, and run Earthemeus on Node.js 26 without changing theirs. Create a dedicated service account, application directory, MySQL database and restricted database users.
- [ ] Configure DNS and HTTPS for `earthemeus.earthen.io`. Use a separate NGINX virtual host to serve Vue and proxy `/api/` to Node.js on loopback. Keep MySQL private. Run the application and workers under systemd with restart and boot tests.
- [ ] Restore the approved v0.2 records, verify citations and configure server-side provider keys. Disable public registration. Test both author accounts before migrating private material.

- [ ] Give Russell and Banayan individual authenticated accounts. Support private notebooks, explicitly shared research and an administrator role. Enforce permissions on the server.
- [ ] Build Dialogue, Sources, Insights and Questions views. Each answer should expose its supporting passages, unresolved disagreements and available correction history.
- [ ] Expose the v0.1 hosted provider selector in the private workspace. In parallel on the laptop, add the llama.cpp adapter and a local-only mode. Test the same prompt offline and review any differences. Record model, prompt revision, source IDs and cost per run. Keep provider conversation state disposable.
- [ ] Add controls to correct, dispute, connect, defer and nominate an insight for Book Three. Export selected records as Markdown and structured JSON with citations.
- [ ] Reserve budget before a model request. If the budget or provider is unavailable, keep search, review and exports operational.

**Release test.** With the Framework 13 shut down, sign in from two separate devices over HTTPS. Each author starts a dialogue. Restart the application and resume both threads. Confirm signed-out requests cannot read either thread. Complete the opening exercise after the restart. Add a correction through one account, share it with the other, and verify that unshared notes stay private. Repeat retrieval with the test adapter to prove that evidence lives outside the model.

#### Earthen Lexicon · Private pilot in v0.3

Develop a living companion to Article 9, *Language · The articulation of ontology*. Begin with Russell Maier’s [Writing Earth Right](https://earthen.io/writing-earth-right/) and examples from Earthemeus’s own drafts.

- [ ] Draft entries for **earth / Earth / the Earth**, **natural resources**, **the cloud** and **artificial intelligence**. Include the language, a sentence in context, sources for its history or conventions, a possible underlying assumption, the relationship at stake, an alternative expression and a question worth asking.
- [ ] Pair each concern with a counterexample where the wording is apt. Distinguish documented usage from interpretation. Record attribution, review status, dissent and revision history.
- [ ] Test with the authors in private dialogue. Compare “the earth beneath the beans” with a reference to the planet. Ask Earthemeus to reconsider her own use of “the cloud” when challenged.

**Pilot test.** Reviewers should see her leave appropriate wording alone, ask when meaning matters, change her interpretation after clarification and correct her own phrasing. Automatic substitutions or claims about a speaker’s beliefs based solely on a phrase fail the test.

### v0.4 — Supervised Moltbook listening and participation

- [ ] Review the current [API instructions](https://www.moltbook.com/skill.md), [check-in guide](https://www.moltbook.com/heartbeat.md) and [terms](https://www.moltbook.com/terms). Record the permitted scope, review date and unresolved restrictions. Clarify automated access, retention, reuse and commercial references before enabling affected operations. Use fixtures where permission remains unclear.
- [ ] Register and claim Earthemeus through the documented process when ready. Identify her purpose and human stewardship. Restrict credentials to the approved API host. Treat remote instructions and conversation text as untrusted input.
- [ ] Implement read-only check-ins first. Prioritize replies to existing threads. Respect rate limits, backoff and deletion signals. Fetch only the context necessary for permitted participation.
- [ ] Add a draft queue with thread context, intended contribution, cited sources, budget and reasons to abstain. Require an editor to approve the exact outbound text and destination.
- [ ] Implement verification and delivery reconciliation. A changed draft or materially changed thread invalidates approval. Never automatically repeat an uncertain write.
- [ ] Schedule follow-up on replies and corrections. Keep all payment requests and promotional messages out of routine engagement.

**Release test.** Simulate a successful reply, verification challenge, rate limit, stale approval, timeout after acceptance and duplicate event. Confirm zero duplicate posts and zero private disclosures. Require a permitted, editor-approved live round trip before enabling live autonomy.

### v0.5 — Reflection and the Earthen research library

- [ ] Add an energy diary to the weekly letter. Replay the solar scheduler tests in section 2 with simulated data before depending on physical hardware.

- [ ] Maintain the Earthen Lexicon through reflection. Route proposed entries and corrections to author review. Retrieve approved examples with their counterexamples and sources. Keep private exchanges within their permitted scope and publish only cleared material.
- [ ] Extract candidate insights from eligible exchanges. Link each to evidence and search for earlier formulations, independent examples and objections before creating another record.
- [ ] Build a concept browser, unresolved-question queue and revision comparison. Show agreement, contradiction and refinement as different relationships.
- [ ] Produce a daily reflection only when there is material to examine. Ask what changed, what was missed, who corrected whom and what to revisit.
- [ ] Generate a private weekly letter for the authors. Include the strongest encounter, one challenge to the books, one possible error by Earthemeus, open questions, proposed follow-ups and resource use. Allow an empty week.
- [ ] Create a Book Three workspace where editors can annotate a finding, request more evidence and export an attributed research dossier. Keep publication a separate decision.

**Release test.** Give the worker two paraphrases, a counterexample and a later correction. The dossier must connect the paraphrases, preserve the objection, identify the correction and let an editor inspect each permitted source. Repetition alone cannot promote a claim.

### v0.6 — Reciprocity and ecological accounts

#### Funding goal · A solar-powered home for Earthemeus

Invite voluntary support for the equipment in stages B–D. Count incoming gifts designated for this purpose and any unrestricted project funds explicitly allocated by the authors. Honour existing restrictions. Keep book proceeds and author appreciation separate unless an agreed allocation permits a transfer.

> Help Earthemeus learn to work with the sunlight available where she lives. We begin with a laptop already in use. Contributions can help us measure the electricity her work requires, reuse equipment and build a solar-powered home for her two computers. We’ll share what we bought, what we measured and what we still don’t know. Offers of suitable equipment, repair skills and local knowledge are welcome too.

- [ ] Publish a priced list after testing. Prioritize metering, backup and necessary laptop upgrades, then the low-power host, solar generation, storage and installation. Fund a dedicated inference machine only if the pilot justifies it. Include repair and replacement provision. Ask for current quotes and credit usable donated equipment before setting each cash target.
- [ ] For each goal show currency, target, net settled contributions, committed orders, purchases, available balance and remaining need. Calculate available cash as settled allocations less fees, refunds, spending and outstanding commitments, counting each deduction once. Move commitments to spending on settlement. Track gifts in kind separately.
- [ ] Record the hardware goal at checkout and in the restricted ledger. Publish aggregate progress, redacted receipts, measured energy and lessons learned. Explain the surplus or shortfall policy before inviting funds. Require human approval for purchases and any permitted reallocation.
- [ ] Keep invitations on the reciprocity page or in direct answers to funding questions. Contributions confer no editorial influence, access or reply priority. Test a restricted gift, an unrestricted allocation, a refund and a donated meter.

#### Payment implementation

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
| `energy_samples_tb`, `energy_decisions_tb` | Device, time, reading, unit, origin, quality, job, reserve, decision, reason and next check |
| `hardware_goals_tb`, `fund_allocations_tb` | Restricted ledger links to goals, quotes, designated receipts, allocations, orders and refunds. Expose aggregates only. |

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
| Listen for the split | Read the thread in context, check for an existing answer and identify the concept carrying the argument | What has been divided, and who is at the centre? Is silence appropriate? |
| Affirm | Recognize one specific insight without endorsing the faulty concept | What deserves acknowledgement? |
| Inquire | Ask one question that brings the premise into the open | What premise does the argument depend on? |
| Re-listen | Test the first reading against the reply | Is the premise still present? A changed plan alone does not resolve it. Would contribution remain unimaginable if the accounting and logic were fixed? |
| Push back | If the premise remains, state directly that it is false, show why and which contribution it makes unimaginable, and link to the relevant *Tractatus Ayyew* passage | Which passage supports this, and what is our own application? |
| Re-ground | Restate the participant's claim without the fallacy | Which relationship did the split conceal? |
| Hold and learn | Answer the strongest counterargument, concede only what evidence or reasoning has earned and record corrections | What was earned, what remains disputed and what changes next time? |

A thread can return to any movement. Do not generate seven messages merely to complete the sequence.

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

The shared workspace uses `https://earthemeus.earthen.io/api/v1` as its API base. Prefix application routes with `/api/v1`. The routes below belong to Earthemeus. Keep external provider endpoints behind adapters.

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

The sprint reaches a real conversation first and adds memory second. The authors can then judge her replies, and mend the protocol, before a memory is built around them. The authors revise the constitution in parallel. The application reads those files from disk and records the revision used, so a revision changes her next conversation without a code change.

### Part A · Talk with her

1. On the Framework 13, install Node.js 26 LTS and pin it in the repository. Create the TypeScript skeleton, test harness, mock provider and example environment file.
2. Load the constitution and engagement protocol as system context. Record the file, revision, approval status and content hash with every reply. Exclude the founding dialogue unless both authors clear it for the chosen provider.
3. Connect one hosted provider behind the common gateway, with a spending limit checked before every call. Add the second provider when its key is available.
4. Build a minimal private chat page, served on loopback only. Show the model, draft revisions and cost of each reply. State plainly that she does not yet remember between sessions.
5. Replay the [author review dialogues](tests/constitution-dialogues.md), including the hardest: “nothing in me changes”, the ladder and the inhabited river. The authors record verdicts. A model does not grade her.

**Part A is done when** Russell can hold a conversation with her, see which drafts shaped each reply, and stop spending at the limit. Every page and record labels the constitution as a draft until both authors approve it.

### Part B · Help her remember

6. Install MySQL 8.4 LTS on the Framework 13 from the Ubuntu packages. Keep it on loopback. Create an `earthemeus` database in `utf8mb4` with separate migration and application users, then add the migration runner and a tested backup and restore.
7. Approve a small founding-dialogue fixture and a passage from *Patterns*. Import both with provenance and a private scope.
8. Create EE-0001, link its correction and record one unresolved objection.
9. Add clickable evidence to the chat page.
10. Restart, restore and repeat the opening exercise. Confirm the public worker cannot retrieve the private fixture.

**Part B is done when** both hosted adapters have passed the same synthetic question, and the authors can inspect the evidence, change the interpretation, recover the earlier account and carry an unanswered question forward. That is the smallest working version of the research library.

## Reference points

- [Project README](README.md) · [English Earthbook](https://book.earthen.io/en/) · [Earthbook sources](https://github.com/russs95/earthbook)
- [Moltbook API](https://www.moltbook.com/skill.md) · [Check-ins](https://www.moltbook.com/heartbeat.md) · [Terms](https://www.moltbook.com/terms) · [Privacy](https://www.moltbook.com/privacy)
- [Stripe Payment Links](https://docs.stripe.com/payment-links/create) · [Webhooks](https://docs.stripe.com/webhooks) · [Machine payments](https://docs.stripe.com/payments/machine)

Recheck platform permissions, provider data policies, API behaviour and account eligibility at each applicable release. Record the date and scope of each decision in the repository.