---
title: "Make it yours"
linkTitle: "Make it yours"
weight: 3
kicker: "Adopt it for your company"
pitch: "Start with shared defaults and your local registry. Add company overrides where you need them, not a fork."
description: "Adopt my agent skills with shared defaults, local workspace data, optional private company overrides and lasting project rules in AGENTS.md."
author: "Denis Sazonov"
image: "/images/profile.jpg"
keywords:
  - Claude Code skills for teams
  - company coding rules
  - agent skills inheritance
  - Claude Code plugins
---

<p class="skills-lede"><strong>Your rules, my process.</strong> Every company has its own tracker, repos, statuses and definition of done. The skills keep those apart from the process, so you can take the process and plug your rules in.</p>

## Two layers

| | Base layer | Company layer |
|---|---|---|
| **What** | the process and the craft | one company's rules, data and workflows |
| **Where** | the public skills repository | a local `.workspace/` folder and optional private skill repository |
| **Names** | `sadensmol-<name>` | `<company>-<name>` |
| **Knows** | no company at all | its own company only |

The base never names a company, a team, a channel or a repo. It writes `<workspace>` or an
example such as `acme`, and reads the real values from the company layer at run time.

A private company plugin is optional. Without one, the shared defaults read your local workspace registry. Add an override only for a subject where your company works differently.

## Override by subject, inherit the rest

A company skill replaces the base default **on its own subject only**. Everything else
stays in force.

- `acme-task` replaces the default `/task` steps for Acme: its repo layout, its tracker and
  its definition of done.
- The coding guides, the plan format, the code review and the git safety net still apply
  unchanged.
- A company skill says "load the base skill first" and adds only its own part. A base skill
  never depends on a company.

| Layer | What it holds | Example |
|---|---|---|
| **Base** (`sadensmol-*`, public) | The process and the craft: task flow, Autopilot, planning, code review, git safety, Go / TypeScript / Python / Swift / Flutter / SQL / API guides | `sadensmol-task`, `sadensmol-programming-go` |
| **Company plugin** (private, optional) | Overrides for one company or product: repo layout, tracker, conventions, deploy, definition of done | `<company>-task`, `<company>-linear` |
| **Router** | Detects the workspace and the code, then loads the right skills before the first action | Go repo + Linear key → Go guide + Linear skill |

## Your data stays on your machine

Company facts live in a local `.workspace/` folder, never in a skill and never in git:

- `settings.json` — the workspace: its tracker, chat and statuses;
- `projects/<project>.json` — one file per project: its channel, team and repos;
- secrets, tokens and personal data.

A skill that misses a key stops and names the key and the file. It never guesses a value,
and it never takes one from another company.

## A new company does not need a fork

`/task` resolves the company from the workspace. It uses the company's plugin when one exists and shared defaults otherwise. Autopilot reads the same `.workspace/` data, and an optional `<company>-autopilot` skill can override its subject too. A new company can use the process without forking it.

## Project rules that outlast a ticket

Each repository keeps lasting product decisions in root `AGENTS.md`: the audience, visual style, language or target platform. `CLAUDE.md` imports it with `@AGENTS.md`, so both Claude Code and OpenCode read the same project memory. Longer subjects live in linked project docs.

These are product rules, not machine settings. Credentials, local paths and tool configuration stay in `.workspace/`, outside the public skill source and Git history.

To start, clone the repository and follow its
[install steps](https://github.com/sadensmol/skills#install).
