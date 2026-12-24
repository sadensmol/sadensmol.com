+++
title = 'Three Weeks, Three Providers: Who Survives My Autopilot?'
slug = 'openai-google-anthropic-autopilot-three-weeks'
date = 2026-12-24
draft = false
description = 'I ran my autopilot on OpenAI, Google and Anthropic for three weeks. Where the tokens went, what they bought, and who got stuck.'
tags = ['ai', 'llm', 'software-development']
+++

In three weeks my autopilot spent 700M fresh tokens on three providers. That's fresh input plus output, without the cache reads. Some of those tokens turned into merged pull requests. Some went to the control room, and some went into runs that never merged.

So the real question isn't when a limit ran out. It's what I got for my tokens! I switched the autopilot's brain between Anthropic, OpenAI and Google, on the same stream of tasks, and counted. Let's see, with real numbers.

![Where the fresh tokens went, per provider and harness, and finished tasks per 100M fresh tokens. Anthropic with Claude Code: 300M fresh tokens, 84.6% in merged runs, 13.1% in runs still going at the cutoff, 23.4 finished tasks per 100M. OpenAI with OpenCode: 332M, 71% merged, 22.4% in the control room, 8.9 per 100M. Google with OpenCode: 8M, 73.3% merged, 26.7% in the control room, 7.5 per 100M. Google with Antigravity: 59M, 81.3% merged, 17.2% in the control room, 12.6 per 100M.](/images/posts/autopilot-providers-spend.jpg)

Overall, 78% of the fresh tokens ended in merged work, and 13% went to the control room. Not bad! But look at the bottom half. Claude Opus 5.5 in Claude Code bought 23.4 finished tasks per 100M fresh tokens. OpenAI in OpenCode bought 8.9. Google bought 12.6 in Antigravity and 7.5 in OpenCode. Same autopilot, same kind of tasks, and Claude got more than twice the work per token of OpenAI.

The gray part surprised me most. The control room is the session that watches the runs and starts new ones: overhead, not work. With OpenAI in the driver's seat, it ate 22.4% of the fresh tokens. With Claude, it took 1.6%.

The red part is the closest thing to waste that I can measure: runs that ended without a merged pull request. OpenAI has 5.8% there, and Claude 0.8%. The yellow part on Claude's bar is 13.1% in runs that were still going when I cut the data. Claude is still driving as I write this, so some of it can still turn into merged work.

## Meet the night shift

My autopilot is one of my agent skills. I post a request in Slack, and a service turns it into a Linear issue and starts a run. Inside the run, three agents do the work. A builder writes the plan and the code, QA writes the checks first, and a reviewer reads the result. At the end there is a pull request, and no human step before it.

The full description is here:

https://sadensmol.com/skills/autopilot/

It doesn't live on my Mac. A small always-on board at home runs a Docker box with three harnesses: Claude Code, OpenCode and Antigravity. The models think in the cloud, so the board only drives the harnesses. The control room uses one of them, and every run follows it. So I can swap the provider in one command, and the tasks stay the same. A perfect setup for a comparison!

![The run flow inside a Docker box on a small board at home, with three harnesses inside and the models in the cloud: request in Slack, autopilot service, Linear issue, run session, builder writes the plan, QA writes the checks, builder writes the code, reviewer checks it, pull request.](/images/posts/autopilot-providers-setup.jpg)

## Three weeks, five shifts

**Shift one, Claude Opus 5.5, 2026-12-03 to 2026-12-11.** A strong start: 58 finished tasks in 9 active days. The service didn't log stalls yet, so I judge this shift on its output only.

**Shift two, GPT-6.1 Sol, 2026-12-11 to 2026-12-16.** OpenCode ran it on the high variant in 444 sessions, and on the default one in 8. It did real work: 23 finished tasks in 6 days. Then the plan limit stopped it.

**Shift three, Gemini 4 Neon, 2026-12-16 to 2026-12-19.** Google started in OpenCode and moved to Antigravity a day later. It finished 7 tasks in 4 days. Then it stopped on its monthly quota, with no reset until the new year. Ouch!

**Shift four, OpenAI again, 2026-12-20 to 2026-12-21.** A short comeback: 4 tasks in 2 days.

**Shift five, Claude again, 2026-12-21 to 2026-12-23.** 10 tasks in 3 days, and it's still running. Claude had no rate-limit message in all three weeks.

## What one finished task costs

Tokens per provider are one view. Now let's look at a single finished task:

![What one finished task costs. Finished tasks per active day: Anthropic 5.7 (68 of 89 finished), OpenAI 3.4 (27 of 30), Google 1.8 (7 of 7). Median fresh input per finished task: 2.8M, 5.8M and 3.7M, and 6.2M for mixed tasks. Median cache read per finished task: 37M, 124M and 87M, and 177M for mixed tasks. Plan quota per finished task: 1.0-2.8% of a week for Anthropic, up to 4.3% of the plan limit for OpenAI, up to 14.3% of the month for Google.](/images/posts/autopilot-providers-cost-per-task.jpg)

Per finished task, OpenAI read 2.1x the fresh input of Claude and 3.4x the cache reads. Google read 1.3x the fresh input and 2.4x the cache reads. It also wrote the most output: 443K per task, against 329K for OpenAI and 197K for Claude.

The gray bars are the "mixed" tasks: no provider spent 80% of their tokens, because they lived through a switch. They are the most expensive tasks of all.

The last panel is what I really pay with: the plan quota. Sadly, nothing keeps a history of the percentage meters, so I use the limit hits and a few readings. OpenAI finished 23 tasks before its limit, so each one took at most 4.3% of it. Google finished 7 before its monthly stop, at most 14.3% each. The Claude meter showed 8-22% of the week for 8 tasks.

Why "at most"? My Mac uses the same plans, so part of each limit went to other work. The Claude meter is shaky too: parallel sessions report their own values. So I give the range.

## Who got stuck

Tokens are one thing. But an autopilot also has to keep moving without me. The service checks every run each minute, and four signals show where a run got stuck:

- **failed health recovery**: the service nudged a run twice, and it still didn't move;
- **stall warning**: the service saw no meaningful work and queued a health nudge;
- **session restart**: the service started the run session again;
- **rework loop**: QA or review sent the run back to coding.

![Stuck signals per active run-day from 2026-12-12, over 42 run-days for Anthropic, 73 for OpenAI and 15 for Google: failed health recovery 0.95, 2.55 and 9.0; stall warning 0.71, 3.36 and 1.0; session restart 0.86, 2.23 and 3.0; rework loop 0.86, 0.95 and 1.13.](/images/posts/autopilot-providers-stuck-per-day.jpg)

All values are per active run-day, which is one run working on one day. They count from 2026-12-12 only, because the service didn't log these signals before. So the first Claude shift isn't in this chart at all. That's missing data, not zero stalls!

Now look closer, because one day can paint a whole bar. The failed recoveries pile up on the switch days. Google got 101 of its 135 on 2026-12-17, the day it moved to Antigravity. OpenAI got 107 of its 186 on 2026-12-20, its comeback day. Even Claude got 39 of its 40 on 2026-12-21, its own first day back. So this bar mostly shows how painful a switch is, not how smart a model is.

The stall warnings are a bit more honest. OpenAI still leads with 3.36 per run-day, even though 84 of its 245 fell on one day, 2026-12-14. And the rework loops are close for all three: 0.86, 0.95 and 1.13. QA and review sent work back about equally often.

## My gut vs the numbers

Before I counted anything, I had a strong opinion. Here it is, in my own words from the request, next to the data.

> "OpenAI is eaten almost to zero in two days"

**Corrected.** The first OpenAI session started on 2026-12-11, and the limit came 4.6 days later, not two. And it finished 23 tasks on the way.

> "Google also ran out in two days, on nothing much"

**Partly right.** The monthly stop came 3.7 days after the first Google session. But "on nothing much" is fair: 7 finished tasks, the fewest of the three, at 1.8 per active day.

> "Claude works here for the second day, used 10-15% and did many more tasks"

**Confirmed, with a wider range.** The meter readings say 8-22% of the week for 8 finished tasks. Over the whole window Claude finished 68 tasks, at 5.7 per active day, and bought the most tasks per token. The 10-15% was my own look at the meter, not a measured history.

## So which one do I use?

Almost all finished tasks were app code: 63 of 68 for Claude, 26 of 27 for OpenAI and 6 of 7 for Google. Articles and skill work were too few to rank, so this advice is for app code:

- **Claude Opus 5.5 in Claude Code is my default driver.** It bought 23.4 finished tasks per 100M fresh tokens and 5.7 tasks per active day. It had 0.71 stall warnings per run-day and never hit a rate limit.
- **GPT-6.1 Sol in OpenCode is my backup, in bursts.** It finished 3.4 tasks per active day, so it can carry the work when Claude's week runs low. But it bought 8.9 tasks per 100M fresh tokens, its control room ate 22.4% of them, and it had 3.36 stall warnings per run-day. Not for day and night.
- **Gemini 4 Neon in Antigravity is my reserve.** It bought 12.6 tasks per 100M fresh tokens, but only 1.8 tasks per active day, at up to 14.3% of the month per task. Its 9.0 failed recoveries come mostly from one switch day, so I don't judge it on that number. The monthly quota alone keeps it off the night shift.

And one more piece of advice for free: don't switch in the middle of a task. The mixed tasks read 6.2M fresh input each, more than any single provider.

## How I counted (and where it can lie)

All numbers come from five local stores on the board:

- **the autopilot service store**: every run, its phases and its merged pull requests;
- **the service log**: health checks, stall warnings, session restarts and quota stops;
- **the Claude Code transcripts**: model and token usage of every message;
- **the OpenCode store and its log**: tokens per session, and the usage-limit errors;
- **the Antigravity store**: conversations, steps and token usage per request.

A **task** is one autopilot run. It is **finished** when its pull request was merged in the window, 2026-12-03 to 2026-12-23. For the cost per task, each run counts for the provider that spent at least 80% of its tokens, or it goes to "mixed". I show **fresh input**, **output** and **cache read** apart, because cache reads are most of the volume and one sum would hide the fresh work.

For the token split, each run's fresh tokens go to its state at the cutoff: merged in the window, still running, or ended without a merge. A merged run keeps all its tokens, also its own stalls and rework, because the logs can't split them. A task worked by two providers counts for each of them by its token share. My work outside the autopilot is left out.

Antigravity keeps its token counts in an undocumented binary format. I decoded it and checked it: in 5965 of 6006 request pairs, the cache read of a request equals the full input of the request before it. That's how a growing conversation looks, so I trust these numbers.

And here are the five ways this comparison can lie:

- **Different task mix.** Each provider worked in a different week, on different tasks.
- **The service changed.** I kept fixing the autopilot itself during these three weeks.
- **Stall data starts on 2026-12-12.** The service didn't log health and stall signals before that day.
- **Different plan windows.** Claude shows a weekly meter, Google a short and a weekly one, and Google finally stopped on a monthly quota.
- **Plans count the whole account.** My sessions on the Mac use the same plans as the board.

So it's a field report, not a benchmark. But it's my field, and my tasks!

## Summary

Three weeks, three providers, 700M fresh tokens. Claude bought the most finished tasks per token, finished the most tasks per day and never hit a rate limit. OpenAI did real work, but a big part of its tokens went to the control room. Google stopped on its monthly quota, with the fewest finished tasks.

My gut was right about the winner and too harsh about the timing. And the biggest surprise wasn't a model at all: the switch days had the most stuck runs, and the tasks that lived through a switch cost the most tokens.

Thanks for reading!

PS: Do you run agents unattended? Where do your tokens go? Let me know your thoughts on this!
