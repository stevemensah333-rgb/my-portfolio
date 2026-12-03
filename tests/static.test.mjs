/**
 * The built site (dist/, from `npm run build`, which CI runs first).
 * Ported from scripts/verify-static.py at cut-over (Phase 4 Stage 6).
 *
 *   - every old URL (AGENTS.md §4) lands on a page that exists, and on
 *     its anchor where it has one
 *   - every local link, image and fragment on every page resolves
 *   - no page repeats an id; every page has one h1 and the static email
 *   - each page has its own title, description and a 1200×630 card
 *   - the sitemap lists exactly the indexable pages; robots.txt hides
 *     nothing that's gone
 *   - the home page's JSON-LD holds only what the inventory supports
 *   - the résumé is `resume-current`: a labelled placeholder while needed,
 *     a link on every page once available
 */
import assert from 'node:assert/strict';
import { existsSync, readFileSync, readdirSync, statSync } from 'node:fs';
import { join, relative } from 'node:path';
import { test } from 'node:test';

const DIST = 'dist';
const skip = existsSync(join(DIST, 'index.html')) ? false : 'site not built; run npm run build first';

/** Old URL → where it should land: [path, fragment?]. */
const OLD_ROUTES = {
  '/work/syncareer/': ['/chapters/syncareer/'],
  '/case-study': ['/chapters/syncareer/'],
  '/work/sessionbook/': ['/chapters/sessionbook/'],
  '/work/koranco/': ['/author/', 'innovation-lab'],
  '/work/': ['/', 'prologue'],
  '/lab/': ['/', 'epilogue'],
  '/profile/': ['/author/'],
  '/about': ['/author/'],
  '/contact': ['/', 'end'],
  '/preview/': ['/'],
  '/evidence/sat-score-report-full.jpg': ['/evidence/sat-score-preview.jpg'],
  '/evidence/sat-results.pdf': ['/evidence/sat-score-preview.jpg'],
};

/** Every built HTML file, by path relative to dist/. */
function htmlFiles(dir = DIST) {
  return readdirSync(dir).flatMap((name) => {
    const path = join(dir, name);
    if (statSync(path).isDirectory()) return htmlFiles(path);
    return name.endsWith('.html') ? [path] : [];
  });
}

/** The built file a URL path serves, or null. */
function resolve(path) {
  const file = join(DIST, decodeURIComponent(path));
  if (existsSync(file) && statSync(file).isFile()) return file;
  if (existsSync(join(file, 'index.html'))) return join(file, 'index.html');
  return null;
}

const attr = (tag, name) => tag.match(new RegExp(`\\s${name}="([^"]*)"`))?.[1];
const tags = (html, name) => [...html.matchAll(new RegExp(`<${name}\\b[^>]*>`, 'g'))].map((m) => m[0]);
const decode = (s) => s.replace(/&amp;/g, '&').replace(/&#39;/g, "'").replace(/&quot;/g, '"');

/** Redirect stubs: Astro writes a meta refresh and nothing else. */
const refreshTarget = (html) => html.match(/<meta http-equiv="refresh" content="0;url=([^"]+)"/)?.[1];

const pages = skip
  ? []
  : htmlFiles().map((file) => {
      const html = readFileSync(file, 'utf8');
      return { file, html, redirect: refreshTarget(html) };
    });
const reading = pages.filter((p) => !p.redirect);
const ids = new Map(pages.map((p) => [p.file, tags(p.html, '[a-z0-9]+').map((t) => attr(t, 'id')).filter(Boolean)]));

/** Follow a URL to the page it finally lands on, through redirects. */
function land(url, hops = 0) {
  const { pathname, hash } = new URL(url, 'https://site.invalid');
  const file = resolve(pathname);
  if (!file) return { file: null, pathname, fragment: hash.slice(1) };
  const page = pages.find((p) => p.file === file);
  if (page?.redirect && hops < 5) return land(page.redirect, hops + 1);
  return { file, pathname, fragment: hash.slice(1) };
}

test('every old URL lands on a page that exists, and on its anchor', { skip }, () => {
  const results = [];
  for (const [old, [path, fragment]] of Object.entries(OLD_ROUTES)) {
    const stub = resolve(old);
    assert.ok(stub, `${old}: nothing is built there`);
    const target = refreshTarget(readFileSync(stub, 'utf8'));
    assert.ok(target, `${old}: not a redirect`);
    const landed = land(target);
    assert.ok(landed.file, `${old} → ${target}: target does not exist`);
    assert.equal(landed.pathname, path, `${old} lands on ${landed.pathname}, expected ${path}`);
    assert.equal(landed.fragment || undefined, fragment, `${old}: wrong anchor`);
    if (fragment) assert.ok(ids.get(landed.file).includes(fragment), `${old} → ${target}: no id="${fragment}" there`);
    results.push(`${old} → ${target} ✓`);
  }
  // Printed so the results can be pasted into the PR.
  console.log(results.join('\n'));
});

test('every local link, image and fragment resolves', { skip }, () => {
  const problems = [];
  for (const { file, html } of reading) {
    const refs = [
      ...tags(html, 'a').map((t) => attr(t, 'href')),
      ...tags(html, 'link').map((t) => attr(t, 'href')),
      ...tags(html, 'img').map((t) => attr(t, 'src')),
      ...tags(html, 'source').flatMap((t) => (attr(t, 'srcset') ?? '').split(',').map((s) => s.trim().split(' ')[0])),
    ].filter(Boolean).map(decode);
    for (const ref of refs) {
      if (/^(https?:|mailto:|tel:|data:)/.test(ref) || ref.startsWith('//')) continue;
      const here = '/' + relative(DIST, file).replace(/index\.html$/, '').replace(/\\/g, '/');
      const { pathname, hash } = new URL(ref, `https://site.invalid${here}`);
      const target = ref.startsWith('#') ? file : land(pathname).file;
      if (!target) {
        problems.push(`${file}: ${ref} does not exist`);
        continue;
      }
      const fragment = decodeURIComponent(hash.slice(1));
      if (fragment && ids.has(target) && !ids.get(target).includes(fragment)) problems.push(`${file}: ${ref} has no anchor`);
    }
  }
  assert.deepEqual(problems, []);
});

test('no page repeats an id; each has one h1 and the email as a plain link', { skip }, () => {
  for (const { file, html } of reading) {
    const list = ids.get(file);
    const dupes = list.filter((id, i) => list.indexOf(id) !== i);
    assert.deepEqual(dupes, [], `${file}: duplicate ids`);
    assert.equal(tags(html, 'h1').length, 1, `${file}: expected one h1`);
    assert.match(html, /<a [^>]*href="mailto:[^"]+"/, `${file}: no mailto link`);
  }
});

/** A PNG's width and height, from its IHDR chunk. */
function pngSize(path) {
  const buffer = readFileSync(path);
  return { width: buffer.readUInt32BE(16), height: buffer.readUInt32BE(20) };
}

test('each page has its own title, description and a 1200×630 card', { skip }, () => {
  const titles = new Set();
  const descriptions = new Set();
  for (const { file, html } of reading) {
    const title = html.match(/<title>([^<]+)<\/title>/)?.[1];
    const description = tags(html, 'meta').find((t) => attr(t, 'name') === 'description');
    assert.ok(title, `${file}: no title`);
    assert.ok(description, `${file}: no description`);
    assert.ok(!titles.has(title), `${file}: title "${title}" is used twice`);
    assert.ok(!descriptions.has(attr(description, 'content')), `${file}: description is used twice`);
    titles.add(title);
    descriptions.add(attr(description, 'content'));

    const image = tags(html, 'meta').find((t) => attr(t, 'property') === 'og:image');
    assert.ok(image, `${file}: no og:image`);
    const card = resolve(new URL(attr(image, 'content')).pathname);
    assert.ok(card, `${file}: card ${attr(image, 'content')} is not built`);
    assert.deepEqual(pngSize(card), { width: 1200, height: 630 }, `${card}`);
  }
  assert.equal(readFileSync(join(DIST, 'index.html'), 'utf8').match(/<title>([^<]+)/)[1], 'Stephen Mensah — A Reliable Narrator');
});

test('the chapter cards and the About card are their own', { skip }, () => {
  const card = (path) => attr(tags(readFileSync(resolve(path), 'utf8'), 'meta').find((t) => attr(t, 'property') === 'og:image'), 'content');
  for (const slug of ['apeiron', 'sessionbook', 'syncareer']) assert.match(card(`/chapters/${slug}/`), new RegExp(`/og/${slug}\\.png$`));
  assert.match(card('/author/'), /\/og\/author\.png$/);
  assert.match(card('/'), /\/og\/home\.png$/);
});

test('the sitemap lists exactly the indexable pages', { skip }, () => {
  const sitemap = readFileSync(join(DIST, 'sitemap.xml'), 'utf8');
  const listed = [...sitemap.matchAll(/<loc>([^<]+)<\/loc>/g)].map((m) => new URL(m[1]).pathname).sort();
  const indexable = reading
    .filter(({ file, html }) => !file.endsWith('404.html') && !/<meta name="robots" content="noindex/.test(html))
    .map(({ file }) => '/' + relative(DIST, file).replace(/index\.html$/, '').replace(/\\/g, '/'))
    .sort();
  assert.deepEqual(listed, indexable);
  assert.doesNotMatch(sitemap, /\/(preview|dev)\//);
  assert.doesNotMatch(readFileSync(join(DIST, 'robots.txt'), 'utf8'), /\/(preview|dev)\//);
});

test('the home page\'s JSON-LD is a Person and says only what the inventory holds', { skip }, () => {
  const html = readFileSync(join(DIST, 'index.html'), 'utf8');
  const json = html.match(/<script type="application\/ld\+json">([\s\S]*?)<\/script>/)?.[1];
  assert.ok(json, 'no JSON-LD on /');
  const person = JSON.parse(json);
  assert.equal(person['@type'], 'Person');
  assert.equal(person.name, 'Stephen Mensah');
  assert.equal(person.jobTitle, 'Software engineer');
  assert.equal(person.alumniOf.name, 'Ashesi University');
  assert.deepEqual(person.sameAs, ['https://github.com/stevemensah333-rgb', 'https://www.linkedin.com/in/stephen-mensah-867538348/']);
  const allowed = ['@context', '@type', 'name', 'jobTitle', 'url', 'alumniOf', 'sameAs'];
  assert.deepEqual(Object.keys(person).filter((k) => !allowed.includes(k)), []);
});

test('the 404 is in the book\'s voice and points to the contents and the email', { skip }, () => {
  const html = readFileSync(join(DIST, '404.html'), 'utf8');
  assert.match(html, /This page isn’t in the book\./);
  assert.match(html, /href="\/contents\/"/);
  assert.match(html, /href="mailto:/);
  assert.match(html, /<meta name="robots" content="noindex/);
});

test('every running head links to the contents', { skip }, () => {
  for (const { file, html } of reading) {
    for (const head of html.match(/<header class="running-head[\s\S]*?<\/header>/g) ?? []) {
      assert.match(head, /href="\/contents\/"/, `${file}: a running head without the contents link`);
    }
  }
});

test('the résumé is resume-current: a placeholder while needed, a link once available', { skip }, () => {
  const evidence = JSON.parse(readFileSync('src/content/evidence.json', 'utf8'));
  const resume = evidence.find((item) => item.id === 'resume-current');
  assert.ok(resume, 'no resume-current evidence item');
  assert.ok(!evidence.some((item) => item.id === 'resume'), 'the old résumé item is still in the inventory');
  for (const { file, html } of reading) {
    assert.doesNotMatch(html, /Stephen-Mensah-Resume\.pdf/, `${file}: links the out-of-date résumé`);
    if (resume.status === 'needed') assert.match(html, /data-evidence="resume-current"/, `${file}: no résumé placeholder`);
    else {
      assert.ok(html.includes(`href="${resume.href}"`), `${file}: no link to the résumé`);
      assert.doesNotMatch(html, /Résumé needed/, `${file}: still shows the résumé placeholder`);
    }
  }
});

test('the contents lists each part with the page its running head prints', { skip }, () => {
  const html = readFileSync(join(DIST, 'contents/index.html'), 'utf8');
  const entries = [...html.matchAll(/<a class="toc__link[^"]*" href="([^"]+)"[\s\S]*?<span class="toc__title"[^>]*>([^<]+)<[\s\S]*?page <\/span>\s*(\w+)/g)];
  assert.deepEqual(
    entries.map((m) => m[2]),
    ['Prologue', 'Unavailable, not zero.', 'The agent asks. The backend decides.', 'No source, no bullet.', 'Epilogue', 'About the Author'],
  );
  for (const [, href, title, page] of entries) {
    const { file, fragment } = land(href);
    assert.ok(file, `${title}: ${href} does not exist`);
    let target = readFileSync(file, 'utf8');
    if (fragment) target = target.slice(target.search(new RegExp(`id="${fragment}"`)));
    const printed = target.match(/class="running-head__page"[^>]*>p\. (\w+)</)?.[1];
    assert.equal(printed, page, `${title}: contents says p. ${page}, its running head says p. ${printed}`);
  }
});
