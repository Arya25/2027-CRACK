// ---------- State & persistence ----------
const INTERVALS = [1, 3, 7, 21, 60]; // days
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d, n) => { const t = new Date(d + 'T00:00:00'); t.setDate(t.getDate() + n); return t.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);

const SEED = { problems: [], drills: [], patterns: [], design: [], journal: [] };

let state = null;
let remote = true;

async function load() {
  try {
    const r = await fetch('/api/data');
    if (!r.ok) throw 0;
    state = await r.json();
  } catch { remote = false; state = JSON.parse(localStorage.getItem('prep') || 'null'); }
  if (!state) { state = SEED; await save(); }
  state.drills ||= []; state.journal ||= [];
}
let saveTimer;
function save() {
  clearTimeout(saveTimer);
  return new Promise(res => {
    saveTimer = setTimeout(async () => {
      try {
        if (remote) await fetch('/api/data', { method: 'PUT', body: JSON.stringify(state) });
        else localStorage.setItem('prep', JSON.stringify(state));
        $('#status').textContent = (remote ? 'Saved to data/prep.json ' : 'Saved in browser only ') + new Date().toLocaleTimeString();
      } catch { $('#status').textContent = 'Save failed'; }
      res();
    }, 250);
  });
}

// ---------- Journal ----------
function log(type, text, extra = {}) {
  state.journal.push({ id: uid(), ts: new Date().toISOString(), date: today(), type, text, ...extra });
}
const ICON = { problem: '🧩', review: '🔁', drill: '🏗️', pattern: '📌', design: '🧱', study: '📖', practice: '⌨️', note: '📝', other: '✨' };

// ---------- Spaced repetition ----------
function review(p, result) {
  if (result === 'fail') p.stage = 0;
  else if (result === 'good') p.stage = Math.min(p.stage + 1, INTERVALS.length - 1);
  // 'hard' keeps stage
  p.due = addDays(today(), INTERVALS[p.stage]);
  p.history.push({ date: today(), result });
  log('review', `Reviewed “${p.title}” — ${{ fail: 'failed', hard: 'hard/slow', good: 'clean' }[result]} (next in ${INTERVALS[p.stage]}d)`);
  save(); render();
}
const dueList = () => state.problems.filter(p => p.due <= today()).sort((a, b) => a.due.localeCompare(b.due));

// ---------- Views ----------
let tab = 'journal';
const view = $('#view');
$('#tabs').onclick = e => {
  if (e.target.dataset.tab) { tab = e.target.dataset.tab; document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b === e.target)); render(); }
};
function render() { ({ journal: vJournal, today: vToday, problems: vProblems, patterns: vPatterns, design: vDesign, share: vShare })[tab](); }

function patternOptions(sel) {
  return state.patterns.map(p => `<option ${p.name === sel ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
}

function vJournal() {
  const asc = localStorage.getItem('jorder') === 'asc';
  const days = {};
  state.journal.forEach(j => (days[j.date] ||= []).push(j));
  const keys = Object.keys(days).sort(); if (!asc) keys.reverse();
  view.innerHTML = `
    <h2>What did I work on?</h2>
    <form id="jf" class="card">
      <div class="row"><select name="type"><option value="study">📖 Studied</option><option value="practice">⌨️ Practiced</option><option value="design">🧱 System design</option><option value="note">📝 Note / reflection</option><option value="other">✨ Other</option></select>
      <input class="grow" name="text" placeholder="e.g. Watched NeetCode sliding window videos; got stuck on window shrink condition" required>
      <input name="mins" type="number" min="0" placeholder="min" style="width:70px"><button class="b">Add</button></div>
      <div class="mut" style="margin-top:6px">Solved a problem? Log it in the <b>Problems</b> tab — it lands here automatically and gets scheduled for review.</div>
    </form>
    <div class="row"><h2 style="margin-right:auto">Journal (${state.journal.length})</h2>
      <button class="b ghost" id="ord">${asc ? 'Oldest first ↑' : 'Newest first ↓'}</button></div>
    ${keys.length ? keys.map(k => {
      const items = days[k].slice().sort((a, b) => a.ts.localeCompare(b.ts));
      const mins = items.reduce((n, j) => n + (+j.mins || 0), 0);
      return `<div class="card"><div class="row"><b>${new Date(k + 'T00:00:00').toLocaleDateString(undefined, { weekday: 'long', month: 'long', day: 'numeric' })}</b>
        <span class="tag">${items.length} entries</span>${mins ? `<span class="tag">${mins} min logged</span>` : ''}</div>
        ${items.map(j => `<div style="margin-top:8px"><span class="mut">${new Date(j.ts).toLocaleTimeString([], { hour: '2-digit', minute: '2-digit' })}</span>
          ${ICON[j.type] || '•'} ${j.url ? `<a style="color:var(--ac)" target="_blank" href="${esc(j.url)}">${esc(j.text)}</a>` : esc(j.text)}${j.mins ? ` <span class="tag">${esc(j.mins)} min</span>` : ''}
          <a href="#" class="mut" data-jdel="${j.id}" style="font-size:12px">✕</a></div>`).join('')}</div>`;
    }).join('') : '<div class="card mut">Nothing yet. Tell me what you did today and it starts here.</div>'}`;
  $('#jf').onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); log(d.type, d.text, d.mins ? { mins: d.mins } : {}); save(); render(); };
  $('#ord').onclick = () => { localStorage.setItem('jorder', asc ? 'desc' : 'asc'); render(); };
  view.querySelectorAll('[data-jdel]').forEach(a => a.onclick = e => { e.preventDefault(); state.journal = state.journal.filter(j => j.id !== a.dataset.jdel); save(); render(); });
}

function vToday() {
  const due = dueList();
  const upcoming = state.problems.filter(p => p.due > today()).sort((a, b) => a.due.localeCompare(b.due)).slice(0, 5);
  view.innerHTML = `
    <h2>Due for review (${due.length})</h2>
    <p class="mut">Rule: re-solve from a <b>blank editor</b> first, then rate honestly. Cover the notes until you've tried.</p>
    ${due.length ? due.map(p => `
      <div class="card">
        <div class="row"><b>${p.url ? `<a style="color:var(--ac)" target="_blank" href="${esc(p.url)}">${esc(p.title)}</a>` : esc(p.title)}</b>
          <span class="tag">${esc(p.pattern)}</span><span class="tag">${esc(p.difficulty)}</span>
          <span class="due">due ${esc(p.due)}</span></div>
        <details><summary>Show my notes</summary>
          <p><b>Trigger:</b> ${esc(p.trigger)}</p><p><b>Invariant:</b> ${esc(p.invariant)}</p><p><b>Gotcha:</b> ${esc(p.gotcha)}</p></details>
        <div class="row" style="margin-top:8px">
          <button class="b bad" data-r="fail" data-id="${p.id}">Failed</button>
          <button class="b warn" data-r="hard" data-id="${p.id}">Hard / slow</button>
          <button class="b ok" data-r="good" data-id="${p.id}">Clean</button></div>
      </div>`).join('') : '<div class="card mut">Nothing due. Learn something new or do a mixed drill.</div>'}
    <h2>Coming up</h2>
    ${upcoming.map(p => `<div class="mut">${esc(p.due)} — ${esc(p.title)} <span class="tag">${esc(p.pattern)}</span></div>`).join('') || '<span class="mut">None yet.</span>'}
    <h2>Random pattern-recognition drill</h2>
    <div id="drill"></div><button class="b ghost" id="newDrill">Pick a random pattern</button>`;
  view.querySelectorAll('[data-r]').forEach(b => b.onclick = () => review(state.problems.find(p => p.id === b.dataset.id), b.dataset.r));
  $('#newDrill').onclick = () => {
    if (!state.patterns.length) { $('#drill').innerHTML = '<div class="card mut">No patterns yet.</div>'; return; }
    const p = state.patterns[Math.floor(Math.random() * state.patterns.length)];
    $('#drill').innerHTML = `<div class="card"><p>Without looking: what <b>trigger words</b> signal <b>${esc(p.name)}</b>, and what's the core invariant?</p>
      <p class="hidden" onclick="this.classList.remove('hidden')"><b>Trigger:</b> ${esc(p.trigger)}<br><b>Invariant:</b> ${esc(p.invariant)}</p></div>`;
  };
}

function vProblems() {
  view.innerHTML = `
    <h2>Log a problem</h2>
    <form id="f" class="card">
      <div class="row">
        <input class="grow" name="title" placeholder="Title (e.g. Longest Substring Without Repeating)" required>
        <input class="grow" name="url" placeholder="URL (optional)">
        <input name="pattern" list="pl" placeholder="Pattern (e.g. Sliding Window)" required><datalist id="pl">${state.patterns.map(p => `<option value="${esc(p.name)}">`).join('')}</datalist>
        <select name="difficulty"><option>Easy</option><option selected>Medium</option><option>Hard</option></select>
      </div>
      <label>Trigger — what in the prompt signaled the pattern?</label><textarea name="trigger"></textarea>
      <label>Core invariant — the one idea that makes it work</label><textarea name="invariant"></textarea>
      <label>Gotcha — the bug/edge case I hit</label><textarea name="gotcha"></textarea>
      <div class="row" style="margin-top:8px"><label style="margin:0"><input type="checkbox" name="clean"> I solved it cleanly without hints (starts review at 3 days instead of 1)</label>
      <button class="b" style="margin-left:auto">Add &amp; schedule</button></div>
    </form>
    <h2>All problems (${state.problems.length})</h2>
    ${state.problems.slice().reverse().map(p => `
      <div class="card"><div class="row"><b>${esc(p.title)}</b><span class="tag">${esc(p.pattern)}</span><span class="tag">${esc(p.difficulty)}</span>
        <span class="mut">reviews: ${p.history.length} · next: ${esc(p.due)}</span>
        <button class="b ghost" style="margin-left:auto" data-del="${p.id}">Delete</button></div>
        <div class="mut">${esc(p.trigger)}</div></div>`).join('')}`;
  $('#f').onsubmit = e => {
    e.preventDefault();
    const d = Object.fromEntries(new FormData(e.target));
    const stage = d.clean ? 1 : 0;
    d.pattern = d.pattern.trim();
    if (!state.patterns.some(x => x.name.toLowerCase() === d.pattern.toLowerCase())) {
      state.patterns.push({ id: uid(), name: d.pattern, trigger: d.trigger, invariant: d.invariant, template: '', gotchas: d.gotcha });
      log('pattern', `Started pattern “${d.pattern}” in my cheat sheet`);
    } else d.pattern = state.patterns.find(x => x.name.toLowerCase() === d.pattern.toLowerCase()).name;
    log('problem', `${d.clean ? 'Solved cleanly' : 'Worked on'} “${d.title}” (${d.difficulty}, ${d.pattern})` + (d.trigger ? ` — trigger: ${d.trigger}` : ''), { url: d.url });
    state.problems.push({ id: uid(), title: d.title, url: d.url, pattern: d.pattern, difficulty: d.difficulty, trigger: d.trigger, invariant: d.invariant, gotcha: d.gotcha, added: today(), stage, due: addDays(today(), INTERVALS[stage]), history: [{ date: today(), result: d.clean ? 'good' : 'fail' }] });
    save(); render();
  };
  view.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (confirm('Delete?')) { state.problems = state.problems.filter(p => p.id !== b.dataset.del); save(); render(); } });
}

function vPatterns() {
  view.innerHTML = `<h2>Pattern → Trigger cheat sheet</h2>
    <p class="mut">Edit freely; it autosaves. Add your own code template once you've truly understood it.</p>
    ${state.patterns.length ? '' : '<div class="card mut">Empty for now — patterns appear here as you log problems, or add one below.</div>'}
    ${state.patterns.map(p => {
      const n = state.problems.filter(x => x.pattern === p.name).length;
      return `<div class="card"><details><summary>${esc(p.name)} <span class="tag">${n} problems</span></summary>
        <label>Trigger words / signals</label><textarea data-f="trigger" data-id="${p.id}">${esc(p.trigger)}</textarea>
        <label>Core invariant</label><textarea data-f="invariant" data-id="${p.id}">${esc(p.invariant)}</textarea>
        <label>My template / skeleton (pseudo-code)</label><textarea data-f="template" data-id="${p.id}">${esc(p.template)}</textarea>
        <label>Gotchas</label><textarea data-f="gotchas" data-id="${p.id}">${esc(p.gotchas)}</textarea>
      </details></div>`;
    }).join('')}
    <div class="row"><input id="np" placeholder="New pattern name"><button class="b" id="addP">Add pattern</button></div>`;
  bindFields(state.patterns);
  $('#addP').onclick = () => { const v = $('#np').value.trim(); if (v) { state.patterns.push({ id: uid(), name: v, trigger: '', invariant: '', template: '', gotchas: '' }); log('pattern', `Started pattern “${v}”`); save(); render(); } };
}

function vDesign() {
  view.innerHTML = `<h2>System design building blocks</h2>
    <p class="mut">Learn: bottleneck → primitive → trade-off. Rate your confidence (1–5) and drill the lowest.</p>
    ${state.design.length ? '' : '<div class="card mut">Empty for now — add building blocks as you learn them.</div>'}
    ${state.design.map(d => `<div class="card"><details><summary>${esc(d.name)} <span class="tag">confidence ${d.confidence}/5</span></summary>
      <label>Bottleneck that triggers it</label><textarea data-f="bottleneck" data-id="${d.id}">${esc(d.bottleneck)}</textarea>
      <label>Solution / mechanisms</label><textarea data-f="solution" data-id="${d.id}">${esc(d.solution)}</textarea>
      <label>Trade-offs / failure modes</label><textarea data-f="tradeoffs" data-id="${d.id}">${esc(d.tradeoffs)}</textarea>
      <label>Confidence</label><select data-conf="${d.id}">${[1, 2, 3, 4, 5].map(n => `<option ${n === d.confidence ? 'selected' : ''}>${n}</option>`).join('')}</select>
    </details></div>`).join('')}
    <div class="row"><input id="nd" placeholder="New building block"><button class="b" id="addD">Add</button></div>
    <h2>15-minute blank-page drills</h2>
    <form id="df" class="card"><div class="row"><input class="grow" name="system" placeholder="System (e.g. URL shortener, rate limiter, chat)" required>
      <select name="score"><option value="1">1 – lost</option><option value="2">2</option><option value="3" selected>3 – ok</option><option value="4">4</option><option value="5">5 – crisp</option></select></div>
      <label>What broke when I scaled it 10x? What trade-offs did I name? What did I forget?</label><textarea name="notes"></textarea>
      <button class="b" style="margin-top:8px">Log drill</button></form>
    ${state.drills.slice().reverse().map(d => `<div class="card"><b>${esc(d.system)}</b> <span class="tag">${esc(d.score)}/5</span> <span class="mut">${esc(d.date)}</span><div class="mut">${esc(d.notes)}</div></div>`).join('')}`;
  bindFields(state.design);
  view.querySelectorAll('[data-conf]').forEach(s => s.onchange = () => { state.design.find(d => d.id === s.dataset.conf).confidence = +s.value; save(); render(); });
  $('#addD').onclick = () => { const v = $('#nd').value.trim(); if (v) { state.design.push({ id: uid(), name: v, bottleneck: '', solution: '', tradeoffs: '', confidence: 1 }); log('design', `Started system design block “${v}”`); save(); render(); } };
  $('#df').onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); state.drills.push({ ...d, date: today() }); log('drill', `System design drill: ${d.system} (${d.score}/5)` + (d.notes ? ` — ${d.notes}` : '')); save(); render(); };
}

function bindFields(list) {
  view.querySelectorAll('textarea[data-f]').forEach(t => t.oninput = () => { list.find(x => x.id === t.dataset.id)[t.dataset.f] = t.value; save(); });
}

function summary() {
  const ps = state.problems, byPat = {};
  ps.forEach(p => { (byPat[p.pattern] ||= []).push(p); });
  const fails = ps.filter(p => p.history.filter(h => h.result === 'fail').length >= 2);
  const lines = [
    `# Prep snapshot — ${today()}`,
    `Problems logged: ${ps.length} | Due now: ${dueList().length} | Drills: ${state.drills.length}`,
    '', '## Problems by pattern',
    ...state.patterns.map(p => `- ${p.name}: ${(byPat[p.name] || []).length}`),
    '', '## Weak spots (failed 2+ times)', ...(fails.map(p => `- ${p.title} (${p.pattern})`).length ? fails.map(p => `- ${p.title} (${p.pattern})`) : ['- none yet']),
    '', '## Lowest-confidence design blocks',
    ...state.design.slice().sort((a, b) => a.confidence - b.confidence).slice(0, 5).map(d => `- ${d.name} (${d.confidence}/5)`),
    '', '## Recent drills', ...state.drills.slice(-5).map(d => `- ${d.date} ${d.system} ${d.score}/5: ${d.notes}`),
    '', '## Recent journal', ...state.journal.slice(-10).map(j => `- ${j.date} ${j.text}`),
    '', '## Prompt for the AI interviewer',
    'Read data/prep.json. Act as an FDE interviewer. Pick 3 patterns or design blocks where I am weakest or overdue, ask me one question at a time, wait for my answer, then grade my communication, correctness and trade-offs. Finish with what to review next.'
  ];
  return lines.join('\n');
}

function vShare() {
  view.innerHTML = `<h2>Share with your AI interviewer</h2>
    <p>Your full data lives in <code>data/prep.json</code>. Commit and push it, then tell me: <i>"Read data/prep.json and interview me."</i></p>
    <div class="row"><button class="b" id="copy">Copy snapshot</button>
    <button class="b ghost" id="exp">Download JSON</button>
    <label class="b ghost" style="margin:0;cursor:pointer">Import JSON<input type="file" id="imp" hidden accept=".json"></label></div>
    <h2>Snapshot</h2><pre id="snap">${esc(summary())}</pre>`;
  $('#copy').onclick = () => navigator.clipboard.writeText(summary());
  $('#exp').onclick = () => { const a = document.createElement('a'); a.href = URL.createObjectURL(new Blob([JSON.stringify(state, null, 2)], { type: 'application/json' })); a.download = 'prep.json'; a.click(); };
  $('#imp').onchange = async e => { state = JSON.parse(await e.target.files[0].text()); await save(); render(); };
}

load().then(render);
