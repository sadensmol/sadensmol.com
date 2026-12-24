+++
title = 'Three Weeks, Three Providers: Who Survives My Autopilot?'
slug = 'openai-google-anthropic-autopilot-three-weeks'
date = 2026-12-24
draft = false
description = 'I ran my autopilot on OpenAI, Google and Anthropic for three weeks. Tokens, stalls and quota per task, with real numbers.'
tags = ['ai', 'llm', 'software-development']
+++

At 00:31 UTC on 2026-12-16, my autopilot got a short message from OpenAI: "The usage limit has been reached". By 18:48 it had heard the same sentence 2901 times.

Nobody was there to read it. That's the whole idea of an autopilot: it works while I sleep. But it made me curious. For three weeks I had switched its brain between Anthropic, OpenAI and Google, on the same stream of tasks. Which one actually did the job? Let's try to figure it out, with real numbers!

![Timeline from 2026-12-03 to 2026-12-23: Anthropic with Claude Code, then OpenAI with OpenCode, Google with OpenCode and then Antigravity, OpenAI again and Anthropic again, with the OpenAI limit on 2026-12-16 and the Google quota stop on 2026-12-20 marked.](/images/posts/autopilot-providers-timeline.jpg)

## Meet the night shift

My autopilot is one of my agent skills. I post a request in Slack, and a service turns it into a Linear issue and starts a run. Inside the run, three agents do the work. A builder writes the plan and the code, QA writes the checks first, and a reviewer reads the result. At the end there is a pull request, and no human step before it.

The full description is here:

https://sadensmol.com/skills/autopilot/

It doesn't live on my Mac. It lives in a Docker box on a small board, and the box has all three harnesses installed: Claude Code, OpenCode and Antigravity. The control room uses one of them, and every run follows it. So I can swap the provider in one command, and the tasks stay the same. A perfect setup for a comparison!

![The run flow inside the Docker box: request in Slack, autopilot service, Linear issue, run session, builder writes the plan, QA writes the checks, builder writes the code, reviewer checks it, pull request.](/images/posts/autopilot-providers-setup.jpg)

Here is the board, as the box reports it:

| What | Value |
|---|---|
| Board | NVIDIA Jetson Orin Nano Engineering Reference Developer Kit Super |
| CPU | 6 × Cortex-A78AE, up to 1728 MHz |
| Memory | 7.4 GiB RAM, 18.0 GiB swap |
| Disk | 914 GiB root disk, 98 GiB encrypted disk |
| Software | Docker 29.1.3, kernel 6.8.12-1021-tegra |

Yes, 7.4 GiB of RAM for a whole agent team. The models think in the cloud, so the board only drives the harnesses. Memory is still the tight part: a guard keeps the control room alive when the kernel must kill something, so a test run dies before the autopilot does. My logins, workspaces and transcripts sit on the encrypted disk, and only I can open it.

## Three weeks, five shifts

Here is how the shifts went:

| Shift | Provider | Harness | Active days | Tasks finished | Fresh input |
|---|---|---|---|---|---|
| 2026-12-03 to 2026-12-11 | Anthropic | Claude Code | 9 | 58 | 213M |
| 2026-12-11 to 2026-12-16 | OpenAI | OpenCode | 6 | 23 | 261M |
| 2026-12-16 to 2026-12-19 | Google | OpenCode, then Antigravity | 4 | 7 | 61M |
| 2026-12-20 to 2026-12-21 | OpenAI | OpenCode | 2 | 4 | 48M |
| 2026-12-21 to 2026-12-23 | Anthropic | Claude Code | 3 | 10 | 70M |

**Shift one, Claude Opus 5.5.** A strong start: 58 finished tasks in 9 days. The service didn't log stalls yet, so I judge this shift on its output only.

**Shift two, GPT-6.1 Sol.** OpenCode ran it on the high variant in 444 sessions, and on the default one in 8. It did real work: 23 finished tasks in 6 days. Then came the night from the beginning of this post.

**Shift three, Gemini 4 Neon.** Google started in OpenCode and moved to Antigravity a day later. It finished 7 tasks in 4 days. Then, at 12:17 UTC on 2026-12-20, it stopped on its monthly quota, with no reset until the new year. Ouch!

**Shift four, OpenAI again.** A short comeback: 4 tasks in 2 days.

**Shift five, Claude again.** 10 tasks in 3 days, and it's still running as I write this. Claude had no rate-limit message in all three weeks.

## The scoreboard

| Provider | Tasks worked | Tasks finished | Finished per active day | Fresh input per task | Output per task | Cache read per task |
|---|---|---|---|---|---|---|
| Anthropic | 89 | 68 | 5.7 | 2.8M | 197K | 37M |
| OpenAI | 30 | 27 | 3.4 | 5.8M | 329K | 124M |
| Google | 7 | 7 | 1.8 | 3.7M | 443K | 87M |
| Mixed (no provider at 80%) | 10 | 6 | — | 6.2M | 700K | 177M |

The token columns are medians per finished task. "Mixed" tasks had no provider with 80% of their tokens: they lived through a switch. They are also the most expensive tasks of all.

![Median tokens per finished task: fresh input 2.8M, 5.8M and 3.7M; output 197K, 329K and 443K; cache read 37M, 124M and 87M for Anthropic, OpenAI and Google.](/images/posts/autopilot-providers-tokens-per-task.jpg)

Per finished task, OpenAI read 2.1x the fresh input of Claude and 3.4x the cache reads. Google read 1.3x the fresh input and 2.4x the cache reads, and wrote the most output of all three.

## The bill

Tokens are nice, but what I really pay with is the plan quota. Sadly, nothing keeps a history of the percentage meters. I have the limit hits and a few readings, and that's enough for a rough bill:

| Provider | What happened | Tasks finished | Quota per task |
|---|---|---|---|
| OpenAI | limit hit 4.6 days after the first use | 23 | at most 4.3% of the plan limit |
| Google | monthly stop 3.7 days after the first use | 7 | at most 14.3% of the month |
| Anthropic | weekly window opened on 2026-12-22 11:00 UTC, 8-22% used | 8 | 1.0-2.8% of the week |

Why "at most"? My Mac uses the same plans, so part of each limit went to other work. The Claude meter is shaky too: parallel sessions report their own values, and within a quarter of an hour I read anything in 8-22%. So I give the range.

Google hit a quota window before the big stop as well. On 2026-12-18 the service sent 4 recovery lines to waiting runs after an Antigravity quota reset. And at 06:08 UTC on 2026-12-24, just before its weekly reset at 09:29, the Google meter read 99%.

## Who got stuck

Tokens are one thing. But an autopilot also has to keep moving without me. The service checks every run each minute, and four signals show where a run got stuck:

- **failed health recovery**: the service nudged a run twice, and it still didn't move;
- **stall warning**: the service saw no meaningful work and queued a health nudge;
- **session restart**: the service started the run session again;
- **rework loop**: QA or review sent the run back to coding.

| Provider | Active run-days | Failed health recoveries | Stall warnings | Session restarts | Rework loops |
|---|---|---|---|---|---|
| Anthropic | 42 | 0.95 | 0.71 | 0.86 | 0.86 |
| OpenAI | 73 | 2.55 | 3.36 | 2.23 | 0.95 |
| Google | 15 | 9.0 | 1.0 | 3.0 | 1.13 |

All values are per active run-day, which is one run working on one day. They count from 2026-12-12 only, because the service didn't log these signals before. So the first Claude shift isn't in this table at all. That's missing data, not zero stalls!

![Stuck signals per active run-day from 2026-12-12: failed health recovery 0.95, 2.55 and 9.0; stall warning 0.71, 3.36 and 1.0; session restart 0.86, 2.23 and 3.0; rework loop 0.86, 0.95 and 1.13 for Anthropic, OpenAI and Google.](/images/posts/autopilot-providers-stuck-per-day.jpg)

Now look closer, because one day can paint a whole bar. The failed recoveries pile up on the switch days. Google got 101 of its 135 on 2026-12-17, the day it moved to Antigravity. OpenAI got 107 of its 186 on 2026-12-20, its comeback day. Even Claude got 39 of its 40 on 2026-12-21, its own first day back. So this bar mostly shows how painful a switch is, not how smart a model is.

The stall warnings are a bit more honest. OpenAI still leads with 3.36 per run-day, even though 84 of its 245 fell on one day, 2026-12-14. And the rework loops are close for all three: 0.86, 0.95 and 1.13. QA and review sent work back about equally often.

## My gut vs the numbers

Before I counted anything, I had a strong opinion. Here it is, in my own words from the request, next to the data.

> "OpenAI is eaten almost to zero in two days"

**Corrected.** The first OpenAI session started at 09:26 UTC on 2026-12-11, and the limit came at 00:31 UTC on 2026-12-16. That is 4.6 days, not two.

> "Google also ran out in two days, on nothing much"

**Partly right.** The monthly stop came 3.7 days after the first Google session. But "on nothing much" is fair: 7 finished tasks, the fewest of the three, at 1.8 per active day.

> "Claude works here for the second day, used 10-15% and did many more tasks"

**Confirmed, with a wider range.** The meter readings say 8-22% of the week for 8 finished tasks. Over the whole window Claude finished 68 tasks, at 5.7 per active day. The 10-15% was my own look at the meter, not a measured history.

## So which one do I use?

Almost all finished tasks were app code: 63 of 68 for Claude, 26 of 27 for OpenAI and 6 of 7 for Google. Articles and skill work were too few to rank, so this advice is for app code:

- **Claude Opus 5.5 in Claude Code is my default driver.** It finished 5.7 tasks per active day, read 2.8M fresh input per task, had 0.71 stall warnings per run-day and never hit a rate limit.
- **GPT-6.1 Sol in OpenCode is my backup, in bursts.** It finished 3.4 tasks per active day, so it can carry the work when Claude's week runs low. But it read 2.1x the fresh input per task, had 3.36 stall warnings per run-day and hit its limit after 4.6 days. Not for day and night.
- **Gemini 4 Neon in Antigravity is my reserve.** It finished 1.8 tasks per active day and stopped on its monthly quota after 3.7 days, at up to 14.3% of the month per task. Its 9.0 failed recoveries come mostly from one switch day, so I don't judge it on that number. The quota alone keeps it off the night shift.

And one more piece of advice for free: don't switch in the middle of a task. The mixed tasks read 6.2M fresh input each, more than any single provider.

## How I counted (and where it can lie)

All numbers come from five local stores on the board:

- **the autopilot service store**: every run, its phases and its merged pull requests;
- **the service log**: health checks, stall warnings, session restarts and quota stops;
- **the Claude Code transcripts**: model and token usage of every message;
- **the OpenCode store and its log**: tokens per session, and the usage-limit errors;
- **the Antigravity store**: conversations, steps and token usage per request.

A **task** is one autopilot run. It is **finished** when its pull request was merged in the window, 2026-12-03 to 2026-12-23. Each run counts for the provider that spent at least 80% of its tokens, or it goes to "mixed". I show **fresh input**, **output** and **cache read** apart, because cache reads are most of the volume and one sum would hide the fresh work.

Antigravity keeps its token counts in an undocumented binary format. I decoded it and checked it: in 5965 of 6006 request pairs, the cache read of a request equals the full input of the request before it. That's how a growing conversation looks, so I trust these numbers.

And here are the five ways this comparison can lie:

- **Different task mix.** Each provider worked in a different week, on different tasks.
- **The service changed.** I kept fixing the autopilot itself during these three weeks.
- **Stall data starts on 2026-12-12.** The service didn't log health and stall signals before that day.
- **Different plan windows.** Claude shows a weekly meter, Google a short and a weekly one, and Google finally stopped on a monthly quota.
- **Plans count the whole account.** My sessions on the Mac use the same plans as the board.

So it's a field report, not a benchmark. But it's my field, and my tasks!

## Summary

Three weeks, three providers, one small board. Claude finished the most tasks per day, used the fewest tokens per task and never hit a rate limit. OpenAI did real work, but ran into its limit after 4.6 days. Google stopped on its monthly quota after 3.7 days, with the fewest finished tasks.

My gut was right about the winner and too harsh about the timing. And the biggest surprise wasn't a model at all: the switch days had the most stuck runs, and the tasks that lived through a switch cost the most tokens.

Thanks for reading!

PS: Do you run agents unattended? Which provider survives your nights? Let me know your thoughts on this!
