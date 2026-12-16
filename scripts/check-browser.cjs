// Run against a deployed site in an isolated GitHub runner.
const { chromium } = require('playwright-core');
const assert = require('node:assert/strict');
const address = process.argv[2];
if (!address || new URL(address).protocol !== 'https:') throw Error('HTTPS address required');

(async () => {
  const browser = await chromium.launch({channel:'chrome', headless:true});
  try {
    const page = await browser.newPage({reducedMotion:'reduce', viewport:{width:1440,height:960}});
    const errors=[];
    page.on('pageerror', e => errors.push(e.message));
    await page.goto(address,{waitUntil:'load'});
    await page.evaluate(async () => {
      const images = Array.from(document.images);
      for (const img of images) img.loading='eager';
      await Promise.all(images.map(img=>img.decode()));
      await document.fonts.ready;
    });
    for (const [width,height] of [[1440,960],[1024,768],[820,1080],[768,1024],[390,844],[360,800],[320,700]]) {
      await page.setViewportSize({width,height});
      const result=await page.evaluate(async()=>{
        await document.fonts.ready;
        const hero=document.querySelector('.hero-statue');
        return {
          overflow: document.documentElement.scrollWidth - innerWidth,
          fonts:Array.from(document.fonts).filter(f=>f.status==='loaded').length,
          headline:getComputedStyle(document.querySelector('h1')).fontFamily,
          photo:hero.naturalWidth>0 && hero.clientWidth>100,
          pictures: Array.from(document.images).filter(i=>i.naturalWidth>0).length,
          overhangs:[...document.querySelectorAll('h1,h2,h3,p,.brand,.tape,.sketch,button,a:not(.skip)')].filter(el=>{
            const r=el.getBoundingClientRect();return r.width && (r.left< -1 || r.right>innerWidth+1);
          }).map(el=>el.innerText.slice(0,35))
        }
      });
      console.log(width, JSON.stringify(result));
      assert.match(result.headline,/Sofia/);
      assert.ok(result.photo && result.pictures>=11 && result.fonts===4);
      assert.ok(result.overflow<=1 && !result.overhangs.length,'Layout overflow at '+width);
    }
    await page.setViewportSize({width:390,height:844});
    await page.locator('.menu').click();
    assert.ok(await page.locator('nav').isVisible());
    await page.locator('nav a[href="#program"]').click();
    assert.equal(new URL(page.url()).hash,'#program');
    assert.ok(!(await page.locator('nav').isVisible()));
    await page.locator('[data-listener="2"]').click();
    assert.match(await page.locator('#interest').innerText(), /работе/);
    await page.locator('.formats summary').nth(2).click();
    assert.ok(await page.locator('.formats details').nth(2).locator('p').isVisible());
    await page.locator('.dots button').last().click();
    assert.ok(await page.locator('.slides img').last().isVisible());
    await page.locator('[data-brief]').first().click();
    await page.locator('[name="group"]').fill('12 руководителей');
    const draft=new URL(await page.locator('#draft').getAttribute('href'));
    assert.equal(draft.origin+draft.pathname, 'https://t.me/walked_sasha');
    assert.ok(draft.searchParams.get('text').includes('12 руководителей'));
    await page.keyboard.press('Escape');
    assert.ok(!(await page.locator('#brief').isVisible()));
    assert.deepEqual(errors,[]);
    console.log('Navigation, exercise, formats, gallery and local draft OK. No message sent.');
  } finally { await browser.close(); }
})().catch(error=>{console.error(error);process.exitCode=1});
