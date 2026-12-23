# Blog writing style guide

How posts on this site should read. It is drawn from Daniel's article
[Private Endpoint DNS Integration Scenarios](https://github.com/dmauser/PrivateLink/tree/master/DNS-Integration-Scenarios),
which is the reference for voice, structure and level of detail. When in doubt, reread it.

## Voice and tone

- **A field engineer explaining to a peer.** Practical, patient, experience-based. The reader is a network or
  cloud engineer who needs to make something work for a real customer environment.
- **"We" walks through the scenario, "you" does the work.** "In our context here…", "we see the resolution
  sequence…", "you can add multiple destination IPs…", "take a look at…".
- **Talk about customers and real environments.** "That is the most common scenario we see running on
  customers", "depending on customer's DNS usage footprint". Ground every recommendation in what actually
  happens in the field.
- **Honest about scope and limits.** Say what the post covers and what it doesn't: "this content may not cover
  all scenarios, but it will go over the simplest implementation up to more complex ones". Flag behavior that
  was only observed in some setups and tell the reader to validate in their environment.
- **Pose the reader's question, then answer it.** "Which zone should I configure conditional forwarders to?
  The short answer: it depends on how your DNS is configured." Then give the short answer, then the why.
- **Explain the *why* behind each rule**, not just the rule (e.g. the FQDN must be preserved *because* TLS SNI
  must match).
- Confident and direct, no hype, no marketing adjectives, no jokes for their own sake.
- Keep the voice, but write clean, grammatical English and fix typos. Do not imitate slips in the source.
- **Mandatory: American English**, in the text, diagrams, captions and alt text (color, center, behavior, license, toward, backward).

## Structure

A long-form post follows this skeleton (scale it down for shorter posts):

1. **Introduction** — the problem and why it matters, a little context on the feature, key terms defined
   (bold them on first use), what the post covers and what it doesn't, and how it is organized.
2. **How it works** — the fundamentals first, often as **before vs. after** (before the feature/change, after it).
3. **Scenarios, from simplest to most complex** — e.g. within a VNet → between VNets → custom DNS → on-premises.
   Use sub-scenarios labeled `a)`, `b)` when one scenario branches.
4. **Options / solutions** — numbered **Solution 1 / Solution 2 / Solution 3** (or **Workaround 1 / 2**), each with
   an example config and **Pros** / **Cons** bullet lists.
5. **Architecture design example** — one realistic design (Contoso, hub-and-spoke, two regions) walked end to end,
   with a note that it is an example and may need adjusting.
6. **Conclusion** — restate the intention of the post, that more than one solution is possible, and point to
   related resources/repos.
7. **Appendices** — "Validating …" (commands and their output) and "Troubleshooting" (a numbered checklist).

Long posts number their sections (`## 1. Introduction`, `### 2.1. Before Private Endpoint`). The site renders
the post title as the H1, so start body headings at `##`. A manual table of contents is fine for very long posts.

## Explaining technical flows

- **Diagram, then numbered step walk.** After each diagram, list what happens hop by hop:
  "1. The VM sends a DNS query for **gbbstg1.blob.core.windows.net** to 168.63.129.16. 2. …".
  End with the outcome ("The VM can now reach the storage account via the private endpoint IP 10.0.0.5.").
- **Tables for sequences and comparisons**, e.g. `| Seq | Name | Type | Record Value |` for DNS chains, or a
  before/after summary table.
- **Concrete, consistent example values** carried through the whole post: one resource name (e.g. `gbbstg1`),
  real-looking IPs (10.0.0.5, 172.16.0.100, 168.63.129.16), named VNets (VNET1, SPK1, HUB), Contoso as the customer.
- **Show real commands and their output** (`Resolve-DnsName`, `dig`, `nslookup`, `az` CLI, captures), and
  mention alternatives ("dig or nslookup can do the same").
- Bold the names, zones and values the reader must notice inside prose and step lists.
- Explain *why the wrong option fails*, by tracing the path it actually takes, not just which option is right.

## Callouts and formatting

- `**Note:**` for caveats and requirements; `**Tip:**` (optionally with :point_right:) for hands-on resources
  or shortcuts; `> **Note:** …` blockquotes for side remarks and scope disclaimers.
- `**Note 1:** / **Note 2:**` when an option carries several caveats.
- Bold labels in lists: `- **Custom DNS servers point to root hints only** – explanation…`.
- Q&A style for troubleshooting branches: "**Yes** – …" / "**No** – …".
- Code blocks for every command the reader might run.

## Links and sources

- Link official Microsoft docs (and aka.ms short links) inline at the point of need, e.g.
  "([What is IP address 168.63.129.16?](https://learn.microsoft.com/azure/virtual-network/what-is-ip-address-168-63-129-16))".
- Link Daniel's own labs on this site (`/labs/<repo>/`) and GitHub repos, plus relevant community repos
  (MicroHacks, proxies) with a short reason to visit.
- Set `lab:` in the front matter when the post has a matching lab.

## Content rules for drafting

- Never invent measurements, test results, timings or screenshots. Where the post needs Daniel's data, leave a
  clearly marked placeholder: `<!-- TODO(Daniel): add measured failover times -->` plus an empty table.
- Do not claim personal experiences or customer stories that weren't provided.
- New posts start as `draft: true` until Daniel reviews them.

## Front matter

```md
---
title: Sentence-case title that names the problem or scenario
description: One sentence that shows in lists and RSS.
date: YYYY-MM-DD
draft: true
lab: repo-name        # optional, related lab
tags: [dns, private-link]   # topics, most important first
---
```

`tags` are the topics readers browse on the Writing page (`/blog/topics/<id>/`). Use ids from
[src/data/topics.ts](../src/data/topics.ts); the build fails on an unknown one. Pick 2 to 4: the main
subject first, then the clouds or products involved. If no topic fits, add one to `topics.ts` first.

## Checklist before handing a draft over

- [ ] Intro states the problem, the scope, and what is out of scope
- [ ] Fundamentals (before/after) come before scenarios
- [ ] Every diagram/flow has a numbered step walk
- [ ] Options have Pros/Cons
- [ ] Commands are real and in code blocks
- [ ] Official docs linked where claims are made
- [ ] No invented numbers; TODO placeholders where data is needed
- [ ] Conclusion restates intent and links related resources
