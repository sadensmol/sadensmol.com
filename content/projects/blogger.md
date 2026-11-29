---
title: "blogger"
linkTitle: "blogger"
weight: 1
kicker: "Slack bot · Go"
tagline: "Your morning tech reading, picked by an AI that knows your taste"
description: "blogger, a self-hosted Slack bot in Go by Denis Sazonov: it reads the blogs you follow and every morning posts the few new posts you will actually like, picked by an LLM that learns your taste."
author: "Denis Sazonov"
features:
  - icon: "☕"
    title: "Five posts. Not five hundred."
    text: "Each morning you get the best new posts, each with a summary and one line on why it is for you. Can't wait? Type /show."
  - icon: "🎯"
    title: "It gets you. Then it gets you better."
    text: "Tap 👍 or 👎. An LLM rewrites your interest profile, and tomorrow's picks land closer."
  - icon: "🔭"
    title: "Finds blogs you didn't know you needed"
    text: "/discover searches the web for blogs like your favourites. One click on + Add and they are in."
  - icon: "🧹"
    title: "Cleans up after itself"
    text: "A blog that keeps missing gets benched. A good post you skipped gets a second chance a week later."
  - icon: "⏰"
    title: "Never misses a morning"
    text: "Box asleep at digest time? The digest posts the moment it wakes up. A failed run tries again."
  - icon: "🔒"
    title: "Your box, your subscriptions"
    text: "One Go binary in Docker on a Jetson. Runs the official Claude Code CLI, falls back to Codex, then to a local model."
stack:
  - Go
  - Slack bot
  - LLM agents
  - Self-hosted
links:
  - text: "GitHub"
    url: "https://github.com/sadensmol/blogger"
---

You follow twenty great blogs and read none of them. Blogger reads every one, throws out the noise and drops the few posts you will actually love into Slack, right on time for your morning coffee.
