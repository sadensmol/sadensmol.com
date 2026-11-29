---
title: "Toolkit"
linkTitle: "Toolkit"
weight: 4
kicker: "Use any part on its own"
pitch: "One source for three harnesses, an always-on router, a six-reviewer code review, a git safety net and a weekly retro."
description: "The parts of my agent skills you can use on their own: one source for Claude Code, Codex and OpenCode, an always-on router, a code review with six reviewers, a git safety net, a weekly retro and learn."
author: "Denis Sazonov"
image: "/images/profile.jpg"
keywords:
  - Agent Skills
  - Claude Code code review
  - Codex skills
  - OpenCode skills
  - agent retro
---

<p class="skills-lede"><strong>Take what you need.</strong> You do not have to adopt the whole flow. These parts work on their own, in any repo and any harness.</p>

## One source, three harnesses

The skills use the open [Agent Skills](https://agentskills.io) format. The same folders serve
**Claude Code**, **Codex** and **OpenCode** through symlinks: edit a skill once, and it is
live everywhere in the next session. One small runtime file per harness maps the few
mechanical differences (subagents, background jobs, questions), so the skills stay
harness-neutral. Where: `harness/`.

## The always-on router

`sadensmol-router` is in context before the agent decides anything. A hook injects it on
every prompt in Claude Code and Codex, and the config loads it in OpenCode. It looks at the
workspace and the code, then loads the right language guide, tracker and git skill before
the first action. Nothing has to be remembered.

## Code review with six reviewers

`sadensmol-code-review` fans out six reviewer agents in parallel, each with one lens:
quality · security · tests · docs · simplicity · goal. Every P0 and P1 finding is fixed
before the PR. Point it at the current branch or at a PR link.

## Git safety net

`sadensmol-git` takes a restore point before anything that can destroy work: a reset, a
rebase, a force-push, or a bulk edit such as a codemod or a `--fix` run. If it breaks, the
agent restores from that point and tells you.

## Retro: the system sleeps on it

The brain does not learn during the day. It learns at night: sleep replays the day, keeps
what matters and drops the noise. `sadensmol-retro` (`/retro`) does the same for the agents,
once a week.

<div class="skills-gates skills-gates-4">
  <div>
    <b>1 · Replay</b>
    <p>Load every Claude Code and OpenCode session of the week. Strip secrets and personal data first.</p>
  </div>
  <div>
    <b>2 · Dream</b>
    <p>11 reviewers read the week in parallel, each through one lens, and cite the session and turn for every finding.</p>
  </div>
  <div>
    <b>3 · Consolidate</b>
    <p>Merge duplicates into incidents. Keep only those backed by a transcript quote.</p>
  </div>
  <div>
    <b>4 · Remember</b>
    <p>Write the smallest fix into the skill, hook or config that owns it. Unclear ones go to me first.</p>
  </div>
</div>

The 11 lenses: requirements · rework · tool use · scope · technical quality · testing ·
communication · user experience · safety and privacy · prevention · productivity.

The strongest signal is me saying "redo", "again" or "I told you": each one becomes a rule.
The **productivity** lens works the other way: it finds gates, reviewers and checks that
cost effort and gave nothing, and removes them. So the system gets safer and faster every week.

## Learn

`sadensmol-learn` (`/learn`) closes the loop between retros. When I correct the agent, the
correction goes back into the skill that owns it, so the same mistake does not happen twice.

## What is inside

| Area | Skills |
|---|---|
| **Workflow** | `task` · `autopilot` · `plan` · `code-review` · `review` · `git` · `github` · `cleanup` · `retro` · `learn` |
| **Workspaces** | `router` · `workspace` · `project` |
| **Languages** | Go · TypeScript · Python · Swift · Dart · Flutter |
| **Engineering** | API design (REST, OpenAPI, gRPC) · PostgreSQL · system design · design patterns |
| **Trackers & chat** | Linear · Jira · Slack |
| **Infra** | Kubernetes · tmux · agterm · Jetson Orin Nano · Hugging Face |
| **Writing** | articles · books · invoices |
