# CLAUDE.md

## Blog posts

When writing or editing anything in `src/content/blog/`, follow [docs/blog-style-guide.md](docs/blog-style-guide.md).
It captures Daniel's voice and structure, based on his
[Private Endpoint DNS Integration Scenarios](https://github.com/dmauser/PrivateLink/tree/master/DNS-Integration-Scenarios) article.
Never invent measurements or results; leave `TODO(Daniel)` placeholders. New posts stay `draft: true` until reviewed.

## American English (mandatory)

Everything written for this site must be in American English: posts, page text, diagrams, image alt text,
captions, code comments and docs. For example: color, center, behavior, optimize, license, canceled, toward,
backward, and dates as "December 22, 2026". Before committing, check the changed text, including the text inside
SVG files, and fix any British form. Keep official product names, code and direct quotes as they are.

## Fact-checking posts

Every time a post in `src/content/blog/` is created or updated, run the `blog-fact-checker` subagent
([.claude/agents/blog-fact-checker.md](.claude/agents/blog-fact-checker.md)) on it after the last edit
and before committing or publishing. It checks each claim against the provider documentation (Microsoft
Learn, Azure pricing, AWS, Google Cloud) and the linked lab repos, and reports what is contradicted,
outdated, incomplete or unverified. Show Daniel its findings; fix only what he agrees to. A project hook
(`.claude/settings.json`) adds this reminder automatically whenever a post is edited.
