# Alder Family Archive

Explore 386 fictional people across 20 generations and four branches, with recorded births from 1429 to 2007. All people, relationships, events, stories and documents are invented. Map pins use approximate centres of real towns and cities.

## Open the archive

From the repository root, run the following command with Python 3.

```sh
python3 serve.py
```

Visit [the local archive](http://127.0.0.1:8791/). Press Ctrl+C to stop the server, or choose another port with `python3 serve.py --port 8793`. The server listens on the loopback address, serves only [app/](app/) and disables directory listings. All fonts, maps, scripts, images and data are local. No build step or package installation is needed.

For a preview without a server, open [prototype/index.html](prototype/index.html) directly from the complete checkout. It reads the [original fictional data](prototype/family-data.js) and shares the app’s charts, controls and validation. The local server reads the four JSON files described below. Neither view saves changes in the browser.

## Explore the tree

- **Semicircle** opens with all 20 generations. Zoom to reveal names and dates, or hover, focus or tap a segment. **Tree view** uses the same branch colours and positions partners together. Crowded cards become initials or markers. Use **Fit** to bring the whole selection back into view.
- The **All 20 generations** menu offers four five-generation ranges, a **Family overview** of the youngest four generations and 32 household views. Choose a couple to see their family and the line connecting them to Mira Alder. Selecting a branch dims the others while keeping the layout in place. Select it again to clear the highlight.
- Drag to pan. Pinch, use the zoom controls or hold Ctrl while scrolling to zoom. A mouse wheel zooms the fan and pans the tree and map. Each chart remembers its own position while you switch layouts and open profiles.
- Open **Search** or press ⌘K or Ctrl+K. Try `Gen 20`, `Roland Mercer`, `Shipwright`, `Bath`, `Montreal` or `1429`. Search covers every generation, accepts accents or plain letters and ranks exact names first. Use the arrow keys and Enter to open a match. Selecting someone outside a household or range restores the full chart.
- **Overview** links a person’s life events and workplaces to **Places**. **Family** shows the relationship to Mira and links to relatives. **Sources** distinguishes people named in a document from people mentioned in its story. Try Patrick Keane, Alice Byrne and Mary Keane. Press Escape to close the current overlay.
- **Artefacts** includes four illustrations and three detail crops. Open a detail crop and choose **Full page** to see the original image. Choose **Magnify** and adjust the image size. The linked people and transcripts expand separately.
- **Places** groups 22 locations into six regions. Each marker counts distinct people. Choose Toronto to follow the Linden household’s arrival in 1927 and Ruth’s birth in 1928.
- **Timeline** retains four illustrated stories. **All events** also shows 386 births, 64 moves and 378 deaths. **Summary** keeps the four original chapters, with an expandable set of linked biographies and a map in each chapter.

## Research your own family

The [family history research prompt](RESEARCH_PROMPT.md) covers verifying relationships, citing records and linking documents to profiles. Use it in a separate private copy with your own starting records. Keep personal details, source documents and research notes out of this public repository. Every file under `app/` can be read by a visitor to the local site.

## Edit a standalone copy

The [archive loader](app/archive.mjs) and [shared data model](app/model.js) load and validate these UTF-8 files. Use stable lowercase IDs with digits and hyphens. Reload the page after editing.

| File | Contents |
| --- | --- |
| [people.json](app/data/people.json) | Branches, profiles, parent IDs, partner pairs, locations, biographies and sources. |
| [places.json](app/data/places.json) | Regions, towns, longitude and latitude, optional marker offsets and approximate locations. |
| [artefacts.json](app/data/artefacts.json) | Document images, subjects, transcripts, source details and optional full register pages. |
| [layout.json](app/data/layout.json) | Reference person, chart positions, household paths, overview depth, chapters and map locations. |

- **People.** Give each person an `id`, `name`, `branchId`, `biography` and one position in `fanRings`. Use `parents` for known IDs and `unnamedParents` for entries with a unique ID and a label. Add each pair to `partnerLinks` once. Multiple partners are supported. Optional `chartName`, `birthName` and `aliases` are searchable.
- **Dates and places.** Set numeric years in `born` and `died`. Use `birthday` and `deathDay` for a month or a day and month. Omit unknown fields. Locations use `type` and a `place` ID. Birth and Death read years from the profile. Residence and Work accept their own years. Add a `label` or `note` to preserve more detail, and set `approximate` on a place when needed.
- **Research.** Profiles support `employer`, `causeOfDeath`, `awards`, `confirmation`, `researchNote`, `question` and `citations`. Each citation has a title, detail and optional URL. Findings sharing a URL appear together. Dated awards appear in Timeline. A profile’s optional `story` can attach a title and document ID to a Birth, Death or Award event. Specify a year to choose between multiple awards. The document must name the person.
- **Images.** Put a confirmed portrait in `app/assets/portraits/` and use a relative path such as `assets/portraits/edith-snow.jpg` in `portrait`. Missing images fall back to initials. The sample group photo identifies nobody and remains an artefact. Keep each document’s subjects in `personIds`. Optional fields include `repository`, `reference`, `page`, `sourceUrl`, `accessed` and `attribution`. For a separate full scan, pair `registerImage` under `assets/artefacts/` with a `registerPosition` note.
- **Layout.** Each ring lists positions as `[id, wideColumn, narrowColumn]`, with columns from 0 to 1000. The narrow column defaults to the wide one. Give each ring one more boundary than people, increasing from −104° to 104°. Keep partners adjacent. A household view follows a path of parent–child links, including partners and the final person’s children.

## Verify the template

Run the following checks with Node.js 22 or newer.

```sh
node --test
node checks/verify-transfer.mjs
node checks/sync-archive.mjs
```

The template tests expect the fictional archive. The transfer check compares profiles, relationships, stories, events, artefacts and assets against the preview. The sync command previews changes. When deliberately rebuilding the public example from the preview, use `node checks/sync-archive.mjs --write` and rerun the tests. This regenerates all four JSON files and referenced assets. Keep independent edits to a standalone copy separate from that regeneration.

For the optional desktop, mobile and direct-file walkthrough, install Playwright Core outside the repository. The check launches Chrome and starts its own temporary local server.

```sh
tools_dir="$(mktemp -d)"
npm install --prefix "$tools_dir" --no-audit --no-fund playwright-core
NODE_PATH="$tools_dir/node_modules" node checks/browser.cjs
```

## Illustration and map credits

The group photograph and three document images are AI-generated illustrations. Their captions and transcribed entries are fictional.

Map boundaries come from [Natural Earth](https://www.naturalearthdata.com/) via [world-atlas](https://github.com/topojson/world-atlas). DM Sans and Instrument Serif are bundled with their [font licences](app/assets/fonts/).
