// Builds sitemap.xml. <lastmod> is the date of the last commit that changed the page's content.
// Run from anywhere in the repository: node scripts/build-sitemap.mjs   (needs the full git history)
import { execFileSync } from 'node:child_process';
import { writeFileSync } from 'node:fs';

// Add a line here for every new public page, with the files that make up its content.
const PAGES = [
  { loc: 'https://rabsrabi.com/', files: ['index.html', 'assets/photo.jpg', 'assets/lab.js', 'assets/research.js'] }
];

const git = (...args) => execFileSync('git', args, { encoding: 'utf8' });
process.chdir(git('rev-parse', '--show-toplevel').trim());
if (git('rev-parse', '--is-shallow-repository').trim() === 'true') throw new Error('Full git history is needed (fetch-depth: 0).');

const entries = PAGES.map(({ loc, files }) => {
  const lastmod = git('log', '-1', '--first-parent', '--format=%cI', '--', ...files).trim();
  if (!lastmod) throw new Error(`No commit found for ${loc}. Check its file list.`);
  return `  <url><loc>${loc}</loc><lastmod>${lastmod}</lastmod></url>`;
});
writeFileSync('sitemap.xml', [
  '<?xml version="1.0" encoding="UTF-8"?>',
  '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">',
  ...entries,
  '</urlset>', ''
].join('\n'));
console.log(`sitemap.xml: ${entries.length} page(s)`);
