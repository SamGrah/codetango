---
title: "Human-Centered Software Engineering"
synopsis: "The pitch for the dark software factory is that the humans can go home. I build software factories too, but I still hand-code one ticket a day, because the factories depend on the very skills they stop training."
date: 2026-12-06
author: Sam Graham
tags: ["agents", "architecture", "opinion"]
categories: ["Engineering Culture"]
---

I'm skeptical of the dark software factory. The term borrows from manufacturing, where a "dark factory" runs so autonomously that nobody needs to turn the lights on. Applied to software engineering, it describes a pipeline where humans define what should change and agents take it from there: they plan, write, test, deploy, and patch the code without a person approving each step. It's the endpoint a lot of the agentic coding conversation seems to be heading toward, and I understand the appeal. But even a dark factory still needs people who guide how its software and infrastructure are designed. Guidance requires understanding.

## Split Personality Disorder

Composing code by hand is still part of how I work. So is building software factories, even dark ones. Right now I'm learning the [Effect framework](https://effect.website/) for TypeScript, and the main reason, shocker, is that it seems like a solid choice for *agentic coding*.

My process and tooling are in flux. These days my responsibilities are drafting some of the tickets, managing the agent configuration, writing the specs and architecture decision records (ADRs), and monitoring the system's high-level outcomes. Coding agents translate the ADRs into tickets, which get a quick sanity check from me. The agents then turn each ticket into a PR that usually gets only a light review on my part. In production, they watch the monitoring alerts and observability data.

![Swimlane diagram of how the work divides between me and coding agents across five stages: specify, plan, implement, review, and operate. I manage the agentic system. Composing ADRs and specs is shared. Agents plan tickets, which I sanity-check, optionally hand-coding one. Agents implement the tickets, and I give the PRs a brisk review. Monitoring alerts and observability metrics is shared and feeds both my monitoring of system outcomes and a completely dark path for bug fixes and security updates with a small blast radius.](/diagrams/human-centered-division-of-work.svg)
*How the work divides between me and the coding agents. The hatched box is a completely dark factory.*

There are two departures from that pattern. Bug fixes and security updates can go through a completely dark factory, *depending on the blast radius of the change*. When I sanity-check the generated tickets, I also pick one a day to write by hand. That choice comes from experience, not nostalgia.

Rather than justify the entire process, the rest of this post addresses why I hand-code a single ticket.

## Horse 'n Buggy It

Why hand-code anything? I'm glad you asked. Each day, I choose a single ticket to implement by hand. My reasons have nothing to do with getting my flow state on.
The AI-pilled among you may scoff: what about the 10x efficiency boost from agentic coding that you're forgoing? For the sake of argument, let's say that on a ten-ticket spec, my process gets a 3x boost over coding everything by hand. It could be argued that engineers need only review code and specs, but practice makes perfect.

## The Lights Aren't Always Off

Early in its lifecycle, a software factory is dim, not dark.

OpenAI's team describes this early stage in its [post on harness engineering](https://openai.com/index/harness-engineering/). Over five months, three to seven engineers used Codex to build roughly a million lines of code without writing any of it by hand. "Early progress was slower than we expected," they write, not because Codex was incapable, "but because the environment was underspecified." The engineers spent *"every Friday (20% of the week) cleaning up 'AI slop,'" until they encoded what they kept correcting* into custom linters, structural tests, and "golden principles" the agents had to follow. In their words, "Human taste is captured once, then enforced continuously on every line of code."

Adam Jacob, CEO of Swamp Club, opens his [talk on building a software factory](https://youtu.be/BL561UDdeoA) by warning that "at first, you won't trust it and it won't do what you want it to do." His factory is a pipeline of agent skills: an architecture skill that sets out the patterns the code must follow, and "adversarial" skills for testing, security, accessibility, and observability that review each plan and each change. On the first runs, Jacob *checks the outcome and then spot-checks the code*: "Do I recognize the architecture, right? Did it follow the examples I gave it?" He adjusts the skills and the shape of the factory and runs it again "until you trust it."

These two cherry-picked examples point to a critically important and oft-disregarded implication: software factories require human craft in software design. I've yet to see a talk or tutorial where engineers don't apply their taste or principles to guide(rail) the early factory outputs. But early studies, reported in [Scientific American](https://www.scientificamerican.com/article/is-ai-ruining-our-skills-early-results-are-in-and-theyre-not-good/), suggest that AI assistance reduces how much engineers learn, and those skills are the ones at risk.

## Long Live Agentic Coding?

There's another reason agentic coding needs human oversight: the quality of its output.

Mitchell Hashimoto, the co-founder of HashiCorp and creator of the Ghostty terminal, describes the problem in a [recent interview](https://www.developing.dev/p/e079-mitchell-hashimoto). He runs agents heavily, but when he reviews their output on Ghostty's low-level code, "it's almost 100% hit rate that I find a problem," and the problem is "not even stylistic. It will actually be a logical problem." The mistakes he lists are structural ones: duplicated work, or a bug fixed "by special casing this versus solving the general problem." He grants that an agent left in a loop might eventually fix them, "but that's expensive, and I think for certain classes of software, prevention is better than recovery." His explanation is that the models are "highly, highly senior technical people" who lack good judgment, and his warning is that it's "so easy to get things working that you could get drunk on shipping stuff." Each of those mistakes is easy to miss on its own. Repeated across thousands of unreviewed changes, they add up to systemic problems, and a recent case study measures some of them.

In October 2026, Brandon Thomas released ArtCraft, a suite of seven free clones of Adobe applications, including Photoshop, Premiere, and Illustrator. The suite was built in Rust with Claude Opus 5.5 in about ten days, and it totals more than 1.2 million lines of code. The Software Improvement Group (SIG) estimates that the same code would have taken roughly 154 person-years to write before AI. SIG [analyzed the suite's code quality](https://www.softwareimprovementgroup.com/blog/artcraft-adobe-clone-ai-code-quality/) against its benchmark of more than 40,000 real-world systems. Its scale runs from 0.5 to 5.5 stars, where 3 stars is the market average and 4 stars is SIG's recommended target for new systems. In the interest of transparency, SIG sells the platform that produced these scores.

| Quality characteristic | ArtCraft scores (7 apps) | Market average | Target for new systems |
|---|---|---|---|
| Maintainability | 1.6–1.9 | 3.0 | 4.0 |
| Architecture | 1.9–2.5 | 3.0 | 4.0 |
| Security | 3.2–5.0 | 3.0 | 4.0 |

*Table: SIG's star ratings for the seven ArtCraft applications*

None of the seven applications reaches 2 stars for maintainability, and SIG places the Photoshop clone, PhotoCraft, in the worst 30% of its entire benchmark for both maintainability and architecture. The weakness isn't in individual functions, which SIG describes as reasonable-looking to a reviewer skimming the code. It's a systemic effect, in how the components connect: PhotoCraft scores 0.7 for modularity, "the lowest of anything we measured." SIG argues that PhotoCraft "was born as legacy, riddled with technical debt." Security is the exception, with every application at or above the market average. That result may owe more to the language than to the agent: Rust's memory safety rules out a whole class of vulnerabilities by design, and SIG gives it some of the credit.

SIG's conclusion is that the low maintainability and architecture scores "make fixes and updates slower and riskier," and that PhotoCraft's tangled structure "makes every future change harder for humans and AI agents alike." ArtCraft was only two weeks old when SIG measured it, though, so the scores describe a starting point, not where the codebase ends up. Between this and Hashimoto's qualitative criticism, it seems clear to me that human coding skills need to be maintained for the sake of review, because agentic coding simply can't *yet* be trusted.

To stay sharp enough to both shape software factories and review their outputs, my goal is to hand-code one ticket a day.

## Build Mech Suits

I'm still making heavy use of AI tooling to help with this manual effort. My mech suit (ahem, tooling) helps to both learn and compose Effect, clunky as it is. But that's a topic for the next article in this two-part series ;)


