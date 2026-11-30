// Keep links shared before the studio launch working on both public hosts.
const replayHashes = new Set(['#repeat', '#scope', '#loop', '#start', '#challenge', '#proof', '#build-helix']);
function followReplayLink() {
  if (replayHashes.has(location.hash)) {
    const replay = new URL('./replay/', location.href);
    replay.search = location.search;
    replay.hash = location.hash;
    location.replace(replay);
  }
}
followReplayLink();
window.addEventListener('hashchange', followReplayLink);

const byId = id => document.getElementById(id);
const fields = ['cue', 'move', 'outcome', 'boundary'];
const starters = {
  own: ['', '', '', ''],
  copy: ['When I request a small edit to approved copy.', 'Change the requested text and keep the rest of the copy intact.', '', 'If I ask for a larger rewrite, revisit the whole passage.'],
  fix: ['When the same fix has failed twice.', 'Check the result where the user encounters it, then choose the next repair.', '', 'If the visible result has changed, investigate what is still wrong.'],
  handoff: ['When I ask for a short client handoff.', 'Name the next action and who owns it.', '', 'If the client asks for background, include the context they need.']
};
// Drafts last only for this tab. Switching examples never destroys what a visitor wrote.
const drafts = new Map();
let active = 'own';
const values = () => fields.map(id => byId(id).value);
function editing() {
  byId('ready').hidden = true;
  byId('lesson-form').hidden = false;
  byId('status').textContent = '';
}
byId('starter').addEventListener('change', event => {
  drafts.set(active, values());
  active = event.target.value;
  const template = drafts.get(active) || starters[active];
  fields.forEach((id, index) => {
    byId(id).value = template[index];
    byId(id).setCustomValidity('');
  });
  editing();
});
for (const id of fields) {
  byId(id).addEventListener('input', event => event.target.setCustomValidity(''));
}

byId('lesson-form').addEventListener('submit', event => {
  event.preventDefault();
  const [cue, move, outcome, boundary] = values().map(value => value.trim());
  for (const field of fields.slice(0, 3).map(byId)) {
    if (!field.value.trim()) {
      field.setCustomValidity('Add a few words before making your lesson.');
      field.reportValidity();
      return;
    }
  }
  const parts = ['# Instinct lesson', 'When this comes up\n' + cue, 'First move\n' + move,
    'What happened last time\n' + outcome];
  if (boundary) parts.push('Change course when\n' + boundary);
  parts.push('Check whether this situation fits before acting. Verify the result before relying on this lesson again.');
  byId('note').textContent = parts.join('\n\n');
  byId('lesson-form').hidden = true;
  byId('ready').hidden = false;
  byId('ready-title').focus();
});
byId('edit').addEventListener('click', () => {
  editing();
  byId('cue').focus();
});
byId('copy').addEventListener('click', async () => {
  try {
    await navigator.clipboard.writeText(byId('note').textContent);
    byId('status').textContent = 'Copied. Paste the lesson before your next request.';
  } catch {
    const range = document.createRange();
    range.selectNodeContents(byId('note'));
    const selection = window.getSelection();
    selection.removeAllRanges();
    selection.addRange(range);
    byId('status').textContent = 'The lesson is selected. Use your device’s Copy action, or download the file.';
  }
});
byId('download').addEventListener('click', () => {
  const blob = new Blob([byId('note').textContent + '\n'], {type:'text/markdown;charset=utf-8'});
  const url = URL.createObjectURL(blob);
  const link = Object.assign(document.createElement('a'), { href:url, download:'instinct-lesson.md' });
  document.body.append(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 3000);
  byId('status').textContent = 'Save instinct-lesson.md and bring it into the next chat.';
});
