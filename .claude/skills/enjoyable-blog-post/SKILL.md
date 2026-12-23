---
name: enjoyable-blog-post
description: Make a danmauser.com post enjoyable to read while keeping Daniel's voice and technical accuracy. Use when drafting, rewriting or polishing any post in src/content/blog/, or when asked to make a post more engaging, more human or less AI-looking.
---

# Enjoyable blog posts

Read [docs/blog-style-guide.md](../../../docs/blog-style-guide.md) first. It owns voice, structure and front matter.
This skill adds what makes people read to the end.

## 1. Find the true story first

Before outlining, search the sources for things that really happened: old issues, pull requests, changelogs,
test tables, failures. Look for a promise kept late, a "Succeeded" that wasn't, a number that surprises.
Pick one for the opening and one or two for the middle. Link the source.

- Never invent an anecdote, feeling, customer or motivation. If the post needs one, leave `<!-- TODO(Daniel): ... -->`.
- Get names, dates and quotes from the source, not from memory.

## 2. Build the post around the reader

- Open with a moment, not a definition. Say what the post covers within the first screen.
- Ask the question the reader has at that point, then answer it.
- Warn about the surprise before it hits ("the app goes down, and that is correct"), then show the fix.
- Give something to try early, with commands that work as pasted.
- Put a visual at least every two sections: a diagram that explains one idea, or a real screenshot. Walk through it in numbered steps.
- Close a thread you opened. If the intro has a story, the ending can return to it.

## 3. Sound like Daniel

- Warm, direct, plain English. Short sentences, mixed with a longer one. One light line per section at most.
- Credit people by name and say what they did.
- Say when NOT to use something.
- Avoid: em dashes, "it's not X, it's Y", forced groups of three, "game changer", "seamless", "dive in",
  "furthermore", summary sentences that repeat the paragraph, a colon before every explanation.
- Always American English, also inside diagrams, captions and alt text (color, center, toward, backward).
- Read it aloud. Rewrite anything he wouldn't say to a colleague.

## 4. Before handing it over

1. Every number, name and date has a source.
2. Diagrams have light and dark versions, alt text and a caption. Screenshots show no subscription IDs or private IPs of real users.
3. `SHOW_DRAFTS=true npx astro build`, then look at the page in light and dark, desktop and mobile.
4. Run the `blog-fact-checker` subagent and show Daniel its findings.
5. Keep `draft: true` until Daniel approves, and list the open TODOs for him.
