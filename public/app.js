// ---------- State & persistence ----------
const INTERVALS = [1, 3, 7, 21, 60]; // days
const $ = (s, el = document) => el.querySelector(s);
const esc = s => String(s ?? '').replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
const uid = () => Math.random().toString(36).slice(2, 9);
const today = () => new Date().toISOString().slice(0, 10);
const addDays = (d, n) => { const t = new Date(d + 'T00:00:00'); t.setDate(t.getDate() + n); return t.toISOString().slice(0, 10); };
const daysBetween = (a, b) => Math.round((new Date(b) - new Date(a)) / 864e5);

const SEED = {
  problems: [],
  drills: [],
  patterns: [
    ['Two Pointers', 'Sorted array / pair or triplet sums / palindrome / in-place partition', 'Moving a pointer from the correct side can only improve (or never skip) the answer.'],
    ['Sliding Window', 'Contiguous subarray/substring + "longest/shortest/at most K"', 'Window is valid or invalid monotonically: expand right, shrink left while invalid.'],
    ['Binary Search (incl. on answer)', 'Sorted input, or "minimum X such that feasible(X)"', 'Predicate is monotonic: F F F T T T. Find the boundary.'],
    ['Stack / Monotonic Stack', 'Next greater/smaller element, matching brackets, histogram', 'Stack keeps candidates in sorted order; pop when the new element resolves them.'],
    ['Hash Map / Prefix Sum', 'Subarray sum equals K, counting pairs, anagram groups', 'prefix[j]-prefix[i]=K → store seen prefixes in a map.'],
    ['Linked List (fast/slow, reverse)', 'Cycle, middle, kth from end, reorder', 'Fast/slow gap encodes position; reversing is just 3 pointers.'],
    ['Trees: DFS / BFS', 'Depth, paths, LCA, level order, serialize', 'Define what each subtree returns; combine at the node. BFS for levels.'],
    ['Heap / Top-K', 'Kth largest, merge K lists, streaming median, scheduling', 'Heap of size K keeps the K best; two heaps split a median.'],
    ['Backtracking', 'All combinations/permutations/subsets, constraint search', 'Choose → explore → un-choose; prune early.'],
    ['Graphs: BFS/DFS/Topo/Union-Find', 'Islands, shortest path (unweighted), prerequisites, connectivity', 'Visited set prevents cycles; topo sort = indegree queue; DSU for dynamic connectivity.'],
    ['Intervals', 'Merge, insert, meeting rooms, overlap counts', 'Sort by start; compare with last end. Sweep line for counts.'],
    ['Dynamic Programming', 'Count ways / min-max / optimal choice with overlapping subproblems', 'State = what you must know to decide the rest. Write recurrence, then base case, then order.'],
    ['Greedy', 'Local choice provably safe (jump game, intervals, gas station)', 'Exchange argument: the local best never hurts the global result.'],
    ['Tries', 'Prefix search, autocomplete, word dictionary', 'Share prefixes; each node = a char choice.'],
    ['Bit Manipulation', 'Single number, counting bits, subsets via mask', 'XOR cancels pairs; n&(n-1) clears lowest set bit.']
  ].map(([name, trigger, invariant]) => ({ id: uid(), name, trigger, invariant, template: '', gotchas: '' })),
  design: [
    ['Caching', 'High read load / slow DB', 'Cache-aside, TTL, write-through; read replicas', 'Invalidation, stampede, stale reads'],
    ['Message Queue / Async', 'Write spikes, slow downstream work', 'Queue + workers, backpressure, DLQ', 'Ordering, at-least-once → idempotency'],
    ['Sharding / Partitioning', 'Single DB capacity limit', 'Hash/range shard keys, consistent hashing', 'Hot keys, resharding, cross-shard queries'],
    ['Replication', 'Availability + read scale', 'Leader/follower, quorum', 'Replication lag, failover, consistency'],
    ['Rate Limiting', 'Abuse / fairness / protect backend', 'Token bucket, sliding window, per-key counters in Redis', 'Distributed counters, burst policy'],
    ['Idempotency & Retries', 'Duplicate requests, flaky networks', 'Idempotency keys, exponential backoff + jitter', 'Retry storms, exactly-once illusions'],
    ['Load Balancing', 'Horizontal scale / HA', 'L4 vs L7, round robin, least conn, health checks', 'Sticky sessions, thundering herd'],
    ['CDN / Blob Storage', 'Static/large media delivery', 'Object store + CDN, signed URLs', 'Cache invalidation, cost'],
    ['Search / Indexing', 'Full-text or complex queries', 'Inverted index (Elasticsearch), async indexing', 'Index lag, reindexing'],
    ['Consistency Choices (CAP)', 'Partition tolerance trade-offs', 'Strong vs eventual; CRDTs, sagas for workflows', 'Explaining the trade-off per use case']
  ].map(([name, bottleneck, solution, tradeoffs]) => ({ id: uid(), name, bottleneck, solution, tradeoffs, confidence: 1 }))
};

let state = null;
let remote = true;

async function load() {
  try {
    const r = await fetch('/api/data');
    if (!r.ok) throw 0;
    state = await r.json();
  } catch { remote = false; state = JSON.parse(localStorage.getItem('prep') || 'null'); }
  if (!state) { state = SEED; await save(); }
  state.drills ||= [];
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

// ---------- Spaced repetition ----------
function review(p, result) {
  if (result === 'fail') p.stage = 0;
  else if (result === 'good') p.stage = Math.min(p.stage + 1, INTERVALS.length - 1);
  // 'hard' keeps stage
  p.due = addDays(today(), INTERVALS[p.stage]);
  p.history.push({ date: today(), result });
  save(); render();
}
const dueList = () => state.problems.filter(p => p.due <= today()).sort((a, b) => a.due.localeCompare(b.due));

// ---------- Views ----------
let tab = 'today';
const view = $('#view');
$('#tabs').onclick = e => {
  if (e.target.dataset.tab) { tab = e.target.dataset.tab; document.querySelectorAll('#tabs button').forEach(b => b.classList.toggle('active', b === e.target)); render(); }
};
function render() { ({ today: vToday, problems: vProblems, patterns: vPatterns, design: vDesign, share: vShare })[tab](); }

function patternOptions(sel) {
  return state.patterns.map(p => `<option ${p.name === sel ? 'selected' : ''}>${esc(p.name)}</option>`).join('');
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
        <select name="pattern">${patternOptions()}</select>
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
    state.problems.push({ id: uid(), title: d.title, url: d.url, pattern: d.pattern, difficulty: d.difficulty, trigger: d.trigger, invariant: d.invariant, gotcha: d.gotcha, added: today(), stage, due: addDays(today(), INTERVALS[stage]), history: [{ date: today(), result: d.clean ? 'good' : 'fail' }] });
    save(); render();
  };
  view.querySelectorAll('[data-del]').forEach(b => b.onclick = () => { if (confirm('Delete?')) { state.problems = state.problems.filter(p => p.id !== b.dataset.del); save(); render(); } });
}

function vPatterns() {
  view.innerHTML = `<h2>Pattern → Trigger cheat sheet</h2>
    <p class="mut">Edit freely; it autosaves. Add your own code template once you've truly understood it.</p>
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
  $('#addP').onclick = () => { const v = $('#np').value.trim(); if (v) { state.patterns.push({ id: uid(), name: v, trigger: '', invariant: '', template: '', gotchas: '' }); save(); render(); } };
}

function vDesign() {
  view.innerHTML = `<h2>System design building blocks</h2>
    <p class="mut">Learn: bottleneck → primitive → trade-off. Rate your confidence (1–5) and drill the lowest.</p>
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
  $('#addD').onclick = () => { const v = $('#nd').value.trim(); if (v) { state.design.push({ id: uid(), name: v, bottleneck: '', solution: '', tradeoffs: '', confidence: 1 }); save(); render(); } };
  $('#df').onsubmit = e => { e.preventDefault(); const d = Object.fromEntries(new FormData(e.target)); state.drills.push({ ...d, date: today() }); save(); render(); };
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
