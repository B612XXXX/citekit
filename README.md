# CiteKit

[Live demo](https://b612xxxx.github.io/citekit/demo/) · [Download v0.1.0](https://github.com/B612XXXX/citekit/releases/tag/v0.1.0) · [简体中文](README.zh-CN.md)

CiteKit renders numbered citations inside Markdown answers. Readers can hover or focus a citation to preview the source, then click, tap, or press Enter to see all links attached to it. Use it with any backend that provides an answer and its sources.

![CiteKit opens a source preview from an inline citation](demo/citekit.gif)

## Try the demo

Open the [live demo](https://b612xxxx.github.io/citekit/demo/) and select **Replay streaming** to see citation buttons and the source list appear as the answer arrives. You can also open `demo/index.html` from an extracted copy of the repository to run the demo offline.

## Install

Install the npm package from the GitHub release in your application directory.

```sh
npm install https://github.com/B612XXXX/citekit/releases/download/v0.1.0/citekit-ui-0.1.0.tgz
```

With a bundler such as Vite, place `<div id="answer"></div>` and `<aside id="sources"></aside>` in your app.

```js
import { createCitations } from 'citekit-ui';
import 'citekit-ui/style.css';

const citations = createCitations(document.querySelector('#answer'), {
  sourcesTarget: document.querySelector('#sources'),
});

citations.render({
  content: 'Ru porcelain firing was listed in 2011.[1]',
  sources: [{
    id: 1,
    title: 'Third national intangible heritage list',
    publisher: 'State Council of China',
    quote: 'The third national list was published in 2011.',
    url: 'https://zwgk.mct.gov.cn/zfxxgkml/fwzwhyc/202012/t20201206_916812.html',
    links: [
      { title: 'Ruzhou project record', url: 'https://www.ihchina.cn/project_details/14705.html' },
    ],
  }],
});
```

For plain HTML, load `src/citekit.css` and `dist/citekit.browser.js` with a stylesheet link and a classic script tag. Call `CiteKit.createCitations(...)` after the answer element exists. Keep the bundle's companion legal files with the script when redistributing it. In React or Vue, create the instance after mount and call `destroy()` on unmount. Give CiteKit control of the children of its answer and optional source elements.

## Render as the answer arrives

```js
citations.reset();
citations.append('This result is documented in the notice.[1');
citations.addSources([{ id: 1, title: 'State Council notice' }]);
citations.append(']');
```

Call `append(chunk)` for each text delta and `addSources(records)` whenever source records arrive. You can send them in either order. CiteKit batches streaming updates per browser frame. Use `render({ content, sources })` to replace the entire answer with a final snapshot.

## Data and options

| Field or option | Effect |
| --- | --- |
| `id` | Required positive safe integer. `[17]` in the Markdown matches source ID `17`. |
| `title`, `publisher`, `quote` | Display text. A missing title falls back to the source ID. `quote` can be an excerpt or a summary. |
| `url`, `links` | Optional primary URL and supplemental `{title, url}` entries. CiteKit accepts absolute HTTP and HTTPS URLs and deduplicates them within each source. |
| `sourcesTarget` | Optional element for the list of cited sources, in first-appearance order. The list is updated by CiteKit. |
| `labels` | Optional overrides for `citation`, `source`, `sources`, `openSource`, and `close`. |

Repeated citations share a source. Unknown IDs stay as plain text until a matching source arrives. The renderer leaves brackets in Markdown links and code untouched. Raw HTML displays as text and Markdown images are skipped. Your application supplies the evidence and decides which sources support each claim.

Call `reset()` to clear an answer before reusing the instance. Call `destroy()` to release browser listeners and clear the containers. The preview is mounted under `document.body`. Set theme overrides on `:root` or `body` so they reach the preview and answer together.

Available CSS properties include `--citekit-accent`, `--citekit-tint`, `--citekit-surface`, `--citekit-text`, `--citekit-muted`, `--citekit-rule`, `--citekit-focus`, `--citekit-color-scheme` and `--citekit-z-index`.

## Build and verify

Use Node.js 20 or later.

```sh
npm ci
npx playwright install chromium
npm test
npm pack
```

Set `CITEKIT_BROWSER` to the path of an installed Chromium browser to use it for tests.

CiteKit originated in HeritageDatabase. The [MIT license](LICENSE) covers CiteKit's code and documentation. [Third-party notices](THIRD_PARTY_NOTICES.md) cover dependencies included in the browser build.
