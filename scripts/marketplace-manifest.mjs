// Rewrites package.json in place for the VS Code Marketplace package only.
//
// The Marketplace rejects publishes whose metadata contains words it has
// blocked for spam ("Your extension has suspicious content", v0.26.0 to
// v0.30.0). Support confirmed on 2026-12-14 that it is a word list, but not
// which words. So the Marketplace build gets a plain description and keyword
// list with no third-party product names and no words common in crypto or
// download spam ("token", "money", "free", "download"), and drops the dev-only
// npm scripts that run shell scripts. The Open VSX package is unchanged.
//
// publish.yml runs this, packages, then restores package.json with git.
import { readFileSync, writeFileSync } from 'node:fs';

const path = new URL('../package.json', import.meta.url);
const pkg = JSON.parse(readFileSync(path, 'utf8'));

pkg.description =
  'Shows what each AI coding session costs: a live total in the status bar and a ' +
  'step-by-step breakdown of every request, with what would have been cheaper. ' +
  'Computed on your machine.';
pkg.keywords = ['ai', 'cost', 'prompt caching', 'observability', 'memory'];

// Settings text: same idea. The Cursor-only setting goes, since its module
// isn't in this package (see publish.yml).
const props = pkg.contributes?.configuration?.properties ?? {};
delete props['promptconduit.cursorTabs.enabled'];
const plain = (s) =>
  s.replace(/realtime token-cost/g, 'live cost').replace(/Claude Code sessions/g, 'agent sessions');
for (const prop of Object.values(props)) {
  if (prop.description) prop.description = plain(prop.description);
  if (prop.enumDescriptions) prop.enumDescriptions = prop.enumDescriptions.map(plain);
}

const keep = new Set(['vscode:prepublish', 'compile']);
for (const name of Object.keys(pkg.scripts ?? {})) {
  if (!keep.has(name)) delete pkg.scripts[name];
}

writeFileSync(path, JSON.stringify(pkg, null, 2) + '\n');
console.log('package.json rewritten for the Marketplace:', pkg.description);
