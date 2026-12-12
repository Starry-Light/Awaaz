/* Guided tour. Each step lights up one thing and moves on by itself once you've done it. */
(function () {
  const S = () => window.AW.S;
  const notes = () => Object.values(S().notes);
  const setConsole = (role, tab) => { const s = S(); s.role = role; s.tab = tab; window.AW.renderAll(); };

  const steps = [
    { modal: true, title: 'Awaaz, in about two minutes',
      body: "You'll play Sabita, an ASHA worker in a village in Khordha, recording a pregnancy check-up by voice. Then you'll swap seats with the nurse (ANM) and the doctor who check her record.<br><br>Each step lights up what to click, and moves on once you've done it.",
      buttons: [['Start the tour', 'start'], ['Let me explore on my own', 'skip']] },

    { chapter: 'Part 1 · A normal visit', sel: '[data-act="visit"][data-id="w1"]', title: 'Start a visit',
      body: "This is Sabita's list of women due for a check-up today. Tap <b>Sunita Devi</b>.",
      done: () => ['consent', 'record'].includes(S().screen) },
    { sel: '#phone-screen .ph-body', title: 'Ask her first',
      body: 'Nothing is saved until the woman agrees. <b>▶</b> reads the consent message out loud in Hindi. When she says yes, tap <b>हाँ</b>.',
      done: () => S().screen === 'record' },
    { sel: '.mic-wrap', title: 'Say what happened',
      body: 'Tap the red mic and describe the visit in Hindi or Hinglish, for example: <i>"Sunita, saatvaan mahina, BP 140 by 90, pair mein soojan, sar dard, wajan 58 kilo"</i>. Tap again to stop.<br><br>No mic? Open <b>Demo: use a sample note</b> just below and pick Sunita\'s.',
      done: () => (S().cur?.transcript || '').length > 10 && !S().cur?.recording },
    { sel: '[data-act="save"]', title: 'Save the visit',
      body: 'The note goes into a queue on the phone first, so it survives even if the signal drops.',
      done: () => ['waiting', 'readback', 'pick', 'followup', 'done'].includes(S().screen) },
    { sel: '.pipe', title: 'The server takes over',
      body: 'Speech becomes text, a model fills in the fields, and then a fixed checklist looks for danger signs. Give it a few seconds.',
      done: () => S().screen !== 'waiting' },
    { sel: '.rb', extra: '.two', title: 'Check what it heard',
      body: 'The phone reads the record back so Sabita can catch mistakes. Red means a danger sign: high BP with a headache and swelling can mean pre-eclampsia.<br><br>If it\'s right, tap <b>सही है</b>.',
      done: () => S().screen === 'done' },

    { chapter: 'Part 1 · The health centre', sel: '.console', title: "Now you're the ANM",
      enter: () => setConsole('anm', 'review'),
      body: 'Meena, the nurse at the sub-centre, gets every record with a danger sign. The words the system picked up are highlighted, she can correct any field, and the rule that fired is spelled out.<br><br>Click <b>Checked. Send to doctor</b>.',
      done: () => notes().some(r => ['doctor', 'referred'].includes(r.status)) },
    { sel: '[data-role="doctor"]', title: 'Hand it to the doctor',
      body: 'A referral needs a doctor\'s sign-off. Switch the console to <b>PHC doctor</b>.',
      done: () => S().role === 'doctor' },
    { sel: '.detail', title: 'Approve the referral',
      body: 'Dr. Mohanty sees the same record. Click <b>Approve referral</b> to book a teleconsult for Sunita.',
      done: () => notes().some(r => r.status === 'referred') },
    { sel: '#phone-screen', title: 'Back on Sabita\'s phone',
      enter: () => { S().screen = 'home'; window.AW.renderAll(); setTimeout(() => { const sc = document.querySelector('.screen'); sc.scrollTo({ top: sc.scrollHeight, behavior: 'smooth' }); }, 150); },
      body: 'She gets an SMS saying when the doctor will call, and the visit is added to her pay for the month. The approved record goes on to the government system as a FHIR record (see the <b>Sent to govt systems</b> tab).',
      next: 'Next: break it' },

    { chapter: 'Part 2 · When things go wrong', sel: '.top .seg', title: 'Lose the signal',
      body: 'Plenty of villages have no mobile data. Set the phone network to <b>No data</b>.',
      done: () => S().net === 'sms' },
    { sel: '[data-act="visit"][data-id="w2"]', title: 'Make a mistake on purpose',
      enter: () => { if (S().screen !== 'home') { S().screen = 'home'; S().cur = null; window.AW.renderAll(); } },
      body: 'Open <b>Rekha</b>\'s visit and take consent. Then pick <b>Sunita\'s</b> sample note by mistake, tap the <b>खून आना</b> (bleeding) icon, and save.',
      done: () => S().queue.length > 0 || notes().some(r => r.womanId === 'w2') },
    { sel: '.sync', extra: '[data-tab="alerts"]', title: 'Stuck, but not lost',
      enter: () => setConsole('anm', 'alerts'),
      body: 'The note is waiting on the phone. The danger sign didn\'t wait: it reached the ANM as a plain SMS, which works without data. See it under <b>SMS alerts</b>.',
      next: 'Next' },
    { sel: '[data-net="2g"]', title: 'Bring back a weak signal',
      body: 'Switch to <b>Weak 2G</b>. Uploads can get cut off here. The phone keeps retrying, and the server ignores any note it has already received.',
      done: () => S().net !== 'sms' },
    { sel: '.ph-card.attn', title: 'It caught the mix-up',
      wait: 'Uploading over a weak signal…',
      body: 'The note says "Sunita" but was filed under Rekha. The system won\'t guess. Tap the record so Sabita can sort it out.',
      done: () => S().screen === 'pick' },
    { sel: '.pick', title: 'Sabita decides',
      body: 'Pick <b>Sunita</b>. Records never get moved or merged unless a person says so.',
      done: () => S().screen !== 'pick' },
    { sel: '[data-tab="audit"]', title: 'Everything is on record',
      enter: () => setConsole('anm', S().tab === 'audit' ? 'review' : S().tab),
      body: 'The audit log has every step: cut-off uploads, duplicates ignored, who approved what and when. Open <b>Audit log</b>.',
      done: () => S().tab === 'audit' },

    { modal: true, title: "That's the whole loop",
      body: 'A few more things to try on your own:<br>• <b>Women & consent</b>: withdraw someone\'s consent and her details get wiped.<br>• <b>Puja\'s</b> sample has no weight, so the phone asks one follow-up question.<br>• <b>Misheard BP</b> shows an impossible number getting caught.<br><br>Restart this any time with <b>Guided tour</b> at the top.',
      buttons: [['Done', 'end']] },
  ];

  let i = -1, timer = null, entered = -1;
  const ui = document.createElement('div');
  ui.innerHTML = `<div class="tour-dim"></div><div class="tour-spot"></div><div class="tour-card" role="dialog" aria-live="polite"></div>`;
  document.body.appendChild(ui);
  const dim = ui.querySelector('.tour-dim'), spot = ui.querySelector('.tour-spot'), card = ui.querySelector('.tour-card');
  const total = steps.filter(s => !s.modal).length;

  function chapterOf(k) { for (let j = k; j >= 0; j--) if (steps[j].chapter) return steps[j].chapter; return ''; }
  function num(k) { return steps.slice(0, k + 1).filter(s => !s.modal).length; }

  function start(reset) {
    if (reset) window.AW.reset();
    i = 0; entered = -1; ui.classList.add('on'); tick();
    clearInterval(timer); timer = setInterval(tick, 250);
  }
  function stop() {
    i = -1; ui.classList.remove('on'); clearInterval(timer);
    localStorage.setItem('awaaz-tour-seen', '1');
  }
  function go(k) { i = k; entered = -1; tick(); }

  function rectOf(st) {
    const a = document.querySelector(st.sel); if (!a) return null;
    let r = a.getBoundingClientRect();
    const b = st.extra && document.querySelector(st.extra);
    if (b) { const q = b.getBoundingClientRect(); r = { left: Math.min(r.left, q.left), top: Math.min(r.top, q.top), right: Math.max(r.right, q.right), bottom: Math.max(r.bottom, q.bottom) }; }
    // clip to the phone screen if the element sits inside it
    const ph = a.closest('#phone-screen');
    if (ph && st.sel !== '#phone-screen') { const p = ph.getBoundingClientRect(); r = { left: Math.max(r.left, p.left), top: Math.max(r.top, p.top), right: Math.min(r.right, p.right), bottom: Math.min(r.bottom, p.bottom) }; }
    return r;
  }

  function tick() {
    if (i < 0) return;
    const st = steps[i];
    if (entered !== i) {
      entered = i;
      if (st.enter) st.enter();
      const el = st.sel && document.querySelector(st.sel);
      if (el) el.scrollIntoView({ block: 'nearest', behavior: 'smooth' });
      render(st);
    }
    if (st.done && st.done()) { flash(); return go(i + 1); }
    place(st);
  }

  function render(st) {
    if (st.modal) {
      card.className = 'tour-card modal';
      card.innerHTML = `<h3>${st.title}</h3><p>${st.body}</p><div class="tour-btns">${st.buttons.map(([l, a], k) => `<button data-tour="${a}" class="${k === 0 ? 'go' : 'txt'}">${l}</button>`).join('')}</div>`;
      return;
    }
    card.className = 'tour-card';
    const n = num(i);
    card.innerHTML = `<div class="tour-top"><span>${chapterOf(i)}</span><span>${n} / ${total}</span></div>
      <div class="tour-bar"><i style="width:${Math.round((n / total) * 100)}%"></i></div>
      <h4>${st.title}</h4><p>${st.body}</p><p class="tour-wait"></p>
      <div class="tour-btns">${i > 1 ? '<button data-tour="back" class="txt">Back</button>' : ''}<button data-tour="skip" class="txt">End tour</button>${st.next ? `<button data-tour="next" class="go">${st.next}</button>` : '<span class="tour-hint">waiting for you…</span>'}</div>`;
  }

  function place(st) {
    if (st.modal) { dim.style.opacity = 1; spot.style.opacity = 0; card.style.left = ''; card.style.top = ''; return; }
    dim.style.opacity = 0;
    const r = rectOf(st);
    const w = card.querySelector('.tour-wait');
    if (!r || r.bottom - r.top < 4) {
      spot.style.opacity = 0;
      if (w) w.textContent = st.wait || '';
      const ph = document.querySelector('.phone').getBoundingClientRect();
      card.style.left = ph.right + 20 + 'px'; card.style.top = ph.top + 60 + 'px';
      return;
    }
    if (w) w.textContent = '';
    const pad = 6;
    Object.assign(spot.style, { opacity: 1, left: r.left - pad + 'px', top: r.top - pad + 'px', width: r.right - r.left + pad * 2 + 'px', height: r.bottom - r.top + pad * 2 + 'px' });
    const cw = card.offsetWidth, ch = card.offsetHeight, vw = innerWidth, vh = innerHeight;
    let x = r.right + 22, y = r.top;
    if (x + cw > vw - 12) x = r.left - cw - 22;
    if (x < 12) { x = Math.min(Math.max(12, r.left), vw - cw - 12); y = r.bottom + 16; if (y + ch > vh - 12) y = r.top - ch - 16; }
    y = Math.min(Math.max(12, y), vh - ch - 12);
    card.style.left = x + 'px'; card.style.top = y + 'px';
  }

  function flash() { spot.classList.remove('ok'); void spot.offsetWidth; spot.classList.add('ok'); }

  card.addEventListener('click', e => {
    const a = e.target.closest('[data-tour]')?.dataset.tour; if (!a) return;
    if (a === 'start') { localStorage.setItem('awaaz-tour-seen', '1'); go(1); }
    else if (a === 'skip' || a === 'end') stop();
    else if (a === 'next') go(i + 1);
    else if (a === 'back') go(Math.max(1, i - 1));
  });
  addEventListener('resize', () => i >= 0 && place(steps[i]));
  document.querySelector('.screen').addEventListener('scroll', () => i >= 0 && place(steps[i]));

  document.getElementById('tour-btn').addEventListener('click', () => {
    if (Object.keys(S().notes).length && !confirm('Start the tour from a clean slate? This clears the demo data.')) return start(false);
    start(true);
  });
  if (!localStorage.getItem('awaaz-tour-seen')) setTimeout(() => start(false), 350);
})();
