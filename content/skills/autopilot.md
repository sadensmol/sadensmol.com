---
title: "Autopilot"
linkTitle: "Autopilot"
weight: 2
featured: true
kicker: "Run autonomously, keep your safeguards"
pitch: "A Slack request in, a tested and reviewed pull request out. Project approval rules still apply."
highlights:
  - "Independent builder, QA and reviewer roles"
  - "A hard gate checks the exact revision"
  - "Local review, owner tests and deployment follow-ups"
description: "Autopilot uses its own Go service and separate agents to carry Slack requests through QA, review and deployment, with local article approval and durable follow-ups."
author: "Denis Sazonov"
image: "/images/profile.jpg"
keywords:
  - autonomous coding agent
  - software factory
  - Claude Code autopilot
  - OpenCode
  - test-first agents
  - AI code review
---

<p class="skills-lede"><strong>Post a request in Slack. Get back a pull request.</strong> Autopilot carries the work through planning, implementation, QA and review. You keep the product decisions and project safeguards, including local article approval before GitHub.</p>

## Decide the intent before starting work

A message is not automatically a task. A question gets an answer. A request to try the app starts a configured test. Only a clear request for work creates issues.

You can send text, attachments, drawings or screenshots. Optional local speech tools turn voice messages into text and speak the answer. Follow-up requests stay in the same thread, with Linear keeping the work's history.

Work can wait for issues it depends on. Related changes that can work independently run in parallel instead. An addition to an active run joins its plan or next fix round; it does not wait for a PR to exist.

## From a request to a reviewed revision

<ol class="skills-steps">
  <li><b>Request</b> The owner describes a change in the project's Slack channel.</li>
  <li><b>Issue</b> The control room checks related work; the service creates the issue and starts its run, or records its dependencies.</li>
  <li><b>Plan</b> The builder writes the plan with stable acceptance criteria.</li>
  <li><b>QA first</b> QA maps criteria to new tests, retained tests or concrete human checks.</li>
  <li><b>Proof</b> The service proves new automated tests fail by assertion on the earlier code and verifies retained tests independently.</li>
  <li><b>Build</b> The builder implements the change without editing QA's tests or helpers.</li>
  <li><b>QA check</b> QA checks the result, settles disputed tests, adds regression coverage and records remaining human checks.</li>
  <li><b>Gate and review</b> The service checks the exact commit. Code review examines the diff; a separate reviewer gives a revision-bound verdict. Critical and high-priority findings block it.</li>
  <li><b>Pull request</b> After required project approvals, the PR reaches the thread with review and merge controls. Configured repositories also offer a Test button.</li>
</ol>

A failed gate or blocking finding sends the run back for a fix round. Loop limits stop work that keeps returning to the same problem.

## Three roles that never mix

| Role | Writes | Never does |
|---|---|---|
| **Builder** | the plan, contract stubs, product code and fixes | edits QA-owned files |
| **QA** | criteria, proof tests, supplementary regression tests and helpers | writes product code |
| **Reviewer** | the verdict for the reviewed revision | writes code or tests |

Each role continues across missions, keeping its knowledge of the run. One mission runs at a time in their shared run worktree. The parent coordinator starts missions, owns commits and communicates through the service. It writes no product code or tests itself.

## Evidence is not all the same

| Evidence | What it establishes | What it does not establish |
|---|---|---|
| **New assertion-red tests** | The selected tests fail by assertion before implementation and pass afterward | A crash or missing callable contract is not an assertion-red proof |
| **Retained tests** | Existing, unchanged tests pass on an independently verified baseline and the new revision | They do not count as new red proof |
| **Human checks** | Concrete steps and expected results remain visible as MANUAL obligations | A checkpoint does not perform those checks or approve the result |
| **Pending integration** | A named required piece and its checks still need completion | Retained tests or a manual waiver cannot replace the missing integration |

When every criterion is manual, the service records a manual-only acceptance checkpoint, not automated red proof. It does not approve publication or the owner's checks. Required pending integrations still block the hard gate.

## The gate

The gate is service code, not a prompt. It checks one exact commit:

- Every test passes in two fresh runs; a flaky failure blocks the gate.
- Every test proven red now passes, and its protected proof files remain unchanged.
- Criteria keep their passing automated references, verified retained evidence and visible human obligations. No required integration remains pending.
- Changed code meets the applicable coverage and mutation floors.
- The test count does not drop, and no new skip marker appears.

Manual-QA repositories keep automation focused on logic and leave final hands-on QA to the owner. Their gate skips mutation and uses a lower default coverage floor, not an exemption from the other checks.

## Stay in control without managing every step

- **Ask in the thread.** Questions get answers; clear change requests become work. PR feedback and failed checks can start another round.
- **Keep completed work completed.** A later question, status request or reminder returns for intent triage. It creates no bogus bug, changes no issue state and restarts no run. Only a clear change or fix request enters the normal work decision.
- **See status on demand.** The status board shows work in progress, dependency waits, ready PRs and running tests. It is a snapshot, not a live promise.
- **Keep the feed quiet.** You get requested answers, results and calls that need you, not every internal phase or test run.
- **Decide what only you can decide.** Critical product questions still need an answer when no source supplies one. The agents decide routine technical choices without weakening guards or deleting user data.

## Try the right version

A repository needs a test recipe before Autopilot can offer **Test**. A PR test uses that PR's head, not the default branch. A plain request to test the app uses the default branch and creates no issue.

The service builds and starts the requested version. An accepted start is not proof that the app is ready. The test card gives **Open app** and **Stop test** when it runs.

Services on the same device share one owner-test slot. A busy device reports who holds it rather than starting a competing test. Stopping or explicitly replacing the test releases that slot. Project and issue priorities, together with measured memory use, decide which QA steps fit beside other work. Runs can pause and resume when resources allow.

## Local article review comes before GitHub

Autonomy does not override a project's publication rules. Where an article needs approval, the service starts headless local review of the actual draft and its images. No pushed branch, PR or registered PR Test is a prerequisite.

The draft stays local before any GitHub push, PR or upload of its text and images. The owner gets one verified review link in the Slack thread and opens it later. The service keeps snapshots, comments, images and the explicit decision. It does not automatically open, reopen or reload a browser or companion.

Feedback produces a new local revision. Only explicit approval of the **current text and current images** allows GitHub sharing. Approval of an earlier draft, dismissal and a closed page do not approve changed content. Matching unchanged approval can be reused without asking again.

After approval, the normal gate, independent review and release stages still apply. Maintaining existing Projects or Skills pages does not require the new-article review process.

## Merge is not the same as deployed

Normally, you review and merge the PR. Projects can instead enable optional settings:

| Setting | Effect |
|---|---|
| `auto_merge` | Merge a ready PR automatically |
| `auto_fix` | Start a fix run for a classified test-thread bug without another Fix click |
| `auto_test` | Start the configured default-branch test after the merged change is live |

These are project choices, not universal defaults, and they do not remove required approval safeguards.

For automatic deployment, completion waits for the configured deployment job and live-version check, not just the merge. A failed deployment gets one rerun, then control-room recovery. A repository configured for manual deployment finishes at merge with its deployment instructions instead.

## Follow-ups survive run closure

Confirmed deployment can create a durable handoff for promised follow-up work. Closing the run does not discard that obligation. The control room can deliver owed text to the original thread without reopening the completed issue or filing a bug.

For an approved article, generate LinkedIn, X.com and Threads text drafts **only after confirmed deployment**, then deliver them through the configured channel. Record actual delivery before closing the handoff. Drafting text does not authorize posting it to social accounts; that needs a separate request.

A page-only or code-only change does not authorize a new article or social promotion. A reminder about owed drafts is a delivery request, not a product defect.

## Where it runs

- **Claude Code or OpenCode.** Autopilot keeps the caller's harness. Shared skills also support Codex, but that does not make Codex an Autopilot run harness.
- **Locally or in a remote box.** The remote setup uses a Docker container on a Linux host with encrypted storage. Only the owner types the disk passphrase.
- **An explicit remote choice.** You can select Claude Code or OpenCode for the remote. Skill sync carries shared changes; access that only the host has goes through a host request.
- **Inside agterm.** One control room serves each workspace, with one session per run thread. Item rows show work state; OpenCode rows do not provide a Claude Code transcript.

## Separate flows, shared skills

Autopilot grew from the same development habits as the [task flow](/skills/task-flow/), but runs its own engine. It does not use task-flow scripts, task agents or task approval gates.

Both use the shared plan format, programming guides, git safety rules and code-review skills. The task flow keeps its human plan and diff checkpoints. Autopilot uses its own QA evidence, hard gate and independent reviewer, while preserving project-specific approvals.

The service is open-source Go code. These descriptions follow the [released source](https://github.com/sadensmol/skills/tree/a477821eba1e9af5fa153c76b98f97b2e597f75f/skills/autopilot), not a claim about which version someone has installed.
