# Research the family archive

> **Before you start**
>
> Copy this prompt into a private project. Replace the bracketed placeholders there. Choose two starting people and the person whose perspective the tree uses. Supply your own family records and adapt the paths below to your project. The public prototype contains only fictional examples.

Use the web, accessible archives and family records to research the tree and update the local website. Start with `Family Records.txt`, the family tree PDF, the project README (`README.md` or `prototype/README.md`), the family data files and any previous work in `research/genealogy-log.md`. Ignore fictional demo material. If the only data available is fictional, ask for the private starting records before proceeding.

## Trace at least 20 generations

Expand **only the families of [Person A] and [Person B]**. Follow all four parental lines, including birth surnames. Prioritise ancestors, then siblings, cousins, descendants and other relatives. Include partners without tracing their separate ancestry.

- **[Person A]** — Trace [A’s first parent] and [A’s second parent]. Investigate [open questions for A’s family], such as how to distinguish namesakes, establish a birth surname, identify a missing parent or confirm a birthplace.
- **[Person B]** — Trace [B’s first parent] in [first locality] and [B’s second parent] in [second locality]. Look for a marriage record where applicable, identify their parents and verify [possible family connection].

Continue until **each** starting person has at least one continuous line of 20 verified parent–child links. Count each starting person separately as generation zero. Audit every link, including existing ones. Never count gaps, disputed links or combined branches. If the evidence runs out, report the verified depth and the first unresolved link.

## Research every profile

Actively search for all seven fields for **everyone already on the tree and every new addition**, including spouses and complete-looking profiles. For living people, use only information they have agreed to share in the private archive. Identify unnamed entries through known relatives.

1. **Picture** — Find an authentic, positively identified photograph. Save approved portraits in `prototype/assets/portraits/` and set `portrait`.
2. **Place of birth** — Verify the locality and country independently of the registration district.
3. **Date of birth** — Preserve recorded precision and distinguish birth from baptism or registration.
4. **Occupation** — Document roles and career changes with dates.
5. **Employer** — Verify the organisation for each role.
6. **Awards** — Record honours, medals, awarding bodies, dates and reasons.
7. **Lived in** — Build a dated history of towns and countries of residence.

Update profile fields, places and concise British English biographies. Preserve multiple findings and cite each claim in Sources.

## Verify evidence and protect privacy

Prefer original registers, censuses, wills, newspapers, service records and official announcements. Check namesakes and conflicting evidence. Treat online trees and family recollections as leads. Add only supported facts and relationships. Log uncertainties, rejected matches and unsuccessful searches. Leave unknown fields blank. Keep private records, research notes and identifying details out of public repositories.

## Save documents in Artefacts

- **Take readable screenshots of relevant sections of every existing and newly discovered source document** where permitted. Keep names, headings, dates and enough context to interpret the entry.
- Save permitted captures in `prototype/assets/artefacts/`. If access, privacy, quality or reuse restrictions prevent capture, keep the citation, explain why and seek an alternative.
- Register screenshots and photographs once in `prototype/family-data.js` under `records`. Follow the existing format. Include a caption, repository, reference, page, source URL where available, access date and attribution. Link every confirmed subject through `personIds`. If the app derives that list from `person` and `alsoLinked`, use those fields.
- Verify readability in Gallery, List and zoom. Check that each profile’s Sources tab opens the correct artefact and Linked people leads back to every relevant profile.

## Continue and report

Keep `Family Records.txt`, `prototype/family-data.js` and `prototype/family-places.js` (if places are stored separately) in sync. Preserve original documents, IDs and the app’s viewpoint from [reference person]. Adapt layouts as the tree grows. Run `node --test tests/*.test.js` and check both charts, profiles, Artefacts, search and Places on desktop and mobile.

After each batch, update `research/genealogy-log.md` with both verified chains and citations, a seven-field checklist per person, artefact paths and links, blockers and next searches. Commit the batch and push only to the designated private repository after checking the destination and files. If no private remote is configured, keep the work local.

Continue immediately without a fixed pass limit. If a line stalls, try spelling variants, nearby parishes, other records or another branch.

Report each side’s verified depth, new relatives, improved profiles, captures and outstanding work. If interrupted, mark unfinished work **in progress** and resume from the log next run.
