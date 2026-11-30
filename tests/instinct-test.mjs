import assert from 'node:assert/strict';
import {execFileSync} from 'node:child_process';
import {mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import test from 'node:test';

const read = path => readFileSync(new URL(path, import.meta.url), 'utf8');
const html = read('../docs/test/index.html');
const rounds = JSON.parse(html.match(/<script id="rounds" type="application\/json">([\s\S]*?)<\/script>/)[1]);

function recorded(harness, arm, task) {
  const tsv = read('../bench/first-use/' + harness + '-' + arm + '.tsv').trimEnd().split('\n');
  const columns = tsv.shift().split('\t');
  const row = tsv.find(line => line.split('\t')[0] === task).split('\t');
  return Object.fromEntries(columns.map((key, i) => [key, row[i]]));
}

test('each outcome corresponds to the retained agent runs', () => {
  const [badge, copy, update] = rounds;
  assert.equal(rounds.length, 3);
  const trials = JSON.parse(read('../bench/relay/results/runs.json'));
  const arm = name => trials.runs.find(run => run.arm === name && run.task === 'new-event');
  assert.equal(badge.empty, read('../bench/relay/results/' + arm('empty').output).trim());
  assert.equal(badge.outcome, 'taught');
  assert.ok(arm('live').calls.some(call => call.matched_id === trials.banked_id));
  assert.equal(Object.keys(JSON.parse(read('../bench/relay/expected.json'))['new-event']).length, 4);
  // CI also runs the independent badge grader against the saved sheet.
  for (const [round, harness, id] of [[copy, 'codex', 'scope'], [update, 'claude', 'repeat']]) {
    const base = recorded(harness, 'base', id), live = recorded(harness, 'live', id);
    const key = { 'pass/pass':'both', 'wrong/wrong':'neither', 'wrong/pass':'taught', 'pass/wrong':'empty' };
    assert.equal(round.outcome, key[base.grade + '/' + live.grade]);
    assert.equal(round.taught, live.answer);
    if (round === copy) assert.equal(round.empty, base.answer);
  }
  const png = readFileSync(new URL('../docs/test/card.png', import.meta.url));
  assert.equal(png.toString('hex', 0, 8), '89504e470d0a1a0a');
  assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [1200, 630]);
});

async function exercise() {
  const get = id => document.getElementById(id);
  const check = (ok, note) => { if (!ok) throw Error(note); };
  const result = document.createElement('output');
  document.body.append(result);
  try {
    let invitation;
    Object.defineProperty(navigator, 'clipboard', {configurable:true,value:{writeText:async text=>{invitation=text;}}});
    Object.defineProperty(navigator, 'share', {configurable:true,value:undefined});
    const correct = ['taught','both','neither'];
    for (const [answers, score] of [[correct,3],[['empty','empty','empty'],0]]) {
      for (const [i, choice] of answers.entries()) {
        check(get('progress').textContent === 'Round '+(i+1)+' of 3', 'round number');
        const button = document.querySelector('button[value="'+choice+'"]');
        button.click(); button.click();
        check(!get('reveal').hidden && get('prediction').hidden, 'one reveal per question');
        check(get('feedback').textContent === (choice === correct[i] ? 'You called it.' : 'Here’s what happened.'), 'judgment');
        get('next').click();
      }
      check(!get('finish').hidden && get('score').textContent.startsWith(score+' / 3'), 'final score');
      get('share').click(); await Promise.resolve();
      const url = 'https://koscak-labs.github.io/instinct/test/';
      check(invitation.includes(score+'/3') && invitation.endsWith(url), 'clipboard invite');
      check(!invitation.includes('badge') && !invitation.includes('typo'), 'spoiler-free');
      Object.defineProperty(navigator,'share',{configurable:true,value:async data=>{invitation=data;}});
      get('share').click(); await Promise.resolve();
      check(invitation.url === url && invitation.text.includes(score+'/3'), 'native invite');
      Object.defineProperty(navigator,'share',{configurable:true,value:undefined});
      if (score === 0) {
        Object.defineProperty(navigator,'clipboard',{value:undefined});
        get('share').click(); await Promise.resolve();
        check(!get('manual').hidden && get('manual').value.endsWith(url), 'manual copy');
      }
      get('restart').click();
      check(get('manual').hidden && get('manual').value === '' && !get('play').hidden, 'fresh challenge');
    }
    result.id = 'passed-predictions';
  } catch (err) { result.id='failed-predictions'; result.textContent=err.message; }
}

test('a new player can finish, share a clean invite, and replay offline', () => {
  const dir=mkdtempSync(join(tmpdir(),'instinct-test-'));
  try {
    const page=join(dir,'test.html');
    writeFileSync(page,html.replace('</body>','<script>('+exercise.toString()+')()</script></body>'));
    const output=execFileSync(process.env.CHROMIUM || 'google-chrome',[
      '--headless','--disable-gpu','--disable-background-networking','--disable-dev-shm-usage','--no-first-run',
      '--user-data-dir='+join(dir,'profile'),'--dump-dom',pathToFileURL(page).href,
    ],{encoding:'utf8',timeout:45000,maxBuffer:1024*1024,stdio:['ignore','pipe','pipe']});
    assert.ok(output.includes('<output id="passed-predictions">'),output.match(/<output id="failed-predictions">([^<]*)/)?.[1] || 'game did not finish');
  } finally {rmSync(dir,{recursive:true,force:true});}
});
