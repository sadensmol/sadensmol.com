+++
title = 'Three Weeks, Three Providers: Who Survives My Autopilot?'
slug = 'openai-google-anthropic-autopilot-three-weeks'
date = 2026-12-24
draft = false
description = 'I ran my autopilot on Anthropic, OpenAI and Google for three weeks. What the tokens bought, who got stuck, and the final places.'
tags = ['ai', 'llm', 'software-development']
+++

In three weeks my autopilot spent 691M fresh tokens on three providers. I switched its brain between Anthropic, OpenAI and Google, and counted what each one bought. Here is the short answer first:

![Final places. 1st Claude Opus 5.5 with 14 of 15 points, 2nd Gemini 4 Neon with 9, 3rd GPT-6.1 Sol with 7. Places per criterion: tasks per 100M fresh tokens 23.4, 13.5 and 8.9 for Anthropic, Google and OpenAI; tasks per active day 5.7, 2.3 and 3.4; ended runs merged 94%, 100% and 90%; stall warnings per run-day 0.71, 0.85 and 3.36; days to a plan limit: never hit, 3.0 and 4.6.](/images/posts/autopilot-providers-scorecard.jpg)

Five criteria, 3 points for a 1st place, 2 for a 2nd and 1 for a 3rd:

1. **Claude Opus 5.5 in Claude Code, 14 of 15 points.** The most work per token and per day, the fewest stalls, and no rate limit in three weeks.
2. **Gemini 4 Neon in Antigravity, 9 points.** Lean and clean, but its plan stopped it after 3.0 days.
3. **GPT-6.1 Sol in OpenCode, 7 points.** Real work, but the most stalls and the most tokens per task.

Now let's see where these places come from!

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

## What the tokens bought

![Where the fresh tokens went, and finished tasks per 100M fresh tokens. Anthropic with Claude Code: 300M fresh tokens, 84.6% in merged runs, 13.1% in runs still going at the cutoff, 23.4 tasks per 100M. OpenAI with OpenCode: 332M, 71% merged, 22.4% in the control room, 8.9 per 100M. Google with Antigravity: 59M, 81.3% merged, 17.2% in the control room, 13.5 per 100M.](/images/posts/autopilot-providers-spend.jpg)

Overall, 78% of the fresh tokens ended in merged work and 13% went to the control room, the session that watches the runs. Claude bought 23.4 finished tasks per 100M fresh tokens, Google 13.5 and OpenAI 8.9. With OpenAI driving, the control room alone ate 22.4%.

## What one task costs

![What one finished task costs. Tasks per active day: Anthropic 5.7 (68 of 89 finished), OpenAI 3.4 (27 of 30), Google 2.3 (7 of 7). Median fresh input per finished task: 2.8M, 5.8M and 2.6M, and 5.9M for mixed tasks. Median output: 197K, 329K and 316K, and 655K for mixed tasks. Median cache read: 37M, 124M and 61M, and 171M for mixed tasks. Plan quota per finished task: 1.0-2.8% of a week for Anthropic, up to 4.3% of the plan limit for OpenAI, up to 14.3% of the month for Google.](/images/posts/autopilot-providers-cost-per-task.jpg)

Google was the leanest on fresh input, with a median of 2.6M per task. Claude wrote the least output: 197K per task, against 329K for OpenAI and 316K for Google. OpenAI read 2.1x the fresh input of Claude and 3.4x the cache reads. "Mixed" tasks lived through a switch, and their median of 5.9M fresh input is the highest of all. The quota is "at most", because my Mac shares the same plans.

## Who got stuck

The service checks every run each minute. A **failed health recovery** means two nudges didn't help, a **stall warning** means no meaningful work, a **session restart** means a fresh run session, and a **rework loop** means QA or review sent the work back.

![Stuck signals per active run-day from 2026-12-12, on the same scale in every panel, over 42 run-days for Anthropic, 73 for OpenAI and 13 for Google: failed health recovery 0.95, 2.55 and 6.31; stall warning 0.71, 3.36 and 0.85; session restart 0.86, 2.23 and 2.92; rework loop 0.86, 0.95 and 1.23.](/images/posts/autopilot-providers-stuck-per-day.jpg)

The failed recoveries pile up on switch days: Google got 54 of its 82 on 2026-12-17, its first day; OpenAI 107 of 186 on 2026-12-20, its comeback day; Claude 39 of 40 on 2026-12-21. The stall warnings are more honest, and there OpenAI leads with 3.36 per run-day. The service logs these signals only from 2026-12-12, so the first Claude shift is missing here.

## What each model is good for

![Finished tasks by kind of work. UI and visuals: Claude 28 merged of 28 ended, GPT 8 of 8, Gemini no runs. Articles and docs: Claude 2 of 2, GPT 1 of 2, Gemini no runs. Autopilot and skills: Claude 3 of 5, GPT no runs, Gemini 1 of 1. Bug-fix batches: Claude 7 of 8, GPT 4 of 5, Gemini 3 of 3. Logic and backend: Claude 28 of 29, GPT 12 of 13, Gemini 1 of 1. Tests and QA: Claude no runs, GPT 2 of 2, Gemini 2 of 2.](/images/posts/autopilot-providers-best-for.jpg)

The kind comes from each issue title. Here is what the data supports, with small samples marked:

- **Claude Opus 5.5: UI, logic and long unattended loops.** 28 of 28 UI runs and 28 of 29 logic runs merged, with the fewest stalls. Autopilot and skill work was its weakest kind: 3 of 5, a small sample.
- **GPT-6.1 Sol: logic and UI, under supervision.** 12 of 13 logic runs and 8 of 8 UI runs merged, but 3.36 stall warnings per run-day make it a bad night driver.
- **Gemini 4 Neon: bug fixes and tests.** 3 of 3 bug-fix batches and 2 of 2 test tasks merged, on the leanest fresh input. That's a small sample: Google worked only 7 tasks in 3 days. It never got UI work, so I can't judge it there.

What about design taste and deep thinking? No counter measures them. The closest signal is the rework loop: 0.86 per run-day for Claude, 0.95 for OpenAI and 1.23 for Google.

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

**1st Claude Opus 5.5, 2nd Gemini 4 Neon, 3rd GPT-6.1 Sol.** Claude is my default driver for UI, logic and the night shift. Gemini is a lean reserve for bug fixes and tests, until its quota runs out, but its place rests on a small sample of 7 tasks in 3 days. GPT-6.1 Sol is the backup for daytime bursts. And don't switch in the middle of a task: the failed recoveries pile up on switch days, and mixed tasks cost the most tokens.

Thanks for reading!

PS: Do you run agents unattended? Which model wins your nights? Let me know your thoughts on this!
