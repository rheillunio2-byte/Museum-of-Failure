# Museum of Failure

A digital museum for failed experiments, abandoned projects and unexpected outcomes, and the lessons they left behind.

> Failure is not something to hide. It is something worth understanding.

Built with plain HTML, CSS and JavaScript. No build step, no dependencies, no tracking.

## Features

- **Collection:** filter by category (generated from the data), sort by newest, oldest, title or category.
- **Exhibit pages:** background and objective, what happened, why it failed, contributing factors, a timeline of events, lessons, sources and related exhibits.
- **Documented vs story:** every exhibit is labelled. A *documented* exhibit is a sourced historical case. A *story* is a first-person account that has not been independently documented.
- **Curated exhibitions:** themed groups of exhibits, each with an introduction. Object counts are computed.
- **Timeline:** documented cases in year order, filterable by category. Stories are excluded because they have no verifiable date.
- **Lessons Library:** exhibits grouped by contributing factor. The groupings are interpretation, and the interface says so.
- **Statistics:** calculated from the data on page load.
- **Field Notes:** short editorial commentary, labelled as such, linked to the exhibits they discuss.
- **Search:** matches title, category, organisation, year, descriptions, lessons, factors and field notes. Results are ranked, matches are highlighted, and the overlay works with the keyboard.
- **Contribution form:** validation, character limits, a preview, optional sources and attribution, and duplicate protection.
- **Accessibility:** skip link, keyboard-operable dialogs, visible focus, reduced-motion support.

## Run it locally

No installation is needed. Open `MuseumOfFailure/index.html` in a browser, or serve the folder:

```bash
cd MuseumOfFailure
python3 -m http.server 8000
```

Then visit `http://localhost:8000`. It deploys as-is to GitHub Pages or Vercel.

## Project structure

```
MuseumOfFailure/
  index.html   page structure and form
  styles.css   all styling
  data.js      all content: exhibits, exhibitions, field notes, lesson tags
  app.js       rendering, search, filtering, dialogs, form behaviour
images/        screenshots of the earlier prototype
```

## Data architecture

All content is in `data.js`. To add an exhibit, add an object to `exhibits`:

```js
{slug, title, cat, org, year, kind: "documented" | "story", sum,
 attempt, outcome, why, factors: [[tagKey, note]], events: [[year, text]],
 lessons: [], sources: []}
```

Exhibitions list exhibit slugs. Field notes list related slugs. Factor tags are defined in `tags`. Everything on screen, including statistics, timeline and lesson groups, is derived from this file. Records missing required fields are skipped with a console warning. Visitor-submitted text is always escaped before it is rendered.

## Current limitations

- **Submissions are local.** The form saves to this browser's `localStorage` only. Nothing is sent or published, and there is no moderation. A shared archive needs a backend.
- **Few exhibits.** There are five documented cases and five stories. Pagination is not implemented because it isn't needed at this size.
- **Sources need checking.** The Vasa, Therac-25 and Mars Climate Orbiter exhibits were checked against web sources (including NASA's investigation report and Leveson & Turner, 1993). Tacoma Narrows and Penicillin have not been checked, and none of the citations were read in their original publications. Verify all of them before publishing.
- **No exhibit images.**
- **Screenshots in `images/` show the earlier prototype**, not the current design.
- **Testing:** behaviour was checked with automated tests in a simulated DOM. Layout, animation and mobile appearance have not been checked in a real browser.

## Future development

Exhibit images with alt text, more documented exhibits with verified sources, a backend with moderation for submissions, and new screenshots.

## Contributing

See [CONTRIBUTING.md](CONTRIBUTING.md). Do not add historical claims without a source.

## License and creator

MIT License. Created by Rheil Evans T. Lunio.
