+++
title = 'My Eight-Year-Old Made Her First Game in Four Days'
slug = 'my-eight-year-old-made-her-first-game-in-four-days'
date = 2026-12-12
draft = false
description = 'My daughter imagined a world, AI wrote the code, and we tried it together. Four days later, she had her first game.'
tags = ['ai', 'gaming', 'software-development']
+++

I wanted an easier way to build my own projects. Then I asked my eight-year-old daughter which game she wanted to make. Four days later, her first game had become a world she could play in.

![A girl avatar beside a metro entrance on a colorful street.](/images/posts/first-game-street.jpg)

*Her neighborhood, with a metro entrance and room to move around.*

She didn't spend those four days learning a programming language. She supplied the ideas, explained what she wanted, and tried the results. AI assistants wrote the code. I set up the system that connected those things.

That distinction matters. But it doesn't make her part small. Deciding what belongs in a game, and whether it feels right, is real creative work.

## A game about her world

The game took its name, Gladius, from her Brazilian jiu-jitsu club. BJJ, for short. Training became part of the game, but the idea grew beyond the club.

It became a simulator of a child's everyday life. There is home, a house with an elevator, neighborhood streets, school, and BJJ training. There are metro stations from Tbilisi. It is a world of familiar places, with room for more.

I like that starting point. A game doesn't need a distant planet to offer somewhere worth exploring. A bedroom, a street, and the trip between home and training can become the setting.

The character belongs to that world too. You can choose a girl or boy, a name, an age, a belt, and a kimono. You choose a home floor and a metro stop. You can choose a pet and give it a name.

![The complete character screen with two avatars, an age slider, clothing, home, and pet choices.](/images/posts/first-game-character-options.jpg)

*Choosing an avatar, name, age, clothes, home, and pet. The displayed age is a game setting, not my daughter's age.*

Those choices make the idea more personal than moving a ready-made character through somebody else's story. Even a pet's name is a small decision about what this world should contain.

The game supports Georgian, Russian, Ukrainian, and English. Language is another choice, alongside the details of the character and their home.

Then there are the rooms themselves. The bedroom has pink walls, a purple bed, and the club emblem. The world includes a bathroom too. Everyday spaces count here, not just the places where a game usually puts its big events.

![The complete pink bedroom with a purple bed, two doors, a club emblem, a girl avatar, and movement controls.](/images/posts/first-game-bedroom.jpg)

*Her bedroom, complete with a bed, doors, and a character ready to explore.*

For my daughter, the pleasure is inventing places and features, then seeing them become playable. She isn't limited to choosing from what somebody else already made. She can help decide what comes next.

## I wanted less managing, not another complicated tool

This didn't begin as a plan to teach a child to code. I wanted to speed up work on my own projects.

My requirements were simple to say: autonomous development and convenient control. I wanted the system to carry work forward, rather than need me at every step. And I wanted to control it through a conversation.

I already used reusable development skills at work. They covered familiar stages: turn an idea into a task, make a plan, build, check, and review. Then combine the approved changes and deliver the result.

I built Autopilot on that foundation. It grew out of those habits, but it runs its own workflow. For this experiment, Slack was the place where we talked to it.

Setting up the game project took me about ten minutes. That connected a dedicated Slack channel, a GitHub repository for the code, and a Linear project for the tasks. The ten minutes were project setup, not the time I spent building the whole system beforehand.

My daughter didn't need to learn what all those connections meant. She needed a place to describe a game.

## Speaking is enough to start

She could send a voice message in ordinary language. She could also send a drawing, sketch, or mockup. She could ask about progress without switching to a programming tool.

That makes an important difference. She doesn't need to translate an idea into code before someone can work on it. Her job is to explain the idea well enough, discuss it, and decide what she thinks of the result.

![A Slack voice message with reactions and a thread reply count.](/images/posts/first-game-voice-request.jpg)

*A voice message can start the next change.*

The conversation stays connected to the work. Follow-up requests belong in the same Slack thread. Linear keeps the task's history, additions, comments, and status behind that conversation.

She doesn't have to manage the task tracker herself. The useful part for her is much simpler: describe something, ask about it, then try it.

I enabled automatic merging and test starts for the game. That lets the system move completed changes forward and start a version to try. Those are settings for our project, not a reason to stop looking at what it makes.

## Playing is part of making it

The next step is a test link. We request a test, open the link on a device, and play.

If something doesn't work, or she wants it differently, the feedback goes into the same thread. The system checks the feedback, makes fixes, and follows with another test.

This is where her role becomes especially clear. A working change isn't automatically the change she imagined. She gets to look at it and decide whether it belongs in her game.

Nor does sending an idea mean it appears perfectly a moment later. We still need to try things and report problems. Four days describes the initial game, not a promise that we finished every idea or removed every bug.

The game is still developing actively. Multiplayer is already part of it too. That doesn't mean every later improvement to playing together has arrived.

![A girl avatar among illustrated passengers inside a train at Samgori.](/images/posts/first-game-samgori.jpg)

*Samgori, with train seats, illustrated passengers, and the movement controls.*

The train scene has its own illustrated passengers. The setting reaches beyond a single room, into a wider everyday world.

There is a street outside. There is a metro entrance. There is a train at Samgori. These are places to keep building on, rather than a finished list of everything the game will ever do.

## A little about what runs it

A small NVIDIA computer with 8 GB of memory runs the coordinator. Claude Code and OpenCode are alternative tools for the AI coding work. Cloudflare provides the outside test link, so we can open the game on different devices. My daughter doesn't need to manage those parts to suggest the next change.

For the game development, I used GPT-6.1 Sol High. In my setup, the usage allowance resets automatically every four days, which I find convenient. I've found $100 more than enough for my development. That's my experience with this setup, not a promise about everyone's costs or limits.

I've described the reusable skills here for readers who want the background:

https://sadensmol.com/skills/

But the part I care about most isn't the equipment or the model. It's the distance between an idea in her head and something she can try.

## Summary

I started by trying to make my own development work easier. My daughter gave that experiment a world to build.

She imagined the game, directed changes, and tested what came back. AI did the coding, and I provided the setup. After four days, we had the initial game, with plenty still to change and explore.

For me, the best part is that she can enjoy a game as its creator, not only as its player. The next idea doesn't have to stay an idea.
