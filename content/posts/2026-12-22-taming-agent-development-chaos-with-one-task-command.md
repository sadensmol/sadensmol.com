+++
title = 'How I Tamed the Chaos of Agent Development with One /task Command'
slug = 'taming-agent-development-chaos-with-one-task-command'
date = 2026-12-22
draft = false
description = 'Five agent tabs, zero order. How one /task command, three checkpoints and my own work skills turned agent chaos into a calm flow.'
tags = ['ai', 'llm', 'software-development']
+++

Five terminal tabs. Five agents. One of them says "Done! All tests pass." Another one asks me to explain the project again. And I sit in the middle and copy diffs between them by hand. Sounds familiar?

![Before: five chaotic agent tabs. After: one /task command with three checkpoints.](/images/posts/taming-agent-chaos-hero.jpg)

That was my normal day with coding agents for a long time. The agents were fast. I was the slow part, because I was the only thing that held the whole picture together.

So I stopped prompting and built a process instead. Today one command takes a ticket to a merged pull request, and I step in three times. Here is how it works, how you can install it, and how I made my own work skills on top of it.

## Why is it chaos?

We all know the chat-window style of agent work. You describe a bug, get a fix. Then the context window fills up, you start a new chat, and you explain everything again.

The plan lives in one tab, the code in another, the test results in a third one. Did the agent really run the tests? Which tests? Then you copy the diff by hand and hope nobody else touched the same file.

![Before: a loop of chat tabs that starts over again. After: a straight line from /task to a merged pull request.](/images/posts/taming-agent-chaos-before-after.jpg)

The main problem here is simple: **there is no process**. Every session is a fresh start, every decision lives only in a chat, and you are the glue. More agents don't fix this. More agents make it worse!

## The idea: a process, not a prompt

The answer is quite boring, and I like it a lot: give the agents the same process a good team follows. Ticket, plan, build, test, review, ship. Every time, in the same order.

That's what my `/task` skill does. I type one command:

```bash
/task new add-reading-time
```

And then the agents go through the whole flow:

- one isolated git worktree per repo the ticket touches,
- a planner writes `PLAN.md`,
- parallel lanes build the code, each lane owns its own files,
- targeted tests run while they work, the full suite runs in CI,
- six reviewers check quality, security, tests, docs, simplicity and the goal, and every P0 and P1 finding gets fixed,
- then commits, pull requests, a CI watch and the merge.

![The task flow: start and plan, build, test and review, then ship, with three human checkpoints.](/images/posts/taming-agent-chaos-task-flow.jpg)

And me? I'm needed three times. Only three:

1. **Approve the plan.** I read `PLAN.md`, leave my comments, and approve it.
2. **Approve the diff.** Before any commit, I see the finished, tested and reviewed diff once.
3. **Critical decisions.** Prod, data loss, money, security or a scope change. Everything else the agent decides itself and writes it down.

A red test or a failing CI job is not a reason to ping me. It's just the work. The full description is here:

https://sadensmol.com/skills/task-flow/

## Install it in a few minutes

The skills live in a public repo. They use the open Agent Skills format, so one `SKILL.md` folder serves Claude Code, Codex, OpenCode and Antigravity.

Clone the repo and run the commands from the clone. They make symlinks, so the clone stays the only copy of every skill. For Claude Code it's this:

```bash
mkdir -p ~/.claude/skills
for d in "$PWD"/skills/*/; do                          # 24 skills -> ~/.claude/skills
  name=$(sed -n 's/^name: *//p' "$d/SKILL.md" | head -1 | tr -d "\"'")
  rm -rf "$HOME/.claude/skills/$name"                  # replaces the link from last time
  ln -s "${d%/}" "$HOME/.claude/skills/$name"
done
ln -s "$PWD/agents" ~/.claude/agents                   # 5 subagents
rm -f ~/.claude/CLAUDE.md                              # replaces any existing copy
ln -s "$PWD/instructions/AGENTS.md" ~/.claude/CLAUDE.md  # standing instructions
claude plugin marketplace add "$PWD"                   # hooks
claude plugin install sadensmol@sadensmol
```

Heads-up: look at that `rm -f ~/.claude/CLAUDE.md` line. It replaces your own global instructions with mine. Save yours first if you have some!

Then the short commands, so you can type `/task` and not `/sadensmol-task`:

```bash
mkdir -p ~/.claude/commands ~/.config/opencode/command
for f in "$PWD"/commands/*.md; do                      # /task, /retro, /learn, /autopilot
  n=$(basename "$f")
  ln -sf "$f" "$HOME/.claude/commands/$n"              # Claude Code
  ln -sf "$f" "$HOME/.config/opencode/command/$n"      # OpenCode
done
```

Codex, OpenCode and Antigravity have their own installers. Don't copy them from me, take them from the README:

https://github.com/sadensmol/skills#install

One more thing. `/task` runs inside [agterm](https://agterm.com), a macOS terminal built for agentic work. Outside it, `/task` just tells you to start Claude inside agterm first. The agterm workspace name tells `/task` which company you work for. Without a match, it reads a local `.workspace/settings.json`, and `/sadensmol workspace new` sets that up for you.

## One task, start to finish

Let's try it on a real public project: this blog. It's a Hugo site with a public repo, so I can show everything. The ticket is an example, not a recorded run: "show the reading time on every post".

**Start.** I type `/task new add-reading-time`. The skill creates a worktree for the blog repo, opens a task session in the background and starts planning. My main checkout stays untouched.

**Checkpoint 1.** The planner writes `PLAN.md`: where the reading time comes from, which template changes, how a test proves it. I comment "put it next to the date, not under the title", and the planner reworks the plan. I approve it.

**The quiet part.** Now I go do something else. A builder changes the template, a runner runs the site tests, six reviewers read the change. A P1 finding gets fixed before I ever see it. When I get curious, `/task status` shows the phase, the PRs, CI and what blocks `finish`.

**Checkpoint 2.** `/task finish` runs the checks and the code review, then shows me the diff. One diff, tested and reviewed. I approve it, and the agents open the pull request, watch CI and merge.

**Done.** `/task cleanup` removes the worktree and the session.

And here is my favourite trick. I didn't babysit the session, so how do I know what the agent decided alone? `/task reviewd` lists every decision it made without me, and I can keep, change or revert each one. `/task reviewq` lists every question and its answer. I audit later instead of watching live. Simple! And I quite like it!

## Make your own work skills

The base skills know no company at all. No team, no channel, no repo. That's on purpose: the process is shared, and your company's rules plug in on top. I do exactly this for my work at SwipeGames.

![The router loads the private company layer, which overrides the public base layer by subject and reads real values from the local .workspace registry.](/images/posts/taming-agent-chaos-skill-layers.jpg)

There are two layers:

- **The base layer** is public: `sadensmol-task`, `sadensmol-plan`, `sadensmol-code-review`, the language guides and so on.
- **The company layer** is a private plugin with `<company>-<subject>` names. For me it's `swipegames-task` and a few more `swipegames-*` skills next to it.

The rule is **override by subject, inherit the rest**. `swipegames-task` replaces the default `/task` steps on its own subject: our repo layout, where one ticket often spans several repos, and our definition of done. The planning format, the code review and the git safety net stay the same. A router looks at the workspace and the code and loads the right skills before the first action.

The other private skills follow the same idea: tracker rules, release checks, our platform coding guide. Each one says "load the base skill first" and adds only its own part. The real values never live in a skill. Tracker, channels, repos and secrets stay in the local `.workspace/` folder, outside git.

A company skill is just a folder with a `SKILL.md`. Here's a tiny one for an invented company, Acme:

```markdown
---
name: acme-release-check
description: "Acme release check: compare the planned tickets with what is deployed. Use when the user asks for a release check in an Acme session."
---

# Release check (Acme)

1. Read the tracker and the repos from `.workspace/projects/<project>.json`.
2. A key is missing: stop and name the key and the file. Never guess a value.
3. List the planned tickets and the deployed versions, and show what is missing.
```

The namespace goes into the frontmatter `name` on purpose. Codex and OpenCode have one flat namespace, so a bare `release-check` from two plugins would collide.

To plug your own `/task` in, give your plugin a `task` skill and name your agterm workspace after the plugin. No fork, no edit in the base. The details are here:

https://sadensmol.com/skills/make-it-yours/

## What changed for me

The good side is obvious: I stopped being the glue. Tasks run in parallel in their own worktrees. The plan, the decisions and the questions stay on the record, so a new session doesn't start from zero.

The bad sides exist too. Planning on the strongest model costs tokens, and on a two-line fix the full flow feels like overkill. And the gates mean you still have to read the plan and the diff. But honestly, that's the part I want to keep!

## Summary

Agent chaos doesn't come from bad agents. It comes from no process. Give the agents a flow with clear steps, put the human at three checkpoints, and write every decision down. Your company rules go on top as a thin layer, not as a fork.

Thanks for reading!

PS: How do you keep your agents in order? Five tabs and a lot of patience, or something smarter? Let me know your thoughts on this!
