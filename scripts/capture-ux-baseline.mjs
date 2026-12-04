// Audit harness for cfb37ca. Run against the local, CSP-enabled static build.
import { chromium } from '@playwright/test';
import { mkdir, writeFile } from 'node:fs/promises';
import { join } from 'node:path';

const origin = new URL(process.argv[2] ?? 'http://127.0.0.1:43188');
if (origin.protocol !== 'http:' || origin.hostname !== '127.0.0.1') throw Error('Use an isolated loopback preview.');
const out = process.argv[3] ?? 'preview-screenshots/ux-baseline';
const routes = ['overview','customers','inquiries','sales','archive','tasks','communications','campaigns','agency-automation','alerts','calendar','trips','bookings','portal','analytics','commission-ledger','suppliers','documents','pricing','commercial','proposals','copilot','rules','automation','reminders'];
const panels = ['overview','travelers','sourcing','quotes','reservations','itinerary','documents','commissions','guide','publication','copilot','activity'];
const samples = [
  ['/', 'overview'], ['/#/customers', 'customers'], ['/#/sales', 'sales'], ['/#/suppliers', 'suppliers'],
  ['/#/trips/t1/overview', 'travel-file'], ['/#/trips/t1/quotes', 'file-quotes'], ['/#/proposals', 'proposals'],
  ['/#/bookings', 'bookings'], ['/#/commission-ledger', 'commission-ledger'], ['/#/calendar', 'calendar'],
  ['/#/agency-automation', 'agency-automation'], ['/#/copilot', 'copilot'], ['/#/portal/t1', 'portal'],
];
const sizes = [[1440,900],[1920,1080],[1280,800],[1024,768],[768,1024],[390,844]];
await mkdir(out, { recursive:true });
const browser = await chromium.launch();
const report = { browser:browser.version(), origin:origin.origin, console:[], results:[], probes:{} };

async function setup(width, height, theme) {
  const context = await browser.newContext({ viewport:{width,height}, hasTouch:width<=768, reducedMotion:'reduce', locale:'en-GB', timezoneId:'Europe/Madrid' });
  await context.route('**/*', route => new URL(route.request().url()).origin === origin.origin ? route.continue() : route.abort());
  await context.addInitScript(theme => {
    localStorage.setItem('atlas-theme',theme);
    window.uxCsp = [];
    addEventListener('securitypolicyviolation', event => window.uxCsp.push(event.violatedDirective));
  }, theme);
  const page = await context.newPage();
  page.on('pageerror', error => report.console.push({ kind:'pageerror', url:page.url(), text:error.message }));
  page.on('console', message => { if (['error','warning'].includes(message.type())) report.console.push({ kind:message.type(), url:page.url(), text:message.text() }); });
  return {context,page};
}

async function load(page, path) {
  const response = await page.goto(new URL(path, origin).href);
  const heading = page.locator('main h1:visible').first();
  await heading.waitFor({ timeout:5000 });
  return { heading:await heading.innerText(), status:response?.status() ?? null };
}

async function capture(page, path, key, width, height, theme) {
  const info = await load(page,path);
  const file = `${width}x${height}-${theme}-${key}.png`;
  const layout = await page.evaluate(() => ({
    width:document.documentElement.clientWidth, scrollWidth:document.documentElement.scrollWidth,
    csp:window.uxCsp, visibleNavButtons:[...document.querySelectorAll('aside nav button')].filter(el=>el.getClientRects().length).length,
    empty:[...document.querySelectorAll('main p, main td')].map(el=>el.textContent.trim()).filter(text=>/^(no |nothing |not yet)/i.test(text)).slice(0,6),
  }));
  await page.screenshot({path:join(out,file),animations:'disabled'});
  report.results.push({path,theme,width,height,file,...info,...layout});
}

try {
  for (const [width,height] of sizes) for (const theme of ['light','dark']) {
    const {context,page} = await setup(width,height,theme);
    try {
      const entries = width===1440 && theme==='light' ? [
        ...routes.map(route=>[`/#/${route}`,route]),
        ...panels.map(panel=>[`/#/trips/t1/${panel}`,`file-${panel}`]),
        ['/react/#/overview','react-root'], ['/legacy.html','legacy'], ['/#/unknown','unknown-route'], ['/#/trips/t999/overview','missing-file'],
      ] : samples;
      for (const [path,key] of entries) {
        try { await capture(page,path,key,width,height,theme); }
        catch (error) { report.results.push({path,theme,width,height,error:error.message.split('\n')[0]}); }
      }
      if (width===390) {
        await load(page,'/');
        await page.getByRole('button',{name:'Toggle navigation'}).click();
        await page.screenshot({path:join(out,`${width}x${height}-${theme}-sidebar-open.png`),animations:'disabled'});
        const nav = page.getByRole('button',{name:'Sales pipeline',exact:true});
        await nav.click();
        report.probes[`mobileNav-${theme}`] = {url:page.url(), menuClosed:!(await nav.isVisible())};
      }
    } finally { await context.close(); }
  }

  const {context,page} = await setup(1440,900,'light');
  try {
    await load(page,'/');
    const focus = () => page.evaluate(() => {
      const el = document.activeElement, style = getComputedStyle(el);
      return { tag:el.tagName, text:el.textContent.trim().slice(0,80), focusVisible:el.matches(':focus-visible'), outline:style.outline };
    });
    report.probes.startFocus = await focus();
    await page.getByRole('button',{name:'Sales pipeline',exact:true}).click();
    report.probes.mouseNavigationFocus = await focus();
    report.probes.pipeline = await page.evaluate(() => ({
      formTop:document.querySelector('main form')?.getBoundingClientRect().top,
      searchTop:document.querySelector('input[placeholder="Search opportunities"]')?.getBoundingClientRect().top ?? [...document.querySelectorAll('label')].find(el=>el.textContent.trim()==='Search opportunities')?.getBoundingClientRect().top,
      nativeDraggable:document.querySelectorAll('[draggable="true"]').length,
    }));
    await page.goBack();
    await page.getByRole('heading',{name:'Travel operations'}).waitFor();
    report.probes.backFocus = await focus();
    await page.getByRole('button',{name:'Customers',exact:true}).focus();
    await page.keyboard.press('Enter');
    report.probes.keyboardNavigationFocus = await focus();
    await page.getByRole('button',{name:'Find a module',exact:false}).click();
    await page.screenshot({path:join(out,'1440x900-light-command-palette.png'),animations:'disabled'});
    report.probes.paletteOpen = await page.locator('dialog[open]').count();
    await page.keyboard.press('Escape');
    report.probes.paletteEscape = {open:await page.locator('dialog[open]').count(), focus:await focus()};
  } finally { await context.close(); }
} finally {
  await browser.close();
  await writeFile(join(out,'report.json'),JSON.stringify(report,null,2)+'\n');
}

const errors = report.results.filter(result=>result.error);
console.log(`Chromium ${report.browser}: ${report.results.length-errors.length} captures, ${errors.length} failures, ${report.console.length} console entries; ${out}/report.json`);
if (errors.length) process.exitCode = 1;
