// Writes the editable sections of index.html from data/portfolio.json.
// Only the text between <!-- cms:NAME --> and <!-- /cms:NAME --> is replaced.
// Run from anywhere: node scripts/build-page.mjs
import { readFileSync, writeFileSync } from 'node:fs';

const root = new URL('../', import.meta.url);
const data = JSON.parse(readFileSync(new URL('data/portfolio.json', root), 'utf8'));

const fail = message => { throw new Error(`data/portfolio.json: ${message}`); };
const esc = value => String(value)
  .replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;').replace(/"/g, '&quot;')
  .replace(/ /g, '&nbsp;');
const text = (value, where) => {
  if (typeof value !== 'string') fail(`${where} must be text.`);
  return esc(value.trim() === '' ? value : value.trim());
};
// Light formatting: **bold**, *italic*, `monospace`. Everything else is plain text.
const rich = (value, where) => text(value, where).split(/(`[^`]+`)/).map(part =>
  part.length > 2 && part.startsWith('`') && part.endsWith('`')
    ? `<span class="mono">${part.slice(1, -1)}</span>`
    : part.replace(/\*\*(.+?)\*\*/g, '<strong>$1</strong>').replace(/\*(\S(?:[^*]*\S)?)\*/g, '<em>$1</em>')
).join('');
const list = (value, where) => (Array.isArray(value) ? value : fail(`${where} must be a list.`));
const each = (value, where, render) => list(value, where).map((item, i) => render(item, `${where}[${i + 1}]`)).join('\n');
const tags = (value, where) => list(value, where).map((t, i) => `<span class="tag">${text(t, `${where}[${i + 1}]`)}</span>`).join('');
const url = (value, where) => (/^https?:\/\/\S+$/i.test(value) ? esc(value) : fail(`${where} must start with http:// or https://`));
const lines = (...parts) => parts.filter(Boolean).join('\n');
const bullets = (value, where, pad) => list(value, where).length
  ? lines(`${pad}<ul>`, each(value, where, (b, w) => `${pad}  <li>${rich(b, w)}</li>`), `${pad}</ul>`)
  : '';
const head = key => lines(
  `  <h2>${text(data[key].heading, `${key}.heading`)}</h2>`,
  `  <p class="sub">${rich(data[key].intro, `${key}.intro`)}</p>`);
const stat = (value, label) => `    <div class="stat rv"><div class="n">${value}</div><div class="l">${label}</div></div>`;

// One card that lists every certificate or training. Hidden when the list is empty.
const credentials = (key, heading) => list(data[key], key).length ? lines(
  '    <div class="card rv">',
  `      <h3>${heading}</h3>`,
  '      <ul class="list-plain">',
  each(data[key], key, (c, w) => {
    const provider = c.issuer ? `: ${text(c.issuer, `${w}.issuer`)}` : '';
    const year = c.year ? ` · ${text(c.year, `${w}.year`)}` : '';
    const link = c.linkUrl ? ` <a class="project-link" href="${url(c.linkUrl, `${w}.linkUrl`)}" target="_blank" rel="noopener noreferrer">View certificate <span aria-hidden="true">↗</span></a>` : '';
    return `        <li>${text(c.name, `${w}.name`)}${provider}${year}${link}</li>`;
  }),
  '      </ul>',
  '    </div>') : '';

const sections = {
  stats: () => each(data.stats, 'stats', (s, w) => {
    const n = String(s.number).trim();
    if (!/^\d+(\.\d+)?$/.test(n)) fail(`${w}.number must be a number such as 17 or 99.9.`);
    const dec = (n.split('.')[1] || '').length;
    return stat(`<span data-count="${n}"${dec ? ` data-dec="${dec}"` : ''}>0</span>${text(s.suffix, `${w}.suffix`)}`, text(s.label, `${w}.label`));
  }),
  about: () => lines(
    head('about'),
    '  <div class="grid2">',
    each(data.about.cards, 'about.cards', (c, w) => lines(
      '    <div class="card rv">',
      `      <h3>${text(c.title, `${w}.title`)}</h3>`,
      each(c.paragraphs, `${w}.paragraphs`, (p, pw) => `      <p>${rich(p, pw)}</p>`),
      '    </div>')),
    '  </div>',
    '  <div class="tags rv" style="margin-top:20px">',
    `    ${tags(data.about.tags, 'about.tags')}`,
    '  </div>'),
  experience: () => lines(
    '  <ol class="tl">',
    each(data.experience.jobs, 'experience.jobs', (j, w) => lines(
      '    <li class="card rv">',
      `      <span class="when">${text(j.period, `${w}.period`)}</span>`,
      `      <h3>${text(j.title, `${w}.title`)}</h3>`,
      `      <div class="org">${text(j.organisation, `${w}.organisation`)}</div>`,
      bullets(j.points, `${w}.points`, '      '),
      list(j.roles, `${w}.roles`).length ? each(j.roles, `${w}.roles`, (r, rw) => lines(
        '      <div class="subrole">',
        `        <span class="when">${text(r.period, `${rw}.period`)}</span>`,
        `        <h4>${text(r.title, `${rw}.title`)}</h4>`,
        bullets(r.points, `${rw}.points`, '        '),
        '      </div>')) : '',
      '    </li>')),
    '  </ol>'),
  education: () => each(data.education, 'education', (e, w) =>
    `      <p><strong>${text(e.title, `${w}.title`)}</strong><br>${rich(e.details, `${w}.details`)}</p>`),
  certifications: () => credentials('certifications', 'Certifications'),
  trainings: () => credentials('trainings', 'Training'),
  projects: () => lines(
    '  <div class="projects">',
    each(data.projects.items, 'projects.items', (p, w) => lines(
      '    <article class="card proj rv">',
      `      <div class="meta">${text(p.meta, `${w}.meta`)}</div>`,
      `      <div class="big">${text(p.highlight, `${w}.highlight`)}${p.highlightNote ? ` <small>${text(p.highlightNote, `${w}.highlightNote`)}</small>` : ''}</div>`,
      `      <h3>${text(p.title, `${w}.title`)}</h3>`,
      `      <p>${rich(p.description, `${w}.description`)}</p>`,
      list(p.tags, `${w}.tags`).length ? `      <div class="tags">${tags(p.tags, `${w}.tags`)}</div>` : '',
      p.linkUrl ? `      <a class="project-link" href="${url(p.linkUrl, `${w}.linkUrl`)}" target="_blank" rel="noopener noreferrer">${text(p.linkText || 'View project', `${w}.linkText`)} <span aria-hidden="true">↗</span></a>` : '',
      '    </article>')),
    '  </div>'),
  // Each research entry has its own heading, cards, result figures and closing note.
  research: () => each(data.research.studies, 'research.studies', (study, at) => {
    const cards = list(study.cards, `${at}.cards`);
    const figures = list(study.figures, `${at}.figures`);
    return lines(
      '  <div class="study">',
      `  <h2>${text(study.heading, `${at}.heading`)}</h2>`,
      `  <p class="sub">${rich(study.intro, `${at}.intro`) || '&nbsp;'}</p>`,
      cards.length ? lines(
        '  <div class="grid2">',
        each(cards, `${at}.cards`, (c, w) => lines(
          '    <div class="card rv">',
          `      <h3>${text(c.title, `${w}.title`)}</h3>`,
          each(c.paragraphs, `${w}.paragraphs`, (p, pw) => `      <p>${rich(p, pw)}</p>`),
          list(c.tags, `${w}.tags`).length ? `      <div class="tags">${tags(c.tags, `${w}.tags`)}</div>` : '',
          '    </div>')),
        '  </div>') : '',
      figures.length ? lines(
        '  <div class="fig">',
        each(figures, `${at}.figures`, (f, w) => stat(text(f.value, `${w}.value`), text(f.label, `${w}.label`))),
        '  </div>') : '',
      study.quote ? `  <p class="quote rv">${rich(study.quote, `${at}.quote`)}</p>` : '',
      '  </div>');
  }),
  skills: () => lines(
    '  <div class="skills">',
    each(data.skills.groups, 'skills.groups', (g, w) => `    <div class="card rv"><h3>${text(g.title, `${w}.title`)}</h3><div class="tags">${tags(g.tags, `${w}.tags`)}</div></div>`),
    '  </div>')
};

// Page title, search and sharing text, email and profile links. Only these exact spots change.
function applySite(page) {
  const site = data.site || fail('site is missing.');
  const required = key => (text(site[key], `site.${key}`).trim() ? text(site[key], `site.${key}`) : fail(`site.${key} is required.`));
  const link = key => url(site[key], `site.${key}`);
  const email = /^[A-Za-z0-9._%+-]+@[A-Za-z0-9.-]+\.[A-Za-z]{2,}$/.test(site.email) ? site.email : fail('site.email must be an email address.');
  link('linkedin');
  link('github');
  const swap = (pattern, value) => {
    if (!pattern.test(page)) throw new Error(`index.html: could not find ${pattern}`);
    page = page.replace(pattern, (_, before, after) => before + value + after);
  };
  swap(/(<title>).*?(<\/title>)/, required('title'));
  swap(/(<meta name="description" content=")[^"]*(">)/, required('description'));
  swap(/(<meta property="og:title" content=")[^"]*(">)/, required('title'));
  swap(/(<meta property="og:description" content=")[^"]*(">)/, required('shareDescription'));
  swap(/("sameAs": )\[.*?\](,)/, `[${[site.linkedin, site.github].map(v => JSON.stringify(v).replace(/</g, '\\u003c')).join(', ')}]`);
  swap(/(id="copyMail" data-email=")[^"]*(")/, email);
  swap(/(<a href=")[^"]*("[^>]*aria-label="LinkedIn profile")/, link('linkedin'));
  swap(/(<a href=")[^"]*("[^>]*aria-label="GitHub profile")/, link('github'));
  return page;
}

const file = new URL('index.html', root);
let page = readFileSync(file, 'utf8');
for (const [name, render] of Object.entries(sections)) {
  const block = new RegExp(`(<!-- cms:${name} -->\\n)[\\s\\S]*?(\\n[ \\t]*<!-- /cms:${name} -->)`);
  if (!block.test(page)) throw new Error(`index.html: markers for "${name}" are missing.`);
  const html = render();
  page = page.replace(block, (_, open, close) => open + html + close);
}
writeFileSync(file, applySite(page));
console.log(`index.html: ${Object.keys(sections).length} sections built`);
