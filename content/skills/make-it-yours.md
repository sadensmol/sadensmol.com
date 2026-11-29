---
title: "Make it yours"
linkTitle: "Make it yours"
weight: 3
kicker: "Adopt it for your company"
pitch: "Company rules on top of a shared base. A new company is a new plugin, not a fork."
description: "How to adopt my agent skills to company-wide rules: a public base layer, a private company layer that overrides it by subject and inherits the rest, and local workspace data that never leaves your machine."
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
| **Where** | the public skills repository | a private repository and a local `.workspace/` folder |
| **Names** | `sadensmol-<name>` | `<company>-<name>` |
| **Knows** | no company at all | its own company only |

The base never names a company, a team, a channel or a repo. It writes `<workspace>` or an
example such as `acme`, and reads the real values from the company layer at run time.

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
| **Company plugin** (private) | One per company or product: repo layout, tracker, conventions, deploy, definition of done | `<company>-task`, `<company>-linear` |
| **Router** | Detects the workspace and the code, then loads the right skills before the first action | Go repo + Linear key → Go guide + Linear skill |

## Your data stays on your machine

Company facts live in a local `.workspace/` folder, never in a skill and never in git:

- `settings.json` — the workspace: its tracker, chat and statuses;
- `projects/<project>.json` — one file per project: its channel, team and repos;
- secrets, tokens and personal data.

A skill that misses a key stops and names the key and the file. It never guesses a value,
and it never takes one from another company.

## A new company is a new plugin, not a fork

`/task` is the one entry point everywhere. The agterm workspace name tells it which company
it is in, and it hands the company steps (`new`, `plan`, `finish`, `cleanup`) to that
company's plugin. Autopilot reads the same `.workspace/` data, and a `<company>-autopilot`
skill can override it the same way. A new company inherits the whole process on day one.

To start, clone the repository and follow its
[install steps](https://github.com/sadensmol/skills#install).
