// Puts release/FlushHour.html online: the gh-pages branch holds just that page, and GitHub Pages serves it.
// `--dry` only writes dist/pages/index.html. Works on git objects directly, so the working folder is never touched.
import { execFileSync } from 'node:child_process';
import { mkdirSync, readFileSync, writeFileSync } from 'node:fs';
const git = (args, input) => execFileSync('git', args, { input, encoding: 'utf8', stdio: ['pipe', 'pipe', 'inherit'] }).trim();
let html = readFileSync('release/FlushHour.html', 'utf8');
const put = (after, add) => { if (html.split(after).length !== 2) throw new Error('expected exactly one ' + after); html = html.replace(after, () => after + '\n' + add); };
put('<meta charset="utf-8">', '<meta name="robots" content="noindex">');
// Sits behind the canvas, which covers it as soon as the game draws.
put('<body>', '<p style="position:fixed;inset:0;margin:auto;height:2em;text-align:center;color:#ffd84a;font:bold 20px monospace">Loading Flush Hour...</p>');
mkdirSync('dist/pages', { recursive: true }); writeFileSync('dist/pages/index.html', html);
if (!process.argv.includes('--dry')) {
  const page = git(['hash-object', '-w', '--no-filters', 'dist/pages/index.html']), empty = git(['hash-object', '-w', '--stdin'], '');
  const tree = git(['mktree'], `100644 blob ${empty}\t.nojekyll\n100644 blob ${page}\tindex.html\n`);
  const old = git(['ls-remote', 'origin', 'refs/heads/gh-pages']).split(/\s/)[0]; if (old) git(['fetch', '-q', 'origin', 'gh-pages']);
  const commit = git(['commit-tree', tree, ...(old ? ['-p', old] : []), '-m', 'Publish the game']);
  git(['push', 'origin', `${commit}:refs/heads/gh-pages`]); console.log('pushed gh-pages', commit);
}
