# Alder Family Archive

Explore a fictional family across 20 generations. The tree opens with 386 people in four branches, with recorded births from 1429 to 2007. Some ancestral lines end earlier than others. All people, relationships, events and stories are invented. Map pins use approximate centres of real towns and cities.

## Open the prototype

Open [prototype/index.html](prototype/index.html) in a browser, or run this command from the repository root and visit [the local archive](http://127.0.0.1:8791/).

```sh
python3 -m http.server 8791 --bind 127.0.0.1 --directory prototype
```

The archive runs entirely in the browser. It needs no build step or external services.

## Research your own family

The [family history research prompt](RESEARCH_PROMPT.md) covers how to verify relationships, cite records and link documents to profiles. Use it in a separate private copy with your own starting records. Keep personal details and source documents out of this public repository.

## Explore the tree

- Switch between **Semicircle** and **Tree view**. The youngest generation is at the centre of the fan and the bottom of the tree.
- Choose **All 20 generations** to see the available five-generation ranges. Select a branch to narrow the view. Select the same branch again to clear it.
- Zoom in to reveal names and dates. Use the zoom controls, pinch or hold Ctrl while scrolling. Drag to pan and use **Fit** to frame the current selection.
- Open **Search** or press ⌘K or Ctrl+K. Try `Gen 20`, `Roland Mercer`, `Bath` or `1429`. Select a profile to open the same drawer in either layout.
- **Overview** summarises each life and links births, moves, deaths and documented workplaces to the person’s entries in **Places**. Year-only dates give a range for age at death.
- **Family** shows the relationship to Mira Alder. Select a relative to open their profile or use the branch button to filter the tree.
- **Sources** shows linked artefacts and stories. Selecting an artefact opens it in **Artefacts**. Close the details to continue browsing the gallery or list. Select **Tree** to return to the profile. Try Alfred Mercer for the dockyard roll, or Patrick Keane and Alice Byrne for their shared household return. Choose **View all** to browse the whole gallery.
- In **Places**, use the map or **All 22 places** to explore six regions. A marker counts distinct people, so someone who moved can appear in more than one region. Try Toronto to see the Linden family arrive in 1927 and Ruth’s birth a year later.
- **Artefacts**, **Timeline** and **Summary** use the same profiles. In Timeline, **All events** adds 386 births, 64 moves and 378 deaths to the four illustrated stories.

The [family data](prototype/family-data.js) contains the complete fictional dataset. Every generation after the first lists parent pairs and the children they connect to in the preceding generation.

## Profile portraits

In either tree layout, select the circular portrait above the name to open the full photograph. Press **Escape** to return to the profile. Anyone without a working photo shows first and last initials on a background in their branch colour.

To add a portrait, put the file in `prototype/assets/portraits/` and append its path after the occupation in `prototype/family-data.js`, for example `['alder', 'Edith Snow', 1901, 1983, 'Wells', 'Seamstress', 'assets/portraits/edith-snow.jpg']`. The people in the existing group photograph are unidentified, so it remains an artefact only.

## Tests

Run `node --test` with a recent Node.js installation to check family connections, dates, both layouts, filters, linked records and gestures.

## Illustration and map credits

The portrait and three document images are AI-generated illustrations. Their captions and transcribed entries are fictional.

Map boundaries come from [Natural Earth](https://www.naturalearthdata.com/) via [world-atlas](https://github.com/topojson/world-atlas). DM Sans and Instrument Serif are bundled with their [font licences](prototype/assets/fonts/).
