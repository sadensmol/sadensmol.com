+++
title = 'Three Weeks, Three Providers: Who Survives My Autopilot?'
slug = 'openai-google-anthropic-autopilot-three-weeks'
date = 2026-12-24
draft = false
description = 'I ran my autopilot on Anthropic, OpenAI and Google for three weeks. What the tokens bought, who got stuck, and the final places.'
tags = ['ai', 'llm', 'software-development']
+++

In three weeks my autopilot spent 691M fresh tokens on three providers. I switched its brain between Anthropic, OpenAI and Google, and counted what each one bought:

![Where the fresh tokens went, and finished tasks per 100M fresh tokens. Anthropic with Claude Code: 300M fresh tokens, 84.6% in merged runs, 13.1% in runs still going at the cutoff, 23.4 tasks per 100M. OpenAI with OpenCode: 332M, 71% merged, 22.4% in the control room, 8.9 per 100M. Google with Antigravity: 59M, 81.3% merged, 17.2% in the control room, 13.5 per 100M.](/images/posts/autopilot-providers-spend.jpg)

Overall, 78% of the fresh tokens ended in merged work and 13% went to the control room, the session that watches the runs. Claude bought 23.4 finished tasks per 100M fresh tokens, Google 13.5 and OpenAI 8.9. With OpenAI driving, the control room alone ate 22.4%.

The final places are in the summary at the end. Let's see where they come from!

## Meet the night shift

My autopilot is one of my agent skills. I post a request in Slack, a service turns it into a Linear issue and starts a run. A builder writes the plan and the code, QA writes the checks first, and a reviewer reads the result. At the end there is a pull request, with no human step before it. The full description is here:

https://sadensmol.com/skills/autopilot/

A small always-on board at home runs a Docker box with three harnesses: Claude Code, OpenCode and Antigravity. The models think in the cloud. The control room uses one harness, and every run follows it, so I can swap the provider in one command.

![The run flow inside a Docker box on a small board at home, with three harnesses inside and the models in the cloud: request in Slack, autopilot service, Linear issue, run session, builder writes the plan, QA writes the checks, builder writes the code, reviewer checks it, pull request.](/images/posts/autopilot-providers-setup.jpg)

## Five shifts

- **Claude Opus 5.5, 2026-12-03 to 2026-12-11:** 58 finished tasks in 9 active days.
- **GPT-6.1 Sol, 2026-12-11 to 2026-12-16:** 23 tasks in 6 days, mostly on the high variant (444 sessions, 8 on the default one). Then the plan limit stopped it.
- **Gemini 4 Neon in Antigravity, 2026-12-17 to 2026-12-19:** 7 tasks in 3 days. Then the monthly quota stopped it, with no reset until the new year. Ouch!
- **GPT-6.1 Sol again, 2026-12-20 to 2026-12-21:** 4 tasks in 2 days.
- **Claude Opus 5.5 again, 2026-12-21 to 2026-12-23:** 10 tasks in 3 days, and it's still driving.

## What one task costs

![What one finished task costs. Tasks per active day: Anthropic 5.7 (68 of 89 finished), OpenAI 3.4 (27 of 30), Google 2.3 (7 of 7). Median fresh input per finished task: 2.8M, 5.8M and 2.6M, and 5.9M for mixed tasks. Median output: 197K, 329K and 316K, and 655K for mixed tasks. Median cache read: 37M, 124M and 61M, and 171M for mixed tasks. Plan quota per finished task: 1.0-2.8% of a week for Anthropic, up to 4.3% of the plan limit for OpenAI, up to 14.3% of the month for Google.](/images/posts/autopilot-providers-cost-per-task.jpg)

Google had the lowest median fresh input: 2.6M per task. Claude wrote the least output: 197K per task, against 329K for OpenAI and 316K for Google. OpenAI read 2.1x the fresh input of Claude and 3.4x the cache reads. "Mixed" tasks lived through a switch, and their median of 5.9M fresh input is the highest of all. The quota is "at most", because my Mac shares the same plans.

## Who got stuck

The service checks every run each minute. A **failed health recovery** means two nudges didn't help, a **stall warning** means no meaningful work, a **session restart** means a fresh run session, and a **rework loop** means QA or review sent the work back.

![Stuck signals per active run-day from 2026-12-12, on the same scale in every panel, over 42 run-days for Anthropic, 73 for OpenAI and 13 for Google: failed health recovery 0.95, 2.55 and 6.31; stall warning 0.71, 3.36 and 0.85; session restart 0.86, 2.23 and 2.92; rework loop 0.86, 0.95 and 1.23.](/images/posts/autopilot-providers-stuck-per-day.jpg)

The failed recoveries pile up on switch days: Google got 54 of its 82 on 2026-12-17, its first day; OpenAI 107 of 186 on 2026-12-20, its comeback day; Claude 39 of 40 on 2026-12-21. The stall warnings are more honest, and there OpenAI leads with 3.36 per run-day. The service logs these signals only from 2026-12-12, so the first Claude shift is missing here.

## What each model is good for

I checked every run in the window, not only the titles. Each run got a kind from its product, its issue title, the files its pull request changed, and the words of its issue and plan. Each role session (builder, QA or review) counts for the provider that spent 80% of that role's tokens in the run.

![Kind of work per provider. Fresh tokens per merged run: UI and visuals 2.5M for Anthropic (28 of 28 merged) and 7.1M for OpenAI (14 of 14); logic and backend 3.1M (25 of 26) and 8.1M (5 of 6); bug fixes 4.8M (9 of 10) and 4.4M (6 of 7); autopilot tooling 3.3M for Anthropic (3 of 5). Rework loops per run: UI 0.45 and 3, logic 0.51 and 3.33, bug fixes 0.7 and 2.14. Stuck signals per run: UI 1 and 19.75, logic 5.64 and 15.5, bug fixes 0 and 1.57. Every Google cell, docs and articles, and tests are thin: fewer than 5 ended runs.](/images/posts/autopilot-providers-kinds.jpg)

Claude and OpenAI merged every ended UI run: 28 of 28 and 14 of 14. So the merge rate doesn't split them, but the cost does. A merged UI run took 2.5M fresh tokens with Claude and 7.1M with OpenAI, with 0.45 against 3 rework loops per run. Logic looks the same: 3.1M against 8.1M. Bug fixes are the one kind where OpenAI was close: 4.4M against Claude's 4.8M, but with 2.14 rework loops per run against 0.7. Google's 7 tasks in 3 days give no kind with 5 ended runs, so its cells are thin.

![Roles per provider. Builder: QA fail verdicts per run 0.34 for Anthropic over 86 runs, 1.77 for OpenAI over 31 and 0 for Google over 5; review rejections per run 0.5, 0.81 and 1.2; gate fails per run 0.27, 0.13 and 0.4; builder tokens per merged run 0.9M, 1.2M and 1.1M. QA: reports that failed the work 9% of 307, 25% of 221 and 3% of 35; QA passed, then the gate failed 16% of 148 passes, 9% of 76 and 16% of 19; QA tokens per merged run 0.8M, 1.4M and 0.6M. Review: reviews that rejected the work 27% of 166, 38% of 74 and 41% of 27; P0/P1 findings per review 0.45, 0.66 and 3.22; review tokens per merged run 0.7M, 2.0M and 1.0M.](/images/posts/autopilot-providers-roles.jpg)

The roles tell another story. OpenAI was the strictest QA: it failed 25% of its QA reports, against 9% for Claude and 3% for Google. And its passes held best: the gate failed after 9% of its QA passes, against 16% for Claude and for Google. As a reviewer, Google rejected the most work, 41% of its reviews with 3.22 P0/P1 findings each, on 27 reviews in 3 days. Were those rejections right? The logs don't say, so I don't rank the reviewers.

- **Claude Opus 5.5: building UI and logic, and the night shift.** The cheapest merged runs and the fewest rework loops in both kinds.
- **GPT-6.1 Sol: QA.** The strictest QA, and the fewest QA passes that the gate failed later. As a builder it cost more and looped more.
- **Gemini 4 Neon: too thin to place by kind.** As a reviewer it rejected the most work, but 27 reviews in 3 days are a small sample.

What about design taste and deep thinking? No counter measures them.

## My gut vs the numbers

> "OpenAI is eaten almost to zero in two days"

**Corrected.** The limit came 4.6 days after the first OpenAI session, after 23 finished tasks.

> "Google also ran out in two days, on nothing much"

**Close.** The monthly stop came 3.0 days after the first Google session, after 7 finished tasks.

> "Claude works here for the second day, used 10-15% and did many more tasks"

**Confirmed, with a wider range.** The meter showed 8-22% of the week for 8 finished tasks.

## How I counted (and where it can lie)

All numbers come from five local stores: the autopilot service store, the service log, the Claude Code transcripts, the OpenCode store and log, and the Antigravity store. A **task** is one run, **finished** when its pull request merged between 2026-12-03 and 2026-12-23. For cost per task, a run belongs to the provider with at least 80% of its tokens, else to "mixed". A merged run keeps all its tokens, also its own stalls and rework. Google counts only in Antigravity: a short Google trial in OpenCode on 2026-12-16 and 2026-12-17 is left out.

Antigravity stores its token counts in an undocumented binary format. I decoded it, and in 5965 of 6006 request pairs the cache read equals the full input of the request before it, so I trust it.

The five ways this can lie: each provider worked in a different week on different tasks; I kept changing the autopilot itself; stall data starts on 2026-12-12; each plan has its own window; and my Mac shares the plans. It's a field report, not a benchmark!

## Summary

![Final places. 1st Claude Opus 5.5 with 14 of 15 points, 2nd Gemini 4 Neon with 9, 3rd GPT-6.1 Sol with 7. Places per criterion: tasks per 100M fresh tokens 23.4, 13.5 and 8.9 for Anthropic, Google and OpenAI; tasks per active day 5.7, 2.3 and 3.4; ended runs merged 94%, 100% and 90%; stall warnings per run-day 0.71, 0.85 and 3.36; days to a plan limit: never hit, 3.0 and 4.6.](/images/posts/autopilot-providers-scorecard.jpg)

Five criteria, 3 points for a 1st place, 2 for a 2nd and 1 for a 3rd:

1. **Claude Opus 5.5 in Claude Code, 14 of 15 points.** The most work per token and per day, the fewest stalls, and no rate limit in three weeks. Best for building UI and logic, and for the night shift.
2. **Gemini 4 Neon in Antigravity, 9 points.** Every ended run merged and few stall warnings, but its plan stopped it after 3.0 days. A strict reviewer, kept as a reserve. A small sample: 7 tasks in 3 days.
3. **GPT-6.1 Sol in OpenCode, 7 points.** Real work, but the most stall warnings and the most tokens per task. Best as QA: the strictest one, and its passes held best.

And don't switch in the middle of a task: the failed recoveries pile up on switch days, and mixed tasks cost the most tokens.

Thanks for reading!

PS: Do you run agents unattended? Which model wins your nights? Let me know your thoughts on this!
