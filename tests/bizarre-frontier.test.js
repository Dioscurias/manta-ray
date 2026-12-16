import test from 'node:test';
import assert from 'node:assert/strict';
import {existsSync} from 'node:fs';
import {projectRoutes, resolveRoute} from '../src/lab/project-model.js';
import {renderPage} from '../src/lab/pages.js';

test('Bizarre Frontier has a project listing and same-origin game', () => {
 const projectPath = '/projects/bizarre-frontier';
 assert.ok(projectRoutes().includes(projectPath));
 assert.match(renderPage('/projects'), /Bizarre Frontier/);
 assert.equal(resolveRoute(projectPath).project.link, '/games/bizarre-frontier/index.html?mission=ledger');
 for (const file of ['index.html', 'racing/sim.mjs', 'assets/CREDITS.md']) {
  assert.ok(existsSync(new URL('../public/games/bizarre-frontier/' + file, import.meta.url)), file);
 }
});
