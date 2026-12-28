+++
title = 'Inside My Autopilot: From a Slack Message to a Live Merge'
slug = 'inside-my-autopilot'
date = 2026-12-28
draft = false
description = 'How my autopilot turns a Slack message into a live merge: remote box, voice, stuck-task recovery and stats from 207 real tasks.'
tags = ['ai', 'llm', 'software-development']
+++

In six weeks my autopilot took 207 tasks. 193 of them are done, and 167 went from my message to a merged pull request with nothing from me but the request (and a Merge click where a project wants one). Only 29 needed me at all.

So people ask me: what is this thing, where does it run, and what happens when it gets stuck? Here's the whole picture, from the first message to the numbers.

![The autopilot loop: request in Slack, control room decides, Linear issue and run, builder writes the plan, QA writes failing tests first, builder writes the code, QA checks, the gate checks the exact commit, the reviewer gives a verdict, then pull request, merge and deploy check.](/images/posts/inside-my-autopilot-loop.jpg)

## What is my autopilot?

It's one of my agent skills plus a small Go service. I write a request in a project's Slack channel. Some time later I get a reviewed pull request, and after the merge the service checks that the change is live. No human step before the PR.

The short product page with all the guarantees is here:

https://sadensmol.com/skills/autopilot/

## The main loop

Every request goes through the same loop:

1. **Intake.** The service hears my message and hands it to the **control room**, a long-running agent session. It decides first: is it a question, a test request or real work? A question just gets an answer.
2. **Issue.** Work becomes a Linear issue, and the service starts a **run**: one agent session per Slack thread, with its own git worktree.
3. **Builder plans.** The builder writes `PLAN.md` with numbered acceptance criteria.
4. **QA goes first.** QA maps every criterion to tests and writes them before the code exists. The service proves that the new tests fail on the old code.
5. **Builder codes.** The builder makes the tests pass. It can't edit QA's tests.
6. **QA checks.** QA reads the result and adds what's missing.
7. **Gate.** The gate is service code, not a prompt. It runs the whole test suite on the exact commit, runs the criterion tests a second time to catch flaky ones, and checks coverage and the red proofs.
8. **Reviewer.** A separate reviewer gives a verdict bound to that commit. Critical and high findings send the run back for a fix round.
9. **PR, merge, deploy check.** The pull request lands in the thread with its buttons. After the merge the service waits for the deploy job and runs a check that the merge commit is live.

The three roles never mix: the builder never writes tests, QA never writes product code, and the reviewer writes nothing at all. Do the fix rounds really happen? Oh yes: the reviewer sent 122 runs back at least once (at least 187 times in total), and 87 runs went back from the QA and gate step (at least 138 times).

The service also watches Linear. An issue that I file by hand in Backlog or Todo starts by itself, in priority order.

## Where it runs: the remote box

The autopilot can run on my Mac. But a Mac sleeps when I close the lid, and the night shift needs a machine that never does.

So it lives in one Docker container, the **box**, on a small always-on board at home. Any Linux host with Docker that I reach over ssh works. The image has the three harnesses inside, the models think in the cloud.

![The remote setup: a Mac with agterm reaches a Docker box on an always-on board over ssh. The box runs the autopilot service, the control room session and the run sessions. The service talks to Slack, Telegram, WhatsApp and Linear; the runs talk to GitHub and to the models in the cloud. The Mac attaches every box session.](/images/posts/inside-my-autopilot-remote.jpg)

One command, `/autopilot remote`, checks every step of the box, fixes what's missing and shows me the control room. My terminal, agterm, attaches each box session as a normal row, also after a restart of the terminal. So I see every run as if it ran locally, and I can close the Mac at any moment.

Some things the box can't do: open a browser, sign in somewhere, grant a GitHub permission. Then a box session sends a request to its parent session on the Mac, and the Mac does it. My skills sync both ways between the Mac and the box with one command too.

## How I talk to it

**Slack** is the main channel. One channel per project, one thread per task. I can send text, screenshots, drawings and files. A reply in a run thread goes to that run.

**Voice** is my favourite. I record a voice message, the service turns it into text with a local speech-to-text model and handles it like a typed message. The answer comes as text and then as an audio file, spoken by a local text-to-speech voice. Nothing leaves the box. I speak English or Russian, and it answers in the language I used. Filing tasks while I'm away from the keyboard? Simple!

**Telegram** and **WhatsApp** are optional second channels. Telegram takes text and voice notes from allowed people in a mapped chat. WhatsApp works through the official Business Cloud API: a project group gets the run events, and short commands like `status`, `start` and `test` work there. In both cases the runs, cards and buttons stay in Slack.

## When a task gets stuck

Agents get stuck. A worker waits for a notification that never comes, a session dies, a provider quota runs out in the night. So the recovery is part of the design, not an afterthought.

![The recovery ladder: a run with no real progress for 10 minutes gets a nudge from the service; if work moves, it goes on; after 5 more quiet minutes it gets a second nudge; then the control room takes it, fixes the cause and restarts from the checkpoint, or asks me when there is a real question or blocker.](/images/posts/inside-my-autopilot-recovery.jpg)

- **The service scans every run each minute**, without any model. Ten minutes with no meaningful progress (a CPU-busy command in the run's worktree counts, an idle session doesn't) bring a nudge.
- **Two nudges, five minutes apart.** Still quiet? The run goes to the control room as a fault.
- **The control room has a ten-minute check** of its own, as a backstop. It reads the run list once and recovers anything stuck.
- **Checkpoints make every session safe to close.** Each mission writes a line after every finished sub-step. A fresh worker goes on from there, never from the start of a phase.
- **Valid waits are not stuck.** A running test, a resource pause or my open question never gets restarted just because it's old.

A blocked run without a real reason pings the control room every 30 minutes until somebody handles it. After a quota reset the runs continue by themselves.

## Three harnesses

The autopilot runs on **Claude Code**, **OpenCode** and **Antigravity**. The rule is simple: the control room's harness wins. Start it in OpenCode, and every run and every subagent runs in OpenCode too. Switching is one command, and the running tasks move over to the new harness.

Which one is best? I measured it for three weeks, so I won't repeat it here:

https://sadensmol.com/posts/2026/12/openai-google-anthropic-autopilot-three-weeks/

## The base skills under it

The autopilot isn't a separate thing. It stands on my skills repo, which uses the open [Agent Skills](https://agentskills.io) format: a folder with a `SKILL.md`. One copy of every skill serves all harnesses, and a small runtime file per harness maps the few differences.

The skills have two layers. The **base layer** is public and generic: planning, programming rules per language, test rules, code review, git safety, GitHub. The **company layer** holds one company's tracker, repos and rules, and it only adds to the base. The autopilot uses the same base skills for its plans, code, tests and reviews as my [task flow](https://sadensmol.com/posts/2026/12/taming-agent-development-chaos-with-one-task-command/) does. Only the process on top is different.

How to take it for your own team is here:

https://sadensmol.com/skills/make-it-yours/

## A new project in one command

A new project starts with `project new <name>`. The project skill does the whole setup, not just the names:

- a Slack channel for the project,
- a Linear project (or a team),
- a GitHub repo with a runnable skeleton copied from my closest project: build, tests, container, CI and deploy, plus `AGENTS.md` for the lasting project rules,
- a first deploy, with a check that the running service answers with the pushed commit,
- the registry entry with the deploy job and the live check,
- the hand-over: the autopilot service accepts the project, so the next issue starts a run.

It does every step itself. Only my passwords, product decisions and payments stay with me.

## What I build with it

Seven projects run on the autopilot right now:

- [Gladius](https://sadensmol.com/projects/gladius/), a browser game of everyday life and jiu-jitsu, built around my daughter's ideas.
- [ivms777](https://sadensmol.com/projects/ivms777/), a private photo library with local AI search and narrated films.
- [blogger](https://sadensmol.com/projects/blogger/), a Slack bot that picks my morning reading.
- [jobseeker](https://github.com/sadensmol/jobseeker), a daily summary of new jobs in Slack.
- This blog, yes, including this article.
- [My skills](https://sadensmol.com/skills/), so the autopilot improves itself.
- One private project.

![Tasks per project, split into finished on its own, needed me, and other (still running or closed without a merge): Gladius 81, ivms777 54, a private project 24, this blog 17, skills 17, blogger 8, jobseeker 6.](/images/posts/inside-my-autopilot-projects.jpg)

Gladius leads with 81 tasks. Kids have a lot of ideas!

## The numbers

![207 autopilot tasks from 2026-11-17 to 2026-12-28: 193 done, 167 finished on its own, 56 got stuck at least once, 29 needed me, 10 canceled, 4 still running.](/images/posts/inside-my-autopilot-stats.jpg)

All tasks from the first run on 2026-11-17 to 2026-12-28:

- **207 tasks.** One task is one run, one issue.
- **193 done.** 184 of them merged, and for 127 the service verified the live deploy. 9 closed as done without a merge.
- **167 finished on their own.** Done, merged, and I did nothing besides the request (and a Merge click where a project wants one). That's 81% of all tasks.
- **56 got stuck at least once.** More than a quarter.
- **29 needed me.** I answered a question in 10 runs and canceled 10. 13 blocked runs were resumed, by me or, later, by the control room, and I count every resume here (some runs had more than one of these).

What happened to the stuck ones?

![What happened to the 56 tasks that got stuck: 39 finished on their own, 15 needed me, 2 other.](/images/posts/inside-my-autopilot-stuck.jpg)

Seven out of ten stuck tasks (39 of 56) recovered and finished without me. The other 2 are still running or closed without a merge. 42 runs got a stall nudge, and 31 started moving again after it. 22 failed the nudges and went to the control room, 7 got a fresh session after they made no progress, and 13 sat in the blocked state at some point.

## How I counted (and where it can lie)

All numbers come from the autopilot service itself: its run store (phases, questions, resumes, pull requests, deploys) and its log (nudges, failed recoveries, restarts). One script counts them into one summary file, and every number here traces to it. The count stops on 2026-12-28, and this run isn't counted.

- **Done** means the run reached its done phase.
- **Stuck** means at least one of: a blocked phase, a stall nudge, a failed health recovery, or a restart after no progress.
- **Finished on its own** means done, merged, and no manual intervention.
- **Needed me** means I answered a question, the run was resumed from the blocked state, or it was canceled. The control room did some of the resumes, but I count them all, to stay on the safe side.

The early phase history isn't complete, and a run can only be resumed from the blocked state, so a resume also marks a run as blocked.

Where can it lie? The stall signals exist only from 2026-12-12, so the first weeks count only blocked runs and restarts. My messages in a thread that weren't questions aren't counted. And I kept changing the autopilot while it worked, so the early weeks and the late weeks aren't the same system.

## Summary

From a Slack message (or a voice note) to a live merge: 207 tasks in six weeks, 81% finished with no help from me, and seven out of ten stuck tasks recovered by themselves. The trick isn't a smarter model. It's the boring stuff around it: separate roles, a gate in code, checkpoints, and a service that notices silence.

Thanks for reading!

PS: Do you let agents work while you sleep? What do they get stuck on? Let me know your thoughts on this!
