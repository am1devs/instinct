import test from 'node:test';
import assert from 'node:assert/strict';
import { cpSync, mkdtempSync, readFileSync, rmSync, writeFileSync } from 'node:fs';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL } from 'node:url';
import { execFileSync } from 'node:child_process';

function exercise() {
  const output = document.body.appendChild(document.createElement('output'));
  const get = id => document.getElementById(id);
  const choose = key => {
    get('starter').value = key;
    get('starter').dispatchEvent(new Event('change'));
  };
  try {
    choose('fix');
    if (get('outcome').value) throw Error('Examples must leave evidence to the user.');
    get('outcome').value = ' ';
    get('lesson-form').requestSubmit();
    if (get('lesson-form').hidden) throw Error('Blank evidence accepted.');
    const observation = 'Opening <file> from the phone showed the old image.';
    get('outcome').value = observation;
    get('outcome').dispatchEvent(new Event('input'));
    choose('own');
    if (get('outcome').value) throw Error('Drafts mixed.');
    choose('fix');
    get('lesson-form').requestSubmit();
    const note = get('note');
    if (get('ready').hidden || !note.textContent.includes(observation) || note.children.length)
      throw Error('Portable lesson did not preserve the observation as text.');
    get('edit').click();
    if (get('outcome').value !== observation) throw Error('Editing discarded the lesson.');
    output.id = 'verified-studio';
  } catch (err) {
    output.id = 'failed-studio';
    output.textContent = String(err);
  }
}

test('lesson studio requires observations and preserves separate editable drafts', () => {
  const dir = mkdtempSync(join(tmpdir(), 'instinct-studio-'));
  try {
    const page = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8');
    cpSync(new URL('../docs/assets/', import.meta.url), join(dir, 'assets'), { recursive: true });
    const fixture = join(dir, 'index.html');
    writeFileSync(fixture, page.replace('</body>', '<script>window.addEventListener("DOMContentLoaded", ' + exercise.toString() + ')</script></body>'));
    const dom = execFileSync(process.env.CHROMIUM || 'google-chrome', [
      '--headless', '--disable-gpu', '--disable-background-networking', '--disable-dev-shm-usage',
      '--user-data-dir=' + join(dir, 'profile'), '--dump-dom', pathToFileURL(fixture).href
    ], { encoding: 'utf8', timeout: 30000, maxBuffer: 1024 * 1024, stdio: ['ignore', 'pipe', 'pipe'] });
    assert.ok(dom.includes('<output id="verified-studio">'), dom.match(/<output id="failed-studio">([^<]*)/)?.[1] || 'studio test did not finish');
  } finally {
    rmSync(dir, { recursive: true, force: true });
  }
});
