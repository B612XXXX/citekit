import assert from 'node:assert/strict';
import {after, before, test} from 'node:test';
import {chromium} from 'playwright';

const demo = new URL('../demo/index.html', import.meta.url).href;
let browser;

before(async () => {
  browser = await chromium.launch({executablePath: process.env.CITEKIT_BROWSER || undefined});
});
after(async () => browser?.close());

test('offline demo supports preview, keyboard, related links, and streaming replay', async () => {
  const page = await browser.newPage({viewport: {width: 1280, height: 900}});
  try {
    const errors = [];
    page.on('pageerror', error => errors.push(error.message));
    const requests = [];
    await page.route(/^https?:/, route => {
      requests.push(route.request().url());
      return route.abort();
    });
    await page.goto(demo);
    const markers = page.locator('#answer button[data-citekit-id]');
    assert.equal(await markers.count(), 3);
    assert.equal(await page.locator('#sources li').count(), 2);

    const first = markers.first();
    await first.hover();
    const tooltip = page.getByRole('tooltip');
    assert.match(await tooltip.innerText(), /published in 2011/);
    assert.equal(await tooltip.getByRole('link').count(), 0);

    await first.focus();
    await page.keyboard.press('Enter');
    const panel = page.getByRole('dialog');
    await panel.waitFor();
    assert.equal(await panel.getByRole('link').count(), 3);
    assert.equal(await first.getAttribute('aria-expanded'), 'true');
    await page.keyboard.press('Tab');
    assert.equal(await panel.getByRole('link').first().evaluate(node => node === document.activeElement), true);
    await page.keyboard.press('Escape');
    await panel.waitFor({state: 'hidden'});
    assert.equal(await first.evaluate(node => node === document.activeElement), true);

    await page.getByRole('button', {name: 'Replay streaming'}).click();
    await page.getByText('Streaming answer…').waitFor();
    await page.getByText('Answer complete').waitFor();
    await markers.nth(2).waitFor();
    assert.equal(await markers.count(), 3);
    assert.equal(await page.locator('#sources li').count(), 2);
    assert.deepEqual(requests, []);
    assert.deepEqual(errors, []);
  } finally {
    await page.close();
  }
});

test('source records can arrive late and completed paragraphs keep their citation buttons', async () => {
  const page = await browser.newPage();
  try {
    await page.goto(demo);
    const result = await page.evaluate(async () => {
      const root = document.body.appendChild(document.createElement('div'));
      const list = document.body.appendChild(document.createElement('div'));
      const kit = CiteKit.createCitations(root, {sourcesTarget: list});
      const nextPaint = () => new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));

      kit.render({content: 'Claim [105].\n\nA second paragraph starts'});
      const before = root.textContent;
      kit.addSources([{id: 105, title: 'Source A', url: 'javascript:void(0)'}]);
      await nextPaint();
      const marker = root.querySelector('button');
      marker.focus();
      kit.append(' here. A **code sample** follows: `[105]`.');
      await nextPaint();
      const state = {
        before,
        sameMarker: marker === root.querySelector('button'),
        retainsFocus: document.activeElement === marker,
        hasSourceLinks: list.querySelectorAll('a').length > 0,
        literalCode: root.querySelector('code').textContent,
        firstId: marker.dataset.citekitId,
      };
      kit.render({
        content: '<img src="example.png">\n\n[Label [105]](https://example.com/) [105]\n\n![hidden](example.png)',
        sources: [{id: 105, title: '<b>Literal title</b>'}],
      });
      state.renderedImages = root.querySelectorAll('img').length;
      state.hasLiteralMarkup = root.textContent.includes('<img');
      state.markers = root.querySelectorAll('button').length;
      state.sourceTitle = list.querySelector('strong').textContent;
      kit.append(' queued update');
      kit.destroy();
      await nextPaint();
      state.emptied = !root.hasChildNodes() && !list.hasChildNodes();
      return state;
    });
    assert.match(result.before, /Claim \[105\]/);
    assert.deepEqual({...result, before: ''}, {
      before: '',
      sameMarker: true,
      retainsFocus: true,
      hasSourceLinks: false,
      literalCode: '[105]',
      firstId: '105',
      renderedImages: 0,
      hasLiteralMarkup: true,
      markers: 1,
      sourceTitle: '<b>Literal title</b>',
      emptied: true,
    });
  } finally {
    await page.close();
  }
});

test('touch opens a preview within the viewport and closes on outside tap', async () => {
  const page = await browser.newPage({
    viewport: {width: 375, height: 720},
    deviceScaleFactor: 2,
    hasTouch: true,
    isMobile: true,
    colorScheme: 'dark',
  });
  try {
    await page.goto(demo);
    await page.getByRole('button', {name: 'Citation 1'}).first().tap();
    const panel = page.getByRole('dialog');
    await panel.waitFor();
    const box = await panel.boundingBox();
    assert.ok(box.x >= 0 && box.y >= 0);
    assert.ok(box.x + box.width <= 375 && box.y + box.height <= 720);
    assert.equal(await page.evaluate(() => document.documentElement.scrollWidth), 375);
    await page.locator('.wordmark').tap();
    await panel.waitFor({state: 'hidden'});
  } finally {
    await page.close();
  }
});
