+++
title = 'Three Weeks, Three Providers: Who Survives My Autopilot?'
slug = 'openai-google-anthropic-autopilot-three-weeks'
date = 2026-12-24
draft = false
description = 'I ran my autopilot on OpenAI, Google and Anthropic for three weeks. Tokens, stalls and quota per task, with real numbers.'
tags = ['ai', 'llm', 'software-development']
+++

For three weeks my autopilot worked through the same stream of tasks with three different providers. OpenAI, then Google, then Anthropic again. My feeling was simple: two of them burned their plan in a couple of days, and one kept going. Feelings are cheap, so I counted.

![Timeline of the three providers from 2026-12-03 to 2026-12-23, with the OpenAI usage limit on 2026-12-16 and the Google monthly quota stop on 2026-12-20 marked.](/images/posts/autopilot-providers-timeline.png)

Every number below comes from the local data on the board where the autopilot runs. No benchmarks, no vendor charts. Just my own tasks, my own logs, and a script that reads them.

## The setup: an autopilot on a small board

Autopilot is one of my agent skills. I write a request in Slack, the autopilot service turns it into a Linear issue and starts a run session. Inside the run, three agents do the work: a builder plans and writes the code, QA writes the checks first, and a reviewer reads the result. At the end there is a pull request. No human step before the PR.

It doesn't run on my Mac. It runs in a Docker box on a remote board, a small NVIDIA Jetson. The box has all three harnesses installed: Claude Code, OpenCode and Antigravity. The control room uses one harness, and every run follows it. So switching the provider is one command, and the tasks stay the same.

![The run flow inside the Docker box: owner request in Slack, autopilot service, Linear issue, run session, builder writes the plan, QA writes the checks, builder writes the code, reviewer checks it, pull request.](/images/posts/autopilot-providers-setup.png)

Here is the board, as the box itself reports it:

| What | Value |
|---|---|
| Board | NVIDIA Jetson Orin Nano Engineering Reference Developer Kit Super |
| CPU | 6 × Cortex-A78AE, up to 1728 MHz |
| Memory | 7.4 GiB RAM, 18.0 GiB swap |
| Disk | 914 GiB root disk, 98 GiB encrypted disk |
| Software | Docker 29.1.3, kernel 6.8.12-1021-tegra |

The logins, workspaces and transcripts live on the encrypted disk. Only I can open it with a passphrase. With 7.4 GiB of RAM, memory is the tight part. A guard keeps the control room alive when the kernel has to kill something, so a test run dies before the autopilot does.

The models are not local. The board only drives the harnesses, and the thinking happens in the cloud. Simple! And I quite like it: the box runs day and night, and my Mac stays free.

## How I counted

All data comes from five local stores on the board:

- **the autopilot service store**: every run, its phases and its merged pull requests;
- **the service log**: health checks, stall warnings, session restarts and quota stops;
- **the Claude Code transcripts**: model and token usage of every message;
- **the OpenCode store and its log**: tokens per session, and the usage-limit errors;
- **the Antigravity store**: conversations, steps and token usage per request.

A **task** is one autopilot run. A task is **finished** when its pull request was merged in the window, 2026-12-03 to 2026-12-23. Runs move between providers when I switch, so each run counts for the provider that spent most of its tokens. A run where no provider reached 80% of the tokens goes to "mixed".

I show **fresh input**, **output** and **cache read** tokens apart. Cache reads are most of the volume for every provider. One summed number would hide the fresh work behind them.

Antigravity keeps its token counts in an undocumented binary format. I decoded it and checked it: in 5965 of 6006 request pairs, the cache read of a request equals the full input of the request before it. That is how a growing conversation looks, so I trust these numbers.

Now the honest part. This is not a lab test, and it has five limits:

- **Different task mix.** Each provider worked in a different week, on different tasks.
- **The service changed.** I kept fixing the autopilot itself during these three weeks.
- **Stall data starts on 2026-12-12.** The service didn't log health and stall signals before that day.
- **Different plan windows.** Claude shows a weekly meter, Google a short and a weekly one, and Google finally stopped on a monthly quota.
- **Plans count the whole account.** My sessions on the Mac use the same plans as the board.

So read the numbers as a field report, not as a benchmark.

## Three weeks in one picture

The timeline above shows who drove the autopilot each day. In numbers:

| Period | Provider | Harness | Active days | Tasks finished | Fresh input |
|---|---|---|---|---|---|
| 2026-12-03 to 2026-12-11 | Anthropic | Claude Code | 9 | 58 | 213M |
| 2026-12-11 to 2026-12-16 | OpenAI | OpenCode | 6 | 23 | 261M |
| 2026-12-16 to 2026-12-19 | Google | OpenCode, then Antigravity | 4 | 7 | 61M |
| 2026-12-20 to 2026-12-21 | OpenAI | OpenCode | 2 | 4 | 48M |
| 2026-12-21 to 2026-12-23 | Anthropic | Claude Code | 3 | 10 | 70M |

The models were Claude Opus 5.5, GPT-6.1 Sol (the high variant) and Gemini 4 Neon.

Two limit hits are on record. OpenAI answered "The usage limit has been reached" from 2026-12-16 00:31 UTC, 2901 times that day. Google stopped on its monthly quota at 2026-12-20 12:17 UTC, with no reset until the new year. Claude had no rate-limit message at all.

## Who finished more, and what it cost

| Provider | Tasks worked | Tasks finished | Finished per active day | Fresh input per task | Output per task | Cache read per task |
|---|---|---|---|---|---|---|
| Anthropic | 89 | 68 | 5.7 | 2.8M | 197K | 37M |
| OpenAI | 30 | 27 | 3.4 | 5.8M | 329K | 124M |
| Google | 7 | 7 | 1.8 | 3.7M | 443K | 87M |
| Mixed (no provider at 80%) | 10 | 6 | — | — | — | — |

The token columns are medians per finished task.

![Median tokens per finished task: fresh input 2.8M, 5.8M and 3.7M; output 197K, 329K and 443K; cache read 37M, 124M and 87M for Anthropic, OpenAI and Google.](/images/posts/autopilot-providers-tokens-per-task.png)

Per finished task, OpenAI read 2.1x the fresh input of Claude and 3.4x the cache reads. Google read 1.3x the fresh input and 2.4x the cache reads, and wrote the most output.

What does a task cost in quota? I have no history of the percentage meters, only the limit hits and a few readings. Still, it gives a rough picture:

| Provider | What happened | Tasks finished | Quota per task |
|---|---|---|---|
| OpenAI | limit hit 4.6 days after the first use | 23 | at most 4.3% of the plan limit |
| Google | monthly stop 3.7 days after the first use | 7 | at most 14.3% of the month |
| Anthropic | weekly window opened on 2026-12-22 11:00 UTC, 8-22% used | 8 | 1.0-2.8% of the week |

"At most", because my Mac used the same plans: part of each limit went to other work. The Claude meter is shaky too. Parallel sessions report their own values, and within a quarter of an hour I read anything in 8-22%. So I give the range.

Google also hit a quota window earlier: on 2026-12-18 the service sent 4 recovery lines to waiting runs after an Antigravity quota reset. And today the Google weekly meter shows 99% used.

## Who got stuck

Tokens are one thing. An autopilot also has to keep moving without me. The service checks every run each minute, and these signals show where a run got stuck:

- **failed health recovery**: the service nudged a run twice and it still didn't move;
- **stall warning**: the service saw no meaningful work and queued a health nudge;
- **session restart**: the service started the run session again;
- **rework loop**: the run went back from QA or review to coding.

| Provider | Active run-days | Failed health recoveries | Stall warnings | Session restarts | Rework loops |
|---|---|---|---|---|---|
| Anthropic | 42 | 0.95 | 0.71 | 0.86 | 0.86 |
| OpenAI | 73 | 2.55 | 3.36 | 2.23 | 0.95 |
| Google | 15 | 9.0 | 1.0 | 3.0 | 1.13 |

All values are per active run-day: one run that worked on one day. They count from 2026-12-12 only. The early Claude period is not in this table at all. That is missing data, not zero stalls.

![Stuck signals per active run-day from 2026-12-12: failed health recovery, stall warning, session restart and rework loop for Anthropic, OpenAI and Google.](/images/posts/autopilot-providers-stuck-per-day.png)

The rework loops are close for all three: 0.86, 0.95 and 1.13. So QA and review sent work back about equally often. The big difference is staying alive. OpenAI stalled the most, and Google needed rescue the most: 9.0 failed health recoveries per run-day. Claude needed the fewest nudges.

## What I felt vs what the data says

Here are my own words from the request, and the numbers next to them.

> "OpenAI is eaten almost to zero in two days"

**Corrected.** The first OpenAI session started on 2026-12-11 09:26 UTC, and the limit came on 2026-12-16 00:31 UTC. That is 4.6 days, not two.

> "Google also ran out in two days, on nothing much"

**Partly right.** The monthly stop came 3.7 days after the first Google session. But "on nothing much" is fair: 7 finished tasks, the lowest of the three, and 1.8 per active day.

> "Claude works here for the second day, used 10-15% and did many more tasks"

**Confirmed, with a wider range.** The meter readings say 8-22% of the week for 8 finished tasks. Across the whole window Claude finished 68 tasks, at 5.7 per active day. The 10-15% is my observation from the meter, not a measured history.

## Which model when

So, what do I use now? Here is my advice, each point with its number:

- **Claude Opus 5.5 in Claude Code** is my default autopilot driver for long, multi-step app code tasks. It finished 5.7 tasks per active day, read 2.8M fresh input per task, needed 0.95 health rescues per run-day and never hit a rate limit.
- **GPT-6.1 Sol in OpenCode** is a solid backup for bounded app code tasks when Claude's week runs low. It finished 27 tasks at 3.4 per active day. But it reads 2.1x the fresh input per task and stalls 3.36 times per run-day, and its limit came after 4.6 days. Use it in bursts, not day and night.
- **Gemini 4 Neon in Antigravity** fits small, isolated jobs, or a reserve when the other two are out. 9.0 failed health recoveries per run-day and a monthly stop after 3.7 days make it a poor driver for long unattended runs.

And by kind of task? The finished tasks were mostly app code: 63 of 68 for Claude, 26 of 27 for OpenAI and 6 of 7 for Google. Articles and skill work were too few to rank, so I don't.

## Summary

Three weeks, three providers, one board. Claude finished the most tasks per day, used the fewest tokens per task and got stuck the least. OpenAI did real work but burned its plan in 4.6 days. Google ran out of its monthly quota in 3.7 days and needed the most rescue. My feeling was right about the winner and too harsh about the timing.

The bigger lesson for me: for an autopilot, staying alive matters as much as being smart. A model that stalls needs a human, and then it isn't an autopilot anymore!

Thanks for reading!

PS: Do you run agents unattended? Which provider survives your nights? Let me know your thoughts on this!
