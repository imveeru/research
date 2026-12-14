# Veera's Research

[Veera's Research](https://veeramanohar.in/research/) explores how AI can help people bring ideas to life, direct the details and own what they create.

Browse 17 publications by area, venue or year, copy BibTeX citations, or explore the conference index. Four short blog editions connect questions about creative work to related papers and the original articles on X.

Open a publication filter to see how many papers match each option. Use the arrow keys or type to move through the list. Press Enter to select or Escape to close. Standard select menus remain available if JavaScript is disabled.

## Design

The navigation fades from steel blue to transparent. The Research areas panel, Search and the mobile menu use translucent glass. On the home page, the Yaazhi plays with clouds as a pencil draws a continuous line from the left edge. The introduction runs automatically. Scrolling reveals sections and moves illustrations within their frames.

The home page and transitions into major sections use [Glimm](https://glimm.dev/) 0.5.0. The site loads the JavaScript module from jsDelivr and uses a CSS sweep if the module or WebGL is unavailable. The rest of the site works independently of that module. Full motion plays by default, even when the browser requests reduced motion. Add [`?motion=reduced`](https://veeramanohar.in/research/?motion=reduced) to a page URL to limit movement on that page. The heading then changes colour once and content fades in without moving.

[Google Research](https://research.google/) informed the typography and navigation. The site serves Google Sans Flex locally under the [SIL Open Font License](assets/OFL.txt). See the [source notes](sources.md) for publications, articles, illustrations and venue marks.

## Update the site

1. Edit [publications.json](publications.json) or [blog.json](blog.json). Keep existing slugs stable. Each blog entry links to a paper by its slug. The home page shows the first three illustrated papers and the first two blog entries in file order.
2. Add images to [assets](assets/). Update the themes, conference names and mark mappings in [build.mjs](build.mjs) when you add an area or venue.
3. From the repository root, build and check the static pages with Node.js 20 or later and Python 3.

   ```sh
   node build.mjs
   python3 check_site.py
   python3 -m http.server 4173
   ```

4. Check the [local preview](http://localhost:4173/). If you removed a record, remove or redirect its old page.
5. Commit the source files and generated HTML together. GitHub Pages serves the root of `main`. The site needs no package installation or backend.
