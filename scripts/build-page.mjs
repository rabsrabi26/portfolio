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

const sections = {
  hero: () => `      <p class="lede">${rich(data.hero.summary, 'hero.summary')}</p>`,
  // The photo badges style <b> (not <strong>) as their highlight.
  badges: () => ['a', 'b'].map((side, i) => {
    const key = ['badgeTop', 'badgeBottom'][i];
    return `      <span class="badge ${side}">${rich(data.hero[key], `hero.${key}`).replace(/<(\/?)strong>/g, '<$1b>')}</span>`;
  }).join('\n'),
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
    head('experience'),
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
  certifications: () => lines(
    '      <ul class="list-plain">',
    each(data.certifications, 'certifications', (c, w) => `        <li>${rich(c, w)}</li>`),
    '      </ul>'),
  projects: () => lines(
    head('projects'),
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
  research: () => lines(
    head('research'),
    '  <div class="grid2">',
    each(data.research.cards, 'research.cards', (c, w) => lines(
      '    <div class="card rv">',
      `      <h3>${text(c.title, `${w}.title`)}</h3>`,
      each(c.paragraphs, `${w}.paragraphs`, (p, pw) => `      <p>${rich(p, pw)}</p>`),
      list(c.tags, `${w}.tags`).length ? `      <div class="tags">${tags(c.tags, `${w}.tags`)}</div>` : '',
      '    </div>')),
    '  </div>',
    '  <div class="fig">',
    each(data.research.figures, 'research.figures', (f, w) => stat(text(f.value, `${w}.value`), text(f.label, `${w}.label`))),
    '  </div>',
    data.research.quote ? `  <p class="quote rv">${rich(data.research.quote, 'research.quote')}</p>` : ''),
  skills: () => lines(
    head('skills'),
    '  <div class="skills">',
    each(data.skills.groups, 'skills.groups', (g, w) => `    <div class="card rv"><h3>${text(g.title, `${w}.title`)}</h3><div class="tags">${tags(g.tags, `${w}.tags`)}</div></div>`),
    '  </div>')
};

const file = new URL('index.html', root);
let page = readFileSync(file, 'utf8');
for (const [name, render] of Object.entries(sections)) {
  const block = new RegExp(`(<!-- cms:${name} -->\\n)[\\s\\S]*?(\\n[ \\t]*<!-- /cms:${name} -->)`);
  if (!block.test(page)) throw new Error(`index.html: markers for "${name}" are missing.`);
  const html = render();
  page = page.replace(block, (_, open, close) => open + html + close);
}
writeFileSync(file, page);
console.log(`index.html: ${Object.keys(sections).length} sections built`);
