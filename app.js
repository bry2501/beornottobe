/* The interface: draws the proof, counters, pop-up and help from the analyzer's results. */
(function () {
  'use strict';
  const { TYPES, SAMPLE } = EPrimeContent;
  const { ORDER, CORE } = EPrime;

  const $ = id => document.getElementById(id);
  const src = $('src'), proof = $('proof'), proofWin = $('proofWin');
  const esc = s => String(s).replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const plural = (n, word) => `${n.toLocaleString()} ${word}${n === 1 ? '' : 's'}`;
  const scrollMode = () => (matchMedia('(prefers-reduced-motion: reduce)').matches ? 'auto' : 'smooth');
  const store = (k, v) => { try { localStorage.setItem('ep.' + k, v); } catch (e) { /* storage blocked */ } };
  const load = k => { try { return localStorage.getItem('ep.' + k); } catch (e) { return null; } };

  const state = {
    mode: load('mode') === 'core' ? 'core' : 'strict',
    watch: !!load('watch'),
    hidden: new Set(),
    text: '',
    result: EPrime.analyze(''),
    active: -1, // index into result.hits
    undo: [],
  };
  const inRules = category => (state.mode === 'strict' ? category !== 'watch' : CORE.includes(category));
  const counted = result => result.hits.filter(h => inRules(h.category));

  /* ---------- Checking and drawing ---------- */

  let timer;
  function run() {
    clearTimeout(timer);
    state.text = src.value;
    state.result = EPrime.analyze(state.text, { watch: state.watch });
    state.active = -1;
    store('text', state.text);
    draw();
  }

  function draw() {
    closeNote();
    const { text, result } = state;
    let html = '', last = 0;
    result.hits.forEach((h, i) => {
      if (state.hidden.has(h.category)) return;
      const off = h.category !== 'watch' && !inRules(h.category);
      html += esc(text.slice(last, h.start)) +
        `<mark class="c-${h.category} ${off ? 'off' : h.confidence}" data-i="${i}" tabindex="0" role="button">${esc(h.text)}</mark>`;
      last = h.end;
    });
    proof.innerHTML = html + esc(text.slice(last));

    const bad = counted(result);
    const dirty = new Set(bad.map(h => h.sentence)).size;
    $('sViol').textContent = bad.length.toLocaleString();
    $('sWords').textContent = result.words.toLocaleString();
    // Floor, so 100% always means every sentence.
    $('sClean').textContent = result.sentences ? Math.floor(100 * (result.sentences - dirty) / result.sentences) + '%' : '–';
    $('sViol').classList.toggle('zero', !bad.length);

    for (const chip of $('chips').children) {
      const c = chip.dataset.cat;
      chip.hidden = c === 'watch' && !state.watch;
      chip.classList.toggle('dim', c !== 'watch' && !inRules(c));
      chip.setAttribute('aria-pressed', !state.hidden.has(c));
      chip.lastChild.textContent = result.hits.filter(h => h.category === c).length;
    }
    document.querySelectorAll('[data-mode]').forEach(b => b.setAttribute('aria-pressed', b.dataset.mode === state.mode));
    $('undoBtn').disabled = !state.undo.length;

    const maybe = bad.filter(h => h.confidence === 'maybe').length;
    $('proofStatus').textContent = !result.words ? 'Nothing to check yet'
      : !bad.length ? (state.mode === 'strict' ? 'No form of “to be” found' : 'No identity or predication marks found')
      : `${plural(bad.length, 'violation')} in ${plural(dirty, 'sentence')}` + (maybe ? `; check ${plural(maybe, 'dashed mark')} by eye` : '');
    updatePos();
  }

  const marks = () => [...proof.querySelectorAll('mark:not(.off)')];
  function updatePos() {
    const all = marks();
    $('pos').textContent = `${all.findIndex(m => +m.dataset.i === state.active) + 1} / ${all.length}`;
    $('prevBtn').disabled = $('nextBtn').disabled = !all.length;
  }

  /* ---------- Changing the manuscript, with undo ---------- */

  function setText(text, message) {
    if (src.value !== text) {
      state.undo.push(src.value);
      if (state.undo.length > 50) state.undo.shift();
    }
    src.value = text;
    setStatus(message);
    run();
  }
  function setStatus(message, isError) {
    $('status').textContent = message;
    $('status').classList.toggle('err', !!isError);
  }

  /* ---------- Pop-up ---------- */

  let note = null, noteMark = null, asking = null; // asking: the AI request in progress

  function closeNote(refocus) {
    if (!note) return;
    if (asking) asking.abort();
    asking = null;
    note.remove();
    noteMark.classList.remove('active');
    if (refocus && noteMark.isConnected) noteMark.focus({ preventScroll: true });
    note = noteMark = null;
  }

  function placeNote() {
    const w = proofWin.getBoundingClientRect(), m = noteMark.getClientRects()[0];
    const left = Math.max(8, Math.min(m.left - w.left - 10, w.width - note.offsetWidth - 8));
    const below = m.bottom + 8, above = m.top - note.offsetHeight - 8;
    const top = below + note.offsetHeight > innerHeight && above > Math.max(0, proof.getBoundingClientRect().top) ? above : below; // never over Prev/Next
    note.style.left = left + 'px';
    note.style.top = top - w.top + 'px';
  }

  const CHECK = {
    s: ' Here the ’s could also mean <em>has</em> or show possession; if so, leave it.',
    has: ' Here the ’s could also mean <em>has</em>; if so, leave it.',
    noun: ' Here <em>being</em> looks like a noun, which many E-Prime writers allow.',
  };

  function openNote(mark, focusNote) {
    closeNote();
    const i = +mark.dataset.i, h = state.result.hits[i], type = TYPES[h.category];
    const tag = h.category === 'watch' ? 'Worth a look' : !inRules(h.category) ? 'Allowed in this rule set'
      : h.confidence === 'maybe' ? 'Possible violation' : 'Violation';
    state.active = i;
    mark.classList.add('active');
    noteMark = mark;
    note = document.createElement('div');
    note.className = 'note win c-' + h.category;
    note.tabIndex = -1;
    note.setAttribute('role', 'dialog');
    note.setAttribute('aria-labelledby', 'noteTitle');
    note.innerHTML = `
      <header class="titlebar"><h3 id="noteTitle">${esc(type.name)} <code>${esc(h.text)}</code></h3><button class="btn x" type="button" aria-label="Close">×</button></header>
      <div class="body">
        <p class="tag"><i class="sw"></i>${tag}</p>
        <p>${esc(type.why)}${CHECK[h.reason] || ''}</p>
        <p><b>Try:</b> ${esc(type.fix)}</p>
        <p class="sunken"><s>${esc(type.example[0])}</s><br>${esc(type.example[1])}</p>
        <div class="row">
          ${EPrimeAI.available ? '<button type="button" class="btn" data-do="ai"><b>AI suggestions</b></button>' : ''}
          <button type="button" class="btn" data-do="edit">Rewrite this sentence</button>
          <button type="button" class="btn" data-do="more">More ways to rewrite ↓</button>
        </div>
      </div>`;
    proofWin.appendChild(note);
    note.querySelector('.x').onclick = () => closeNote(true);
    note.querySelector('[data-do=more]').onclick = () => { closeNote(); openHelp(h.category); };
    note.querySelector('[data-do=edit]').onclick = () => openEditor(h);
    if (EPrimeAI.available) note.querySelector('[data-do=ai]').onclick = e => { e.stopPropagation(); openEditor(h); askAI(h); }; // stop: the editor's own handler would ask twice
    placeNote();
    if (focusNote) note.focus({ preventScroll: true });
    updatePos();
  }

  function openEditor(h) {
    const range = state.result.ranges[h.sentence], original = state.text.slice(range.start, range.end);
    const drafts = EPrime.drafts(state.text, state.result, h);
    const body = note.querySelector('.body');
    body.innerHTML = `
      <section id="ai" hidden></section>
      <label for="draft"><b>Rewrite this sentence</b></label>
      <textarea id="draft" spellcheck="true">${esc(original)}</textarea>
      ${drafts.length ? `<div class="row swaps"><span>Swap in:</span>${drafts.map((d, k) => `<button type="button" class="btn" data-k="${k}">${esc(d.verb)}</button>`).join('')}</div>
      <p class="fine swaps">Swaps give you a rough start. Check that the sentence still says what you mean.</p>` : ''}
      <p class="fine" id="draftStatus" role="status"></p>
      <div class="row">
        <button type="button" class="btn" data-do="replace">Replace in manuscript</button>
        ${EPrimeAI.available ? '<button type="button" class="btn" data-do="ai">AI suggestions</button>' : ''}
        <button type="button" class="btn" data-do="cancel">Cancel</button>
      </div>`;
    const draft = $('draft');
    const check = () => {
      const hits = counted(EPrime.analyze(draft.value));
      $('draftStatus').textContent = !draft.value.trim() ? 'Replacing with nothing deletes the sentence'
        : hits.length ? `${plural(hits.length, 'violation')} left: ${hits.map(x => x.text).join(', ')}` : 'No violations left';
      $('draftStatus').classList.toggle('ok', !hits.length);
      body.querySelector('[data-do=replace]').disabled = draft.value === original;
    };
    draft.oninput = check;
    body.onclick = e => {
      const b = e.target.closest('button');
      if (!b) return;
      if (b.dataset.k) { draft.value = drafts[b.dataset.k].sentence; check(); }
      if (b.dataset.pick) {
        draft.value = b.dataset.pick;
        body.querySelectorAll('[data-pick]').forEach(x => x.setAttribute('aria-pressed', x === b));
        check();
      }
      if (b.dataset.do === 'ai') askAI(h);
      if (b.dataset.do === 'cancel') closeNote(true);
      if (b.dataset.do === 'replace') {
        const at = proof.scrollTop;
        setText(state.text.slice(0, range.start) + draft.value.trim() + state.text.slice(range.end), 'Sentence replaced. Undo brings the old one back.');
        proof.scrollTop = at;
        // Carry on from here: the next mark at or after this sentence.
        const next = marks().find(m => state.result.hits[m.dataset.i].start >= range.start);
        (next || $('nextBtn').disabled ? next || proof : $('nextBtn')).focus({ preventScroll: true });
      }
    };
    check();
    placeNote();
    draft.focus({ preventScroll: true });
    note.scrollIntoView({ block: 'nearest', behavior: scrollMode() });
  }

  async function askAI(h, avoid = []) {
    const { text, result } = state, range = r => (r ? text.slice(r.start, r.end) : '');
    const mine = note, box = $('ai'), ctl = new AbortController();
    if (asking) asking.abort();
    asking = ctl;
    note.querySelectorAll('.swaps, .row [data-do=ai]').forEach(el => { el.hidden = true; });
    box.hidden = false;
    box.innerHTML = '<b>AI suggestions</b><p class="fine" role="status">Claude is thinking. This can take up to a minute…</p>';
    placeNote();
    const foot = (label, prior) => {
      const again = document.createElement('button');
      Object.assign(again, { type: 'button', className: 'btn', textContent: label });
      again.onclick = e => { e.stopPropagation(); askAI(h, prior); };
      box.append(again);
      if (!EPrimeAI.available) again.remove();
    };
    try {
      const found = await EPrimeAI.suggest({
        sentence: range(result.ranges[h.sentence]),
        before: range(result.ranges[h.sentence - 1]), after: range(result.ranges[h.sentence + 1]),
        word: h.text, job: TYPES[h.category].name, avoid,
      }, ctl.signal);
      if (note !== mine || asking !== ctl) return;
      box.innerHTML = `<b>AI suggestions</b><p class="fine" role="status">Pick one to put it in the box below. Check that it still says what you mean.</p>
        <ol>${found.map(f => `<li><button type="button" class="btn pick" aria-pressed="false" data-pick="${esc(f.text)}">${esc(f.text)}${f.how ? `<small>${esc(f.how)}</small>` : ''}</button></li>`).join('')}</ol>`;
      foot('Suggest 3 more', [...avoid, ...found.map(f => f.text)]);
    } catch (e) {
      if (note !== mine || asking !== ctl) return;
      box.innerHTML = `<b>AI suggestions</b><p class="fine err" role="status">${esc(e.message)}</p>`;
      foot('Try again', avoid);
    }
    asking = null;
    placeNote();
    note.scrollIntoView({ block: 'nearest', behavior: scrollMode() });
  }

  function step(d) {
    const all = marks();
    if (!all.length) return;
    const at = all.findIndex(m => +m.dataset.i === state.active);
    const mark = all[at < 0 ? (d > 0 ? 0 : all.length - 1) : (at + d + all.length) % all.length];
    closeNote();
    proof.scrollTop += mark.getBoundingClientRect().top - proof.getBoundingClientRect().top - proof.clientHeight / 3;
    openNote(mark); // focus stays on Prev/Next so it can be pressed again
    note.scrollIntoView({ block: 'nearest' });
  }

  proof.addEventListener('click', e => { const m = e.target.closest('mark'); if (m) openNote(m, true); });
  proof.addEventListener('keydown', e => {
    if ((e.key === 'Enter' || e.key === ' ') && e.target.matches('mark')) { e.preventDefault(); openNote(e.target, true); }
  });
  proof.addEventListener('scroll', () => {
    if (!note) return;
    const p = proof.getBoundingClientRect(), m = noteMark.getBoundingClientRect();
    if ((m.bottom < p.top || m.top > p.bottom) && !$('draft')) closeNote();
    else placeNote();
  });
  addEventListener('resize', () => { if (note) placeNote(); });
  document.addEventListener('keydown', e => { if (e.key === 'Escape') closeNote(note && note.contains(document.activeElement)); });
  document.addEventListener('pointerdown', e => {
    if (note && !note.contains(e.target) && !e.target.closest('mark, #prevBtn, #nextBtn')) closeNote();
  });
  $('nextBtn').onclick = () => step(1);
  $('prevBtn').onclick = () => step(-1);

  /* ---------- Controls ---------- */

  $('chips').innerHTML = ORDER.map(c =>
    `<button type="button" class="btn chip c-${c}" data-cat="${c}"><i class="sw"></i>${esc(TYPES[c].name)} <span>0</span></button>`).join('');
  $('chips').onclick = e => {
    const chip = e.target.closest('.chip');
    if (!chip) return;
    const c = chip.dataset.cat;
    if (!state.hidden.delete(c)) state.hidden.add(c);
    draw();
  };
  document.querySelectorAll('[data-mode]').forEach(b => {
    b.onclick = () => { state.mode = b.dataset.mode; store('mode', state.mode); draw(); };
  });
  $('watchToggle').checked = state.watch;
  $('watchToggle').onchange = e => { state.watch = e.target.checked; store('watch', state.watch ? '1' : ''); run(); };

  src.addEventListener('input', () => {
    closeNote();
    setStatus('Checking as you type');
    clearTimeout(timer);
    timer = setTimeout(run, 180);
  });
  $('sampleBtn').onclick = () => setText(SAMPLE, 'Sample loaded. Undo brings your text back.');
  $('clearBtn').onclick = () => { setText('', 'Cleared. Undo brings your text back.'); src.focus(); };
  $('undoBtn').onclick = () => {
    src.value = state.undo.pop();
    setStatus('Undone');
    run();
    if ($('undoBtn').disabled) src.focus();
  };

  async function copy(text, message) {
    try {
      await navigator.clipboard.writeText(text);
    } catch (e) { // no clipboard access, as when index.html runs from disk in some browsers
      const box = document.createElement('textarea');
      box.value = text;
      document.body.appendChild(box);
      box.select();
      const ok = document.execCommand('copy');
      box.remove();
      if (!ok) return setStatus('The browser blocked copying. Select the text and copy it by hand.', true);
    }
    setStatus(message);
  }
  function report() {
    const { text, result } = state, bad = counted(result);
    const lines = [
      `E-Prime report: ${state.mode === 'strict' ? 'strict' : 'identity + predication only'}`,
      `Violations: ${bad.length}   Clean sentences: ${$('sClean').textContent}   Words: ${result.words}`,
    ];
    result.ranges.forEach((r, i) => {
      const hits = bad.filter(h => h.sentence === i);
      if (!hits.length) return;
      let out = '', last = r.start;
      for (const h of hits) { out += text.slice(last, h.start) + `[${h.text}]`; last = h.end; }
      lines.push('', out + text.slice(last, r.end), ...hits.map(h => `  - ${h.text}: ${TYPES[h.category].name}${h.confidence === 'maybe' ? ', check by eye' : ''}`));
    });
    return lines.join('\n');
  }
  $('copyBtn').onclick = () => copy(src.value, 'Text copied');
  $('reportBtn').onclick = () => { run(); copy(report(), 'Report copied: each marked sentence with its categories'); };

  /* ---------- Opening documents ---------- */

  async function openFile(file) {
    setStatus(`Reading ${file.name}…`);
    try {
      setText(await EPrimeDocs.read(file), `Loaded ${file.name}`);
    } catch (err) {
      setStatus(err instanceof RangeError || err instanceof TypeError || !err.message
        ? 'That file couldn’t be read; it may have damage. Paste the text instead.' : err.message, true);
    }
  }
  $('openBtn').onclick = () => $('file').click();
  $('file').onchange = e => { if (e.target.files[0]) openFile(e.target.files[0]); e.target.value = ''; };
  const srcWin = $('srcWin');
  const hasFiles = e => [...e.dataTransfer.types].includes('Files');
  // Files dropped beside the manuscript shouldn't make the browser leave the page.
  document.addEventListener('dragover', e => {
    if (!hasFiles(e)) return;
    e.preventDefault();
    srcWin.classList.toggle('drop', srcWin.contains(e.target));
  });
  document.addEventListener('dragleave', e => { if (!e.relatedTarget) srcWin.classList.remove('drop'); });
  document.addEventListener('drop', e => {
    srcWin.classList.remove('drop');
    if (!hasFiles(e)) return;
    e.preventDefault();
    if (srcWin.contains(e.target) && e.dataTransfer.files[0]) openFile(e.dataTransfer.files[0]);
  });

  /* ---------- Help ---------- */

  const pair = (before, after) => `<s>${esc(before)}</s> → <span>${esc(after)}</span>`;
  $('keyList').innerHTML = ORDER.map(c => {
    const type = TYPES[c];
    return `<details class="c-${c}" id="help-${c}">
      <summary><i class="sw"></i><b>${esc(type.name)}${CORE.includes(c) ? ' <small>core</small>' : ''}</b><span class="pair">${pair(...type.example)}</span></summary>
      <div class="entry">
        <p>${esc(type.about)}</p>
        <h3>Ways to rewrite it</h3>
        <ul>${type.rewrites.map(([how, hint, before, after]) => `<li><b>${esc(how)}</b> · ${esc(hint)}<br><span class="pair">${pair(before, after)}</span></li>`).join('')}</ul>
        <button type="button" class="btn">Close</button>
      </div>
    </details>`;
  }).join('');
  $('keyList').addEventListener('click', e => {
    if (!e.target.matches('.entry .btn')) return;
    const d = e.target.closest('details');
    d.open = false;
    d.querySelector('summary').focus();
  });
  function openHelp(category) {
    const d = $('help-' + category);
    d.open = true;
    d.scrollIntoView({ behavior: scrollMode(), block: 'start' });
    d.querySelector('summary').focus({ preventScroll: true });
    d.classList.add('flash');
    setTimeout(() => d.classList.remove('flash'), 1400);
  }
  $('helpBtn').onclick = () => $('help').scrollIntoView({ behavior: scrollMode(), block: 'start' });

  /* ---------- Start ---------- */

  EPrimeAI.ready.then(() => { $('aiNote').hidden = !EPrimeAI.available; });
  const saved = load('text');
  if (saved && saved.trim()) src.value = saved.replace(/^SAMPLE TEXT \(replace with your own\)/, 'SAMPLE TEXT: replace with your own'); // sample saved by an older version
  else { src.value = SAMPLE; setStatus('Showing a sample. Paste your own text to replace it.'); }
  run();
})();
