import assert from 'node:assert/strict';
import test from 'node:test';
import {projects} from '../src/data/projects.ts';

test('Aura and OpenClaw are no longer listed', () => {
 assert.equal(projects.find(project => project.slug === 'aura'), undefined);
 assert.equal(projects.find(project => project.slug === 'openclaw'), undefined);
});
