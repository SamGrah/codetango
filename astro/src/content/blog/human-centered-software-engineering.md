---
title: "Human-Centered Software Engineering"
synopsis: "The pitch for the dark software factory is that the humans can go home. I build software factories too, but I still hand-code one ticket a day, because the factories depend on the human design skills they stop training. This first part of a two-part series covers the why; the second covers the how, with my tooling and process."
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

Why hand-code anything? I'm glad you asked. Each day, I try to choose a single ticket to implement by hand. The AI-pilled among you may scoff: what about the 10x efficiency boost from agentic coding that you're forgoing? For the sake of argument, let's say that on a ten-ticket spec, my process might see [a 3x boost over coding everything by hand](https://youtu.be/5FcHP22u0zs). My reasons have nothing to do with getting my flow state on. I don't count the lost speed as a loss. It's a cost of doing business with software factories, because I believe that continuous factory design requires human involvement.

## The Lights Aren't Always Off

Early in its lifecycle, a software factory is dim, not dark.

OpenAI's team describes this early stage in its [post on harness engineering](https://openai.com/index/harness-engineering/). Over five months, three to seven engineers used Codex to build roughly a million lines of code without writing any of it by hand. "Early progress was slower than we expected," they write, not because Codex was incapable, "but because the environment was underspecified." The engineers spent *"every Friday (20% of the week) cleaning up 'AI slop,'" until they encoded what they kept correcting* into custom linters, structural tests, and "golden principles" the agents had to follow. In their words, "Human taste is captured once, then enforced continuously on every line of code."

<img class="illustration theme-light" src="/images/human-centered-factory-night-light.svg" alt="An isometric view of a dark factory complex at dusk on a small tile of ground, in the style of a vintage print. Only a few of its windows are lit, in scattered clusters, and a single lamp glows outside the front door, lighting the path." width="1080" height="562" loading="lazy"> <img class="illustration theme-dark" src="/images/human-centered-factory-night-dark.svg" alt="" width="1080" height="562" loading="lazy">

Adam Jacob, CEO of Swamp Club, opens his [talk on building a software factory](https://youtu.be/BL561UDdeoA) by warning that "at first, you won't trust it and it won't do what you want it to do." His factory is a pipeline of agent skills: an architecture skill that sets out the patterns the code must follow, and "adversarial" skills for testing, security, accessibility, and observability that review each plan and each change. On the first runs, Jacob *checks the outcome and then spot-checks the code*: "Do I recognize the architecture, right? Did it follow the examples I gave it?" He adjusts the skills and the shape of the factory and runs it again "until you trust it."

These two cherry-picked examples point to a critically important and oft-disregarded implication: software factories require human craft in software design. I've yet to see a talk or tutorial where engineers don't apply their taste or principles to guide(rail) the early factory outputs. But early studies, reported in [Scientific American](https://www.scientificamerican.com/article/is-ai-ruining-our-skills-early-results-are-in-and-theyre-not-good/), suggest that AI assistance reduces how much engineers learn, and those skills are the ones at risk.

<aside class="callout" aria-hidden="true"><p>“Human taste is captured once, then enforced continuously on every line of code.”</p><cite>OpenAI, on harness engineering</cite></aside>

## Long Live Agentic Coding?

Factories also need human design judgment for another reason: the quality of their output.

Mitchell Hashimoto, the co-founder of HashiCorp and creator of the Ghostty terminal, describes the problem in a [recent interview](https://www.developing.dev/p/e079-mitchell-hashimoto). He runs agents heavily, but when he reviews their output on Ghostty's low-level code, "it's almost 100% hit rate that I find a problem," and the problem is "not even stylistic. It will actually be a logical problem." The mistakes he lists are structural ones: duplicated work, or a bug fixed "by special casing this versus solving the general problem." He grants that an agent left in a loop might eventually fix them, "but that's expensive, and I think for certain classes of software, prevention is better than recovery." His explanation is that the models are "highly, highly senior technical people" who lack good judgment, and his warning is that it's "so easy to get things working that you could get drunk on shipping stuff." Each of those mistakes is easy to miss on its own. Repeated across thousands of unreviewed changes, they add up to systemic problems, and a recent case study measures some of them.

In October 2026, Brandon Thomas released ArtCraft, a suite of seven free clones of Adobe applications, including Photoshop, Premiere, and Illustrator. The suite was built in Rust with Claude Opus 5.5 in about ten days, and it totals more than 1.2 million lines of code. The Software Improvement Group (SIG) estimates that the same code would have taken roughly 154 person-years to write before AI. SIG [analyzed the suite's code quality](https://www.softwareimprovementgroup.com/blog/artcraft-adobe-clone-ai-code-quality/) against its benchmark of more than 40,000 real-world systems. Its scale runs from 0.5 to 5.5 stars, where 3 stars is the market average and 4 stars is SIG's recommended target for new systems. In the interest of transparency, SIG sells the platform that produced these scores.

| Quality characteristic | ArtCraft scores (7 apps) | Market average | Target for new systems |
|---|---|---|---|
| Maintainability | 1.6–1.9 | 3.0 | 4.0 |
| Architecture | 1.9–2.5 | 3.0 | 4.0 |
| Security | 3.2–5.0 | 3.0 | 4.0 |

*Table: SIG's star ratings for the seven ArtCraft applications*

None of the seven applications reaches 2 stars for maintainability, and SIG places the Photoshop clone, PhotoCraft, in the worst 30% of its entire benchmark for both maintainability and architecture. The weakness isn't in individual functions, which SIG describes as reasonable-looking to a reviewer skimming the code. It's a systemic effect, in how the components connect: PhotoCraft scores 0.7 for modularity, "the lowest of anything we measured." SIG argues that PhotoCraft "was born as legacy, riddled with technical debt." Security is the exception, with every application at or above the market average. That result may owe more to the language than to the agent: Rust's memory safety rules out a whole class of vulnerabilities by design, and SIG gives it some of the credit.

<aside class="callout" aria-hidden="true"><p>PhotoCraft’s tangled structure “makes every future change harder for humans and AI agents alike.”</p><cite>Software Improvement Group, on ArtCraft</cite></aside>

SIG's conclusion is that the low maintainability and architecture scores "make fixes and updates slower and riskier," and that PhotoCraft's tangled structure "makes every future change harder for humans and AI agents alike." ArtCraft was only two weeks old when SIG measured it, though, so the scores describe a starting point, not where the codebase ends up. Between this and Hashimoto's qualitative criticism, it seems clear to me that human coding skills need to be maintained for the sake of review, because agentic coding simply can't *yet* be trusted.

To stay sharp enough to both shape software factories and review their outputs, my goal is to hand-code one ticket a day.

## Think Slow and Steady

My takeaway, based more on my own experience than on these sources, is that agentically coded software isn't yet on par with software designed by expert engineers. In what I've seen, dark-factory code falls short on correctness, architecture, and maintainability. The seasoned reader could counter that much of the code in the wild today is garbage too. Humans have been writing bad code since punch cards were a thing. I hear ya, but my hunch is that bad coding practices like those detailed above, compounded over time, lead to unbounded instability. It shows up as higher token costs, longer execution times, more bugs, and so on.

![Hand-drawn graph on an index card, illustrative rather than measured, of maintainability over time. The dark factory (10x) holds up at first, then decays non-linearly in a hockey-stick curve down to zero: unbounded instability. The human-centric factory (3x) decays linearly, with a slight downward slope.](/images/human-centered-maintainability.svg)
*The tortoise and the hare, as I picture it. Illustrative, not measured.*

Coding a ticket a day keeps my skills sharp. It keeps me engaged with the codebase's architecture and familiar with the language's patterns and syntax, so I can give the software factory effective input and oversight. *Hopefully*, over time, this level of involvement will counter the poor design choices agents try to introduce while still delivering a 3x velocity gain.

Let's be clear, though: I'm heavily reliant on AI tooling while coding manually. My mech suit (ahem, tooling) helps me both learn and simultaneously compose idiomatic Effect in all its clunky glory. Other home-cooked tooling helps with efficient PR review. But these are topics for the next article in this two-part series ;)


