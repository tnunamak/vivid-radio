# Jellyfish Jam wiki

What stays true about Jellyfish Jam. Read it before you change the product. When a change makes a page wrong, fix the page in the same commit.

| Page | Holds |
| --- | --- |
| [Product](product.md) | What the station is for, who it serves and [how to play](product.md#last-light) |
| [Principles](principles.md) | The owner's standards, including [how to build from rules](principles.md#build-the-rule-first) and [how to test for skill](principles.md#watch-for-skill) |
| [Sight and sound](perception.md) | The rules that make a person feel the music through the picture, with the evidence for each |
| [Hand and answer](feel.md) | The rules for how the world answers a person who acts on it, with the evidence for each |
| [Glossary](glossary.md) | Each word we use, tied to the code that defines it |
| [System](system.md) | Who owns what, what listeners share, and what must hold |
| [Decisions](decisions.md) | Each choice we made, numbered, with its reason |

## What belongs here

A statement belongs when it would survive a rewrite of the code beneath it. The purpose of the station belongs. A word and its meaning belong. A boundary between two owners belongs. A choice and its reason belong.

These do not belong, and each has a better home:

| Not here | Its home |
| --- | --- |
| Progress, status and what happens next | The commit message and the working thread |
| A number the code can change | The code. Link to it from a page |
| The result of one trial | A test that keeps the lesson, or a decision that records the choice |
| Steps for one task | The script, or a skill in `.agents/skills` |
| An idea nobody chose | Nowhere, until someone chooses it. Then it is a decision |

## How a page changes

Product, principles, glossary and system say what is true. Edit them in place. Do not add a note that something changed. Git has the history.

Decisions are different. A decision is never edited, removed or renumbered. To reverse one, add a decision at the end and mark the earlier one as superseded by it. The earlier text stays, so a reader can see what we believed and when.

Quote the owner inside a quotation block, with the date. A quotation is a record of what was said, so the rules about dates and passing words do not apply inside it.

Put a research finding in a quotation block too, with its source and its strength. A finding is a record of what was measured on people, so it may carry numbers.

## The rules are tests

[The checker](check.mjs) holds the rules and [the test](../wiki.test.mjs) runs them with `npm test`. Run `node --test wiki.test.mjs` for the wiki alone.

- The home page links every page. Every link resolves.
- A link whose text is code, such as `createRoom`, must point at a file that contains that text. Rename the symbol and the test names the page to fix.
- A page has no dates, no measurements and no words that are true for one day. Decisions carry dates. Outside a quotation block, nothing carries a measurement.
- The page count and the length of a page have limits. Merge or cut before you add.
- Decisions count up from one with no gaps.
- Markdown outside this folder must be on [the legacy list](legacy.mjs). The list only shrinks.

## Where to trace an idea

For the reasons behind a choice, start with [Decisions](decisions.md). To trace a suggestion, use the [idea catalog](../docs/ideas/catalog.md) and [Tim’s words](../docs/ideas/tim-in-his-own-words.md). Their entries describe what people discussed. Check the wiki for what the product promises.

## Markdown outside the wiki

The repository held many documents before the wiki. [The legacy list](legacy.mjs) names each one and says what it is. Where one of them disagrees with the wiki, the wiki is right.

Four of them still hold detail that the wiki does not repeat. Read them for work in their area:

- [The art direction](../docs/world.md) and [the composition study](../docs/composition.md) for the look of the world
- [The world architecture](../docs/world-architecture.md) for flight, schools and the rehearsal lab
- [The studio's priorities](../docs/studio.md) for writing, recording and mastering

To retire a legacy file, move what lasts into a page here, delete the file and delete its line from the list.
