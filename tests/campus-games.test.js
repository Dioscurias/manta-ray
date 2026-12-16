import test from 'node:test';
import assert from 'node:assert/strict';
import {projects} from '../src/data/projects.ts';

test('retired games are absent from the project index', () => {
  for (const slug of ['metrorace', 'tri-city-racing', 'pcl-pocket-racing', 'turtle-pond']) {
    assert.equal(projects.some(project => project.slug === slug), false);
  }
});
