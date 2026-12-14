# Forma Research

A static research site with a searchable publication archive, conference index, individual paper pages and BibTeX export. It runs on GitHub Pages without a framework or third-party runtime.

## Update the site

1. Edit [publications.json](publications.json). Keep each existing slug stable so citations and bookmarks work. For a new entry, give it a unique lowercase slug, title, authors, year, venue, URL, DOI when available, area and short summary.
2. If the venue or research area is new, update the conference list or research themes in [build.mjs](build.mjs). Three illustrated entries appear on the home page in catalogue order.
3. Run `node build.mjs` with Node 20 or newer. If you remove a paper, remove its previously generated folder manually or redirect the old path.
4. Run `python3 check_site.py`, then serve the folder with `python3 -m http.server 4173` and open [the local site](http://localhost:4173/).
5. Commit the source and generated HTML together. GitHub Pages publishes the root of `main`.

The bibliography is a curated snapshot of [Google Scholar](https://scholar.google.com/citations?user=_0sNZaMAAAAJ&hl=en). See [source notes](sources.md) for the programme and publisher checks. Area assignments and summaries are editorial. No automatic profile sync runs.

## Design

The typography and navigation draw on [Google Research](https://research.google/). The wordmark, paper hummingbird, pencil and editorial illustrations are original site elements. Artwork was created with OpenAI image generation. The images illustrate research themes and are not research results.

Google Sans Flex is hosted locally under the [SIL Open Font License](assets/OFL.txt). Motion adapts to the visitor's reduced-motion setting.
