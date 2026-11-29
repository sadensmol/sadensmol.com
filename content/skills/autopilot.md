---
title: "Autopilot"
linkTitle: "Autopilot"
weight: 2
featured: true
kicker: "Run fully autonomous"
pitch: "A Slack message in, a tested and reviewed pull request out. No human step before the PR."
highlights:
  - "QA writes the tests before the code exists"
  - "A hard gate and a separate reviewer judge every commit"
  - "Runs on your machine or on a remote box"
description: "Autopilot: a set of agent skills and a Go service that turn a Slack message into a tested, reviewed pull request with no human step before the PR. QA writes tests first, a gate and a reviewer judge the code. Built on the task flow."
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

<p class="skills-lede"><strong>Post a request in Slack. Get back a pull request.</strong> Autopilot is the software factory mode of the skills. It takes a request from the first message to a tested, reviewed pull request, with <strong>no human step before the PR</strong>. You read the PR, try it if you like, and press Merge.</p>

## From a message to a pull request

<ol class="skills-steps">
  <li><b>Slack message</b> The owner posts a request in the project's Slack channel.</li>
  <li><b>Issue</b> The service files a Linear issue and opens one run for the thread.</li>
  <li><b>Plan</b> The builder writes the plan and numbers its acceptance criteria.</li>
  <li><b>QA tests first</b> QA maps every criterion to a test and writes the tests before any code exists.</li>
  <li><b>Red proof</b> The service proves that each new test fails on the old code.</li>
  <li><b>Build</b> The builder writes the code until QA's tests pass. It may not touch them.</li>
  <li><b>QA check</b> QA checks the result, settles disputed tests, adds regression tests and gives a verdict.</li>
  <li><b>Gate</b> The service runs the hard checks on the exact commit.</li>
  <li><b>Review</b> The code review fans out over the diff; a separate reviewer judges the findings. P0 and P1 findings block.</li>
  <li><b>Pull request</b> The PR lands in the Slack thread with <b>Test</b>, <b>Review</b> and <b>Merge</b> buttons.</li>
</ol>

A failed gate, a blocking QA item or a blocking finding sends the run back for a fix round,
on its own. The service counts the loops and stops a run that goes in circles.

## Three roles that never mix

| Role | Writes | Never does |
|---|---|---|
| **Builder** | the plan, contract stubs, product code, fixes | edits a QA test |
| **QA** | the criteria table and the tests, before and after the code | writes product code |
| **Reviewer** | the verdict, bound to the reviewed commit | writes code or tests |

Each role is one agent, started once and kept for the whole run, so it keeps what it learned
about the code. A coordinator session starts their missions, commits and talks to the
service. It writes no code and no tests itself.

## The gate

The gate is not a prompt. It is code in the service, and it judges one commit:

- every test passes in two fresh runs, so a flaky test fails the gate;
- every test proven red now passes, and no QA test changed since the proof;
- every acceptance criterion has a passing test;
- the changed lines are covered up to a floor, and the mutation score reaches its floor;
- the test count did not drop, and no new skip marker appeared.

## No human step — but you stay in charge

- **Talk in the thread.** A message in the Slack thread reaches the run. It answers your
  question, or takes your change request into its next round.
- **Asked only when it matters.** A run asks you only when no safe choice exists: data loss,
  production, a change of scope, a weaker guard or a fact no source gives. It decides the
  rest and logs why.
- **Test by hand where it counts.** For a repo you mark as manual QA, the PR card gets a
  **Test** button. The automated tests stay few and fast, and your test is the final check.
- **PR feedback works too.** Comments and failed CI on the PR start a new round in the same run.

## Where it runs

- **On your machine or on a remote box.** One Docker container on any Linux host you reach
  over ssh. Its disk is encrypted, and only you type the passphrase.
- **With Claude Code or OpenCode.** Autopilot keeps the harness you start it from.
- **In agterm.** One control room per workspace, one session per Slack thread, and one row
  per problem or fix, so you see live what each agent works on.

## Built on the task flow

Autopilot grew out of the [task flow](/skills/task-flow/). It runs its own engine, but it
stands on the same skills:

| | Task flow | Autopilot |
|---|---|---|
| **Plan** | `PLAN.md` in the shared plan format | the same format, written by the builder |
| **Code** | the programming guides (Go, TypeScript, Python, SQL, API …) | the same guides |
| **Review** | the code review fan-out with six reviewers | the same fan-out, then a separate reviewer |
| **Git** | the git safety net | the same safety net |
| **Your checkpoints** | approve the plan, approve the diff, critical calls | replaced by QA tests first, the red proof, the gate and the reviewer |
| **Entry** | `/task new` in a terminal | a message in Slack |

So every rule the task flow learns in the [weekly retro](/skills/toolkit/) reaches
Autopilot too. The service is open source Go code in
[the same repository](https://github.com/sadensmol/skills/tree/main/skills/autopilot).
