/* Awaaz prototype: ASHA phone (left) + "server" + ANM/doctor console (right), all in one page.
   The server is simulated in the browser so the demo runs anywhere with no keys. */
(function () {
  const $ = (s, r = document) => r.querySelector(s);
  const esc = s => String(s ?? '').replace(/[&<>"]/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;' }[c]));
  const now = () => new Date();
  const hhmm = d => new Date(d).toLocaleTimeString('en-IN', { hour: '2-digit', minute: '2-digit', second: '2-digit' });
  const uid = () => 'n-' + Math.random().toString(36).slice(2, 7) + Date.now().toString(36).slice(-3);
  const sleep = ms => new Promise(r => setTimeout(r, ms));
  const W = id => SEED.women.find(w => w.id === id);
  const SYM = k => Engine.SYMPTOMS.find(s => s.key === k);
  const ORD = m => ['', 'पहला', 'दूसरा', 'तीसरा', 'चौथा', 'पांचवां', 'छठा', 'सातवां', 'आठवां', 'नौवां'][m] || m + 'वां';

  const KEY = 'awaaz-demo-v1';
  const fresh = () => ({
    net: '4g', screen: 'home', cur: null, queue: [], notes: {}, alerts: [], audit: [], govt: [],
    consent: {}, counted: 0, verified: 0, role: 'anm', tab: 'review', sel: null, groqKey: '', smsOut: [],
  });
  let S = Object.assign(fresh(), JSON.parse(localStorage.getItem(KEY) || '{}'));
  S.queue.forEach(q => (q.state = 'queued'));
  const audioUrls = {}; // object URLs live only for this tab
  const save = () => { const c = { ...S, cur: null }; localStorage.setItem(KEY, JSON.stringify(c)); };

  function log(who, what, noteId) {
    S.audit.unshift({ t: now().toISOString(), who, what, noteId: noteId || '' });
    S.audit = S.audit.slice(0, 300);
  }
  let toastTimer;
  function toast(msg, kind = '') {
    const el = $('#toast'); el.textContent = msg; el.className = 'toast show ' + kind;
    clearTimeout(toastTimer); toastTimer = setTimeout(() => (el.className = 'toast'), 3200);
  }

  // ---------- speech ----------
  function speak(text) {
    try {
      speechSynthesis.cancel();
      const u = new SpeechSynthesisUtterance(text); u.lang = 'hi-IN'; u.rate = 0.95;
      const v = speechSynthesis.getVoices().find(v => v.lang === 'hi-IN'); if (v) u.voice = v;
      speechSynthesis.speak(u);
    } catch (e) { /* no TTS available */ }
  }
  const SR = window.SpeechRecognition || window.webkitSpeechRecognition;
  let rec = null, media = null, chunks = [], recTimer = null, recStart = 0;

  async function startRecording() {
    const c = S.cur; c.recording = true; c.interim = '';
    recStart = Date.now();
    recTimer = setInterval(() => { const el = $('#rec-time'); if (el) el.textContent = fmtSec((Date.now() - recStart) / 1000); }, 250);
    try {
      const stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      media = new MediaRecorder(stream); chunks = [];
      media.ondataavailable = e => chunks.push(e.data);
      media.onstop = () => {
        stream.getTracks().forEach(t => t.stop());
        if (!S.cur) return;
        const blob = new Blob(chunks, { type: 'audio/webm' });
        S.cur.audioKey = uid(); audioUrls[S.cur.audioKey] = URL.createObjectURL(blob);
        S.cur.audioKB = Math.max(1, Math.round(blob.size / 1024));
        renderPhone();
      };
      media.start();
    } catch (e) { toast('Microphone not available. Type the note or use a sample.', 'warn'); }
    if (SR) {
      rec = new SR(); rec.lang = 'hi-IN'; rec.continuous = true; rec.interimResults = true;
      let finalText = c.transcript ? c.transcript + ' ' : '';
      rec.onresult = e => {
        let interim = '';
        for (let i = e.resultIndex; i < e.results.length; i++) {
          if (e.results[i].isFinal) finalText += e.results[i][0].transcript + ' ';
          else interim += e.results[i][0].transcript;
        }
        c.transcript = finalText.trim(); c.interim = interim;
        const ta = $('#note-text'); if (ta) ta.value = (c.transcript + ' ' + interim).trim();
      };
      rec.onerror = () => {};
      try { rec.start(); } catch (e) {}
    }
    renderPhone();
  }
  function stopRecording() {
    if (!S.cur) return;
    S.cur.recording = false; clearInterval(recTimer);
    S.cur.seconds = Math.round((Date.now() - recStart) / 1000);
    try { rec && rec.stop(); } catch (e) {}
    try { media && media.state !== 'inactive' && media.stop(); } catch (e) {}
    rec = null; renderPhone();
  }
  const fmtSec = s => `0:${String(Math.floor(s)).padStart(2, '0')}`;

  // ---------- phone actions ----------
  function openVisit(wid) {
    S.cur = { womanId: wid, transcript: '', danger: [], recording: false };
    S.screen = S.consent[wid] === 'yes' ? 'record' : 'consent';
    if (S.consent[wid] === 'withdrawn') S.screen = 'consent';
    renderPhone();
    if (S.screen === 'consent') setTimeout(() => speak(consentText(W(wid))), 300);
  }
  const consentText = w => `नमस्ते ${w.nameHi}। मैं आपकी जांच की जानकारी फोन पर सेव करूंगी, ताकि ए एन एम दीदी और डॉक्टर आपकी देखभाल कर सकें। यह जानकारी सिर्फ स्वास्थ्य विभाग देखेगा। आप कभी भी मना कर सकती हैं। क्या आप सहमत हैं?`;

  function consent(yes) {
    const w = W(S.cur.womanId);
    if (yes) {
      S.consent[w.id] = 'yes'; log('ASHA ' + SEED.asha.name, `Voice consent recorded for ${w.name}`);
      S.screen = 'record';
    } else {
      S.consent[w.id] = 'no'; S.counted++;
      log('ASHA ' + SEED.asha.name, `${w.name} declined. Visit counted, no health details saved`);
      toast('Only the visit is counted. No details saved.');
      S.cur = null; S.screen = 'home';
    }
    save(); renderAll();
  }

  function toggleDanger(k) {
    const d = S.cur.danger; const i = d.indexOf(k); i >= 0 ? d.splice(i, 1) : d.push(k); renderPhone();
  }

  function saveNote() {
    const c = S.cur; const text = ($('#note-text')?.value || c.transcript || '').trim();
    if (!text && !c.danger.length) { toast('Record or type the note first.', 'warn'); return; }
    if (c.recording) stopRecording();
    const note = {
      id: uid(), womanId: c.womanId, transcript: text, danger: [...c.danger], audioKey: c.audioKey || null,
      audioKB: c.audioKB || Math.max(4, Math.round(text.length * 0.9)), seconds: c.seconds || null,
      createdAt: now().toISOString(), attempts: 0, state: 'queued',
    };
    S.queue.push(note);
    log('ASHA ' + SEED.asha.name, `Saved voice note on phone (${note.audioKB} KB), queued for upload`, note.id);
    if (note.danger.length) sendDangerSMS(note);
    S.cur = null;
    if (S.net === '4g') { S.screen = 'waiting'; S.waitingFor = note.id; } else { S.screen = 'home'; toast('Saved on the phone. It will go when there is signal.'); }
    save(); renderAll(); pump();
  }

  function sendDangerSMS(note) {
    const w = W(note.womanId);
    const signs = note.danger.map(k => SYM(k).label).join(', ');
    const sms = `AWAAZ ALERT ${w.rch}: ${w.name} (${w.month} mo), ${SEED.asha.village}. ASHA marked: ${signs}. Call ${SEED.asha.name}.`;
    S.alerts.unshift({ id: uid(), t: now().toISOString(), noteId: note.id, womanId: w.id, text: sms, via: S.net === '4g' ? 'push + SMS' : 'SMS (no data)', ack: false });
    log('Phone', `Danger signs tapped (${signs}). SMS sent to ANM straight away`, note.id);
    toast('Danger sign sent to the ANM by SMS', 'bad');
  }

  // ---------- sync + simulated server ----------
  let pumping = false;
  async function pump() {
    if (pumping) return; pumping = true;
    try {
      while (S.net !== 'sms') {
        const q = S.queue.find(n => n.state === 'queued');
        if (!q) break;
        q.state = 'uploading'; q.attempts++; renderPhone();
        await sleep(S.net === '2g' ? 1800 : 600);
        if (S.net === 'sms') { q.state = 'queued'; break; }
        const dropBefore = S.net === '2g' && Math.random() < 0.35;
        const dropAck = S.net === '2g' && !dropBefore && Math.random() < 0.3;
        if (dropBefore) {
          q.state = 'queued'; log('Phone', `Upload cut off on weak signal (attempt ${q.attempts}). Will retry, nothing lost`, q.id);
          renderAll(); await sleep(1200); continue;
        }
        server.receive(q);
        if (dropAck) {
          q.state = 'queued'; log('Phone', `Upload went through but the reply was lost (attempt ${q.attempts}). Retrying`, q.id);
          renderAll(); await sleep(900); continue;
        }
        S.queue = S.queue.filter(n => n.id !== q.id);
        log('Phone', `Server confirmed note. Removed from phone queue`, q.id);
        save(); renderAll();
      }
    } finally { pumping = false; }
  }
  setInterval(() => { if (S.queue.some(n => n.state === 'queued') && S.net !== 'sms') pump(); }, 2500);

  const server = {
    receive(n) {
      if (S.notes[n.id]) { log('Server', `Duplicate upload of the same note ID ignored`, n.id); return; }
      const w = W(n.womanId);
      S.notes[n.id] = {
        id: n.id, womanId: n.womanId, transcript: n.transcript, danger: n.danger, audioKey: n.audioKey, audioKB: n.audioKB, seconds: n.seconds,
        createdAt: n.createdAt, receivedAt: now().toISOString(), stage: 'received', stages: [], status: 'processing', fields: null, decision: null, spans: [],
      };
      log('Server', `Received note for ${w.name} (${n.audioKB} KB)`, n.id);
      this.process(n.id);
    },
    async process(id) {
      const r = S.notes[id]; const w = W(r.womanId);
      const step = async (key, label, ms, fn) => {
        r.stage = key; r.stages.push({ key, label, t: now().toISOString(), done: false }); renderAll();
        await sleep(ms); if (fn) await fn(); r.stages[r.stages.length - 1].done = true; renderAll();
      };
      await step('asr', 'Speech to text', 700, () => log('Agent', r.audioKey ? 'Transcribed audio (browser speech engine in demo; IndicConformer in pilot)' : 'Text note received, no transcription needed', id));
      await step('extract', 'Filling in fields', 900, async () => {
        let ex = Engine.extract(r.transcript, SEED.women);
        if (S.groqKey) {
          try {
            const lf = await Engine.llmExtract(r.transcript, S.groqKey);
            ex.fields = { ...ex.fields, ...lf, mentioned: ex.fields.mentioned }; ex.source = 'llm';
          } catch (e) { log('Agent', 'LLM unavailable, fell back to pattern extraction', id); }
        }
        // danger icons tapped on the phone always count as symptoms
        ex.fields.symptoms = [...new Set([...(ex.fields.symptoms || []), ...r.danger])];
        r.fields = ex.fields; r.spans = ex.spans; r.extractor = ex.source;
        log('Agent', `Extracted ${Object.keys(ex.fields).filter(k => ex.fields[k] && !['symptoms', 'mentioned', 'noComplaints'].includes(k)).length} fields via ${ex.source === 'llm' ? 'LLM (JSON only)' : 'patterns'}`, id);
      });
      await step('rules', 'Checklist and danger signs', 500, () => {
        r.decision = Engine.check(r.fields);
        log('Rules', r.decision.flags.length ? `Rules fired: ${r.decision.flags.map(f => f.code).join(', ')}` : 'All checks passed', id);
      });
      const other = (r.fields.mentioned || []).find(m => m !== r.womanId);
      if (other) { r.status = 'needs_pick'; r.otherWoman = other; log('Rules', `Note mentions ${W(other).name}, but was saved under ${w.name}. Asking the ASHA`, id); }
      else if (r.decision.missing.length) { r.status = 'needs_followup'; log('Rules', `Missing: ${r.decision.missing.map(m => m.key).join(', ')}. Asking the ASHA one question`, id); }
      else { r.status = 'readback'; }
      save(); renderAll();
      if (S.screen === 'waiting' && S.waitingFor === id) openCheck(id);
    },
    finalize(id, aashaOk) {
      const r = S.notes[id]; const w = W(r.womanId);
      r.ashaConfirmed = aashaOk;
      if (!aashaOk) { r.status = 'anm_review'; r.reviewReason = 'ASHA said the readback was wrong'; log('ASHA ' + SEED.asha.name, 'Said the readback was wrong. Sent to ANM', id); }
      else if (r.decision.needsReview) { r.status = 'anm_review'; r.reviewReason = r.decision.refer ? 'Danger sign, needs referral decision' : (r.decision.lowConf.length ? 'Some values look misheard' : 'Rule flagged for follow-up'); log('ASHA ' + SEED.asha.name, 'Confirmed readback. Flagged record sent to ANM', id); }
      else { log('ASHA ' + SEED.asha.name, 'Confirmed readback', id); this.commit(id, 'Auto-saved: confirmed by ASHA, no flags'); }
      save(); renderAll();
    },
    commit(id, why) {
      const r = S.notes[id]; const w = W(r.womanId);
      r.status = r.status === 'referred' ? 'referred' : 'saved'; r.savedAt = now().toISOString();
      S.verified++;
      const f = r.fields;
      const bundle = {
        resourceType: 'Bundle', type: 'transaction', meta: { source: 'awaaz-prototype', note: r.id },
        entry: [
          { resource: { resourceType: 'Encounter', class: 'home-visit', subject: { identifier: w.abha ? { system: 'abha', value: w.abha } : { system: 'rch', value: w.rch } }, participant: SEED.asha.id, period: r.createdAt } },
          f.bp && { resource: { resourceType: 'Observation', code: 'blood-pressure', component: [{ code: 'systolic', value: f.bp.sys, unit: 'mmHg' }, { code: 'diastolic', value: f.bp.dia, unit: 'mmHg' }] } },
          f.weight && { resource: { resourceType: 'Observation', code: 'body-weight', valueQuantity: { value: f.weight.value, unit: 'kg' } } },
          f.hb && { resource: { resourceType: 'Observation', code: 'haemoglobin', valueQuantity: { value: f.hb.value, unit: 'g/dL' } } },
          f.month && { resource: { resourceType: 'Observation', code: 'gestation-month', valueInteger: f.month.value } },
          ...(f.symptoms || []).map(s => ({ resource: { resourceType: 'Observation', code: 'symptom', valueString: SYM(s).label } })),
          r.referral && { resource: { resourceType: 'ServiceRequest', intent: 'order', reason: r.referral.reason, requester: SEED.doctor.name, performer: 'eSanjeevani teleconsult' } },
        ].filter(Boolean),
      };
      S.govt.unshift({ t: now().toISOString(), id: r.id, woman: w.name, target: w.abha ? 'ABHA-linked record (mock ABDM)' : 'State RCH (mock)', bundle });
      log('Server', `${why}. Pushed to ${w.abha ? 'ABHA (mock)' : 'state RCH (mock)'}`, id);
    },
  };

  // ---------- phone: check screens ----------
  function openCheck(id) {
    const r = S.notes[id]; S.checking = id;
    if (r.status === 'needs_pick') S.screen = 'pick';
    else if (r.status === 'needs_followup') { S.screen = 'followup'; setTimeout(() => speak(r.decision.missing[0].ask), 300); }
    else if (r.status === 'readback') { S.screen = 'readback'; setTimeout(() => speak(Engine.readbackHindi(W(r.womanId), r.fields, r.decision)), 350); }
    else S.screen = 'home';
    renderPhone();
  }
  function pickWoman(wid) {
    const r = S.notes[S.checking]; const old = r.womanId; r.womanId = wid;
    r.fields.mentioned = []; log('ASHA ' + SEED.asha.name, `Chose ${W(wid).name} for this note (was ${W(old).name})`, r.id);
    r.decision = Engine.check(r.fields);
    r.status = r.decision.missing.length ? 'needs_followup' : 'readback'; save(); openCheck(r.id); renderConsole();
  }
  function answerFollowup(skip) {
    const r = S.notes[S.checking]; const m = r.decision.missing[0];
    if (!skip) {
      const v = ($('#fu-input')?.value || '').trim();
      if (!v) { toast('Type or say the value, or tap "Tell later".', 'warn'); return; }
      if (m.key === 'bp') { const p = v.split(/[\/\s]+|by|बाय/i).map(Number).filter(Boolean); if (p.length < 2) { toast('Enter BP like 120/80', 'warn'); return; } r.fields.bp = { value: `${p[0]}/${p[1]}`, sys: p[0], dia: p[1], conf: 0.95 }; }
      else r.fields[m.key] = { value: parseFloat(v), conf: 0.95 };
      r.transcript += ` [follow-up: ${m.askEn} ${v}]`;
      log('ASHA ' + SEED.asha.name, `Answered follow-up: ${m.key} = ${v}`, r.id);
      r.decision = Engine.check(r.fields);
    } else {
      r.decision.missing.shift(); r.skipped = (r.skipped || []).concat(m.key);
      log('ASHA ' + SEED.asha.name, `Skipped ${m.key}. ANM will be asked to fill it`, r.id);
      r.decision.needsReview = true; r.decision.flags.push({ level: 'review', code: 'MISSING_' + m.key.toUpperCase(), text: `${m.key} not recorded` });
    }
    r.status = r.decision.missing.length ? 'needs_followup' : 'readback'; save(); openCheck(r.id); renderConsole();
  }

  // ---------- console actions ----------
  function anmApprove(id) {
    const r = S.notes[id]; readEdits(r);
    if (r.decision.refer) {
      r.status = 'doctor'; log('ANM ' + SEED.anm.name, 'Reviewed. Sent to PHC doctor for referral approval', id);
      toast('Sent to the doctor for referral approval');
    } else { log('ANM ' + SEED.anm.name, 'Reviewed and approved', id); server.commit(id, 'Approved by ANM'); toast('Approved and synced'); }
    save(); renderAll();
  }
  function readEdits(r) {
    document.querySelectorAll('[data-edit]').forEach(inp => {
      const k = inp.dataset.edit; const v = inp.value.trim(); if (!v) return;
      const old = r.fields[k]?.value;
      if (k === 'bp') { const p = v.split('/').map(Number); if (p.length === 2 && String(old) !== v) { r.fields.bp = { value: v, sys: p[0], dia: p[1], conf: 1, editedBy: 'ANM' }; log('ANM ' + SEED.anm.name, `Corrected BP ${old ?? '(none)'} → ${v}`, r.id); } }
      else if (String(old) !== v) { r.fields[k] = { value: parseFloat(v), conf: 1, editedBy: 'ANM' }; log('ANM ' + SEED.anm.name, `Corrected ${k} ${old ?? '(none)'} → ${v}`, r.id); }
    });
    r.decision = Engine.check(r.fields);
  }
  function doctorDecide(id, approve) {
    const r = S.notes[id]; const w = W(r.womanId);
    if (approve) {
      r.referral = { reason: r.decision.flags.filter(f => f.level === 'refer').map(f => f.text).join('; '), at: now().toISOString() };
      r.status = 'referred';
      log('Doctor ' + SEED.doctor.name, 'Approved referral. eSanjeevani teleconsult booked (mock)', id);
      S.smsOut.unshift({ t: now().toISOString(), to: SEED.asha.name, text: `${SEED.doctor.name} will call ${w.name} today at 5 pm on eSanjeevani. Please be with her.` });
      server.commit(id, 'Referral approved by doctor');
      toast('Referral approved. ASHA notified by SMS');
    } else {
      r.status = 'saved'; log('Doctor ' + SEED.doctor.name, 'Decided referral not needed. Recheck in one week', id);
      server.commit(id, 'Doctor reviewed, no referral');
    }
    save(); renderAll();
  }
  function withdrawConsent(wid) {
    const w = W(wid);
    if (!confirm(`Withdraw consent for ${w.name}? Her visit details will be deleted. Only visit counts stay.`)) return;
    S.consent[wid] = 'withdrawn';
    let n = 0;
    for (const r of Object.values(S.notes)) if (r.womanId === wid) { r.transcript = '[deleted after consent withdrawn]'; r.fields = { symptoms: [] }; r.audioKey = null; r.withdrawn = true; n++; }
    log('System', `Consent withdrawn for ${w.name}. Details of ${n} visit(s) deleted, counts kept`);
    save(); renderAll();
  }

  // ---------- rendering: phone ----------
  const statusChip = st => ({
    processing: ['Processing', 'c-proc'], needs_pick: ['Check name', 'c-warn'], needs_followup: ['1 question', 'c-warn'], readback: ['Confirm', 'c-warn'],
    anm_review: ['With ANM', 'c-rev'], doctor: ['With doctor', 'c-rev'], saved: ['Saved', 'c-ok'], referred: ['Referred', 'c-bad'],
  }[st] || [st, '']);

  function phoneHeader(title, back) {
    return `<div class="ph-head">${back ? `<button class="ph-back" data-act="home" aria-label="Back">‹</button>` : ''}
      <div><div class="ph-title">${title}</div>${!back ? `<div class="ph-sub">${SEED.asha.name} · ${SEED.asha.village}</div>` : ''}</div></div>`;
  }
  function syncStrip() {
    const q = S.queue.length; const up = S.queue.some(n => n.state === 'uploading');
    if (!q) return `<div class="sync ok"><span class="dot"></span>सब भेज दिया गया <small>All sent</small></div>`;
    return `<div class="sync ${up ? 'up' : 'wait'}"><span class="dot"></span>${up ? 'भेजा जा रहा है…' : 'भेजना बाकी'}: ${q} <small>${S.net === 'sms' ? 'waiting for data signal' : up ? 'uploading' : 'will retry'}</small></div>`;
  }

  function renderPhone() {
    const el = $('#phone-screen'); const sc = S.screen;
    let h = '';
    if (sc === 'home') {
      const toCheck = Object.values(S.notes).filter(r => ['needs_pick', 'needs_followup', 'readback'].includes(r.status));
      const mine = Object.values(S.notes).filter(r => !['needs_pick', 'needs_followup', 'readback'].includes(r.status)).sort((a, b) => b.createdAt.localeCompare(a.createdAt)).slice(0, 4);
      h += phoneHeader('आज के विज़िट');
      h += syncStrip();
      if (toCheck.length) h += `<div class="ph-card attn"><div class="lbl">जांच करें · Please confirm</div>${toCheck.map(r => `<button class="row-btn" data-act="check" data-id="${r.id}"><b>${esc(W(r.womanId).nameHi)}</b><span class="chip ${statusChip(r.status)[1]}">${statusChip(r.status)[0]}</span></button>`).join('')}</div>`;
      h += `<div class="ph-earn"><div><div class="lbl">इस महीने की कमाई</div><div class="amt">₹${(S.verified * SEED.incentivePerVisit).toLocaleString('en-IN')}</div></div><div class="sm">${S.verified} visits verified<br>${S.counted} counted only</div></div>`;
      h += `<div class="lbl pad">घर जाना है · Visits due</div><div class="women">`;
      h += SEED.women.map(w => `<button class="woman" data-act="visit" data-id="${w.id}">
          <div class="av">${esc(w.first[0])}</div><div class="wi"><b>${esc(w.nameHi)}</b><span>${ORD(w.month)} महीना · last visit ${esc(w.lastVisit)}</span></div>
          ${S.consent[w.id] === 'withdrawn' ? '<span class="chip c-bad">consent withdrawn</span>' : w.due ? '<span class="chip c-due">due</span>' : ''}</button>`).join('');
      h += `</div>`;
      if (mine.length) h += `<div class="lbl pad">मेरे रिकॉर्ड · My records</div>` + mine.map(r => `<div class="mini"><span>${esc(W(r.womanId).nameHi)}</span><span class="chip ${statusChip(r.status)[1]}">${statusChip(r.status)[0]}</span></div>`).join('');
      if (S.smsOut.length) h += `<div class="ph-sms"><div class="lbl">SMS</div>${esc(S.smsOut[0].text)}</div>`;
    } else if (sc === 'consent') {
      const w = W(S.cur.womanId);
      h += phoneHeader('सहमति · Consent', true);
      h += `<div class="ph-body"><div class="who"><div class="av big">${esc(w.first[0])}</div><b>${esc(w.nameHi)}</b><span>${ORD(w.month)} महीना</span></div>
        <button class="play" data-act="play-consent">▶&nbsp; संदेश सुनाएं <small>Play consent message</small></button>
        <p class="consent-text">${esc(consentText(w))}</p>
        <div class="two"><button class="big-btn yes" data-act="consent-yes">हाँ<small>She agrees</small></button><button class="big-btn no" data-act="consent-no">नहीं<small>She says no</small></button></div>
        <p class="fine">Her answer is saved with the time. She can withdraw later through the ASHA or the helpline.</p></div>`;
    } else if (sc === 'record') {
      const w = W(S.cur.womanId); const c = S.cur;
      h += phoneHeader(esc(w.nameHi), true);
      h += `<div class="ph-body">
        <div class="mic-wrap"><button class="mic ${c.recording ? 'on' : ''}" data-act="${c.recording ? 'stop' : 'rec'}" aria-label="Record">${micSvg()}</button>
        <div class="mic-lbl">${c.recording ? `<span id="rec-time">0:00</span> · बोलिए, फिर रोकें` : c.audioKey ? `रिकॉर्ड हो गया · ${c.seconds || ''}s` : 'दबाकर बोलें · Tap and speak'}</div>
        ${c.recording ? '<div class="wave">' + '<i></i>'.repeat(18) + '</div>' : ''}</div>
        <textarea id="note-text" rows="4" placeholder="Words appear here as she speaks. You can also type.">${esc(c.transcript)}</textarea>
        <details class="samples"><summary>Demo: use a sample note</summary>${SEED.samples.map((s, i) => `<button class="sample" data-act="sample" data-i="${i}">${esc(s.label)}</button>`).join('')}</details>
        <div class="lbl">खतरे के संकेत · Danger signs (works without data)</div>
        <div class="dangers">${['bleeding', 'fits', 'headache', 'blurred', 'lowMovement', 'fever'].map(k => `<button class="dg ${c.danger.includes(k) ? 'on' : ''}" data-act="danger" data-k="${k}">${dangerIcon(k)}<span>${SYM(k).hi}</span></button>`).join('')}</div>
        <button class="save" data-act="save">सेव करें · Save visit</button></div>`;
    } else if (sc === 'waiting') {
      const r = S.notes[S.waitingFor]; const q = S.queue.find(n => n.id === S.waitingFor);
      h += phoneHeader('भेजा जा रहा है', true);
      const stages = [['upload', 'Uploading note'], ['asr', 'Speech to text'], ['extract', 'Filling in fields'], ['rules', 'Checklist and danger signs']];
      const done = k => (k === 'upload' ? !!r : r && r.stages.some(s => s.key === k && s.done));
      const active = k => (k === 'upload' ? !r : r && r.stage === k && !done(k));
      h += `<div class="ph-body"><div class="pipe">${stages.map(([k, l]) => `<div class="ps ${done(k) ? 'done' : active(k) ? 'act' : ''}"><span class="b"></span>${l}${k === 'upload' && q ? ` <small>attempt ${q.attempts || 1}</small>` : ''}</div>`).join('')}</div>
        <p class="fine">You can leave this screen. The note is safe on the phone until the server confirms it.</p>
        <button class="ghost" data-act="home">Go back to list</button></div>`;
    } else if (sc === 'pick') {
      const r = S.notes[S.checking]; const a = W(r.womanId), b = W(r.otherWoman);
      h += phoneHeader('यह किसका नोट है?', true);
      h += `<div class="ph-body"><p class="q">नोट में <b>${esc(b.nameHi)}</b> का नाम है, पर आपने <b>${esc(a.nameHi)}</b> चुना था।</p><p class="fine">The note mentions ${esc(b.name)}, but it was saved under ${esc(a.name)}. Nothing is merged until you choose.</p>
        <div class="pick">${[a, b].map(w => `<button class="woman" data-act="pick" data-id="${w.id}"><div class="av">${esc(w.first[0])}</div><div class="wi"><b>${esc(w.nameHi)}</b><span>${ORD(w.month)} महीना · पति ${esc(w.husband)}</span></div></button>`).join('')}</div></div>`;
    } else if (sc === 'followup') {
      const r = S.notes[S.checking]; const m = r.decision.missing[0];
      h += phoneHeader('एक सवाल · One question', true);
      h += `<div class="ph-body"><button class="play" data-act="say" data-t="${esc(m.ask)}">▶&nbsp; ${esc(m.ask)}</button><p class="fine">${esc(m.askEn)} It wasn't in the note.</p>
        <input id="fu-input" class="fu" inputmode="${m.key === 'bp' ? 'text' : 'decimal'}" placeholder="${m.key === 'bp' ? '120/80' : m.key === 'weight' ? 'kg' : ''}">
        <button class="save" data-act="fu-ok">ठीक है · Done</button><button class="ghost" data-act="fu-skip">बाद में बताऊंगी · Tell later</button></div>`;
    } else if (sc === 'readback') {
      const r = S.notes[S.checking]; const w = W(r.womanId); const f = r.fields; const d = r.decision;
      h += phoneHeader('सुनें और जांचें', true);
      h += `<div class="ph-body"><button class="play" data-act="readback">▶&nbsp; फिर से सुनें <small>Play again</small></button>
        <div class="rb"><div class="rb-name">${esc(w.nameHi)}</div>
        ${f.month ? `<div class="rb-f"><span>महीना</span><b>${f.month.value}</b></div>` : ''}
        ${f.bp ? `<div class="rb-f ${f.bp.conf < 0.8 ? 'low' : (f.bp.sys >= 140 || f.bp.dia >= 90) ? 'hot' : ''}"><span>बीपी</span><b>${f.bp.value}</b></div>` : ''}
        ${f.weight ? `<div class="rb-f"><span>वजन</span><b>${f.weight.value} kg</b></div>` : ''}
        ${f.hb ? `<div class="rb-f ${f.hb.value < 7 ? 'hot' : ''}"><span>खून (Hb)</span><b>${f.hb.value}</b></div>` : ''}
        ${(f.symptoms || []).map(k => `<div class="rb-f hot"><span>${dangerIcon(k)}</span><b>${SYM(k).hi}</b></div>`).join('')}
        ${f.ifa ? `<div class="rb-f"><span>आयरन गोली</span><b>दी</b></div>` : ''}</div>
        ${d.flags.length ? `<div class="flagbox">${d.refer ? 'खतरे का संकेत. ANM और डॉक्टर देखेंगे.' : 'ANM एक बार देखेंगी.'}<small>${esc(d.flags[0].text)}</small></div>` : ''}
        <div class="two"><button class="big-btn yes" data-act="rb-ok">सही है<small>Correct</small></button><button class="big-btn no" data-act="rb-bad">कुछ गलत है<small>Something's wrong</small></button></div></div>`;
    } else if (sc === 'done') {
      h += phoneHeader('हो गया', true) + `<div class="ph-body"><p class="q">${esc(S.doneMsg || '')}</p><button class="save" data-act="home">वापस · Back to list</button></div>`;
    }
    el.innerHTML = h;
    $('#net-pill').textContent = { '4g': '4G', '2g': '2G', sms: 'SMS only' }[S.net];
  }

  function micSvg() { return '<svg viewBox="0 0 24 24" width="38" height="38"><path fill="currentColor" d="M12 15a3.5 3.5 0 0 0 3.5-3.5v-6a3.5 3.5 0 1 0-7 0v6A3.5 3.5 0 0 0 12 15Zm6-3.5a1 1 0 1 0-2 0 4 4 0 0 1-8 0 1 1 0 1 0-2 0 6 6 0 0 0 5 5.9V20H8.5a1 1 0 1 0 0 2h7a1 1 0 1 0 0-2H13v-2.6a6 6 0 0 0 5-5.9Z"/></svg>'; }
  function dangerIcon(k) {
    const p = {
      bleeding: '<path d="M12 3c3 4.2 5 7.2 5 10a5 5 0 0 1-10 0c0-2.8 2-5.8 5-10Z"/>',
      fits: '<path d="M13 2 4 14h7l-1 8 9-12h-7l1-8Z"/>',
      headache: '<circle cx="12" cy="11" r="6.5" fill="none" stroke="currentColor" stroke-width="2"/><path d="M9 4l1.5 3M15 4l-1.5 3M12 2v3" stroke="currentColor" stroke-width="2" fill="none"/>',
      blurred: '<path d="M2 12s3.6-6 10-6 10 6 10 6-3.6 6-10 6S2 12 2 12Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="12" r="2.6"/>',
      lowMovement: '<circle cx="12" cy="7" r="3"/><path d="M6 21c0-5 2.5-8.5 6-8.5s6 3.5 6 8.5" fill="none" stroke="currentColor" stroke-width="2"/>',
      fever: '<path d="M10 4a2 2 0 0 1 4 0v9.3a4 4 0 1 1-4 0Z" fill="none" stroke="currentColor" stroke-width="2"/><circle cx="12" cy="17" r="1.8"/>',
      swelling: '<path d="M7 3v9c0 4 2 7 6 8h5c1-2 0-4-3-5l-3-1V3Z" fill="none" stroke="currentColor" stroke-width="2"/>',
    }[k] || '<circle cx="12" cy="12" r="5"/>';
    return `<svg viewBox="0 0 24 24" width="22" height="22" fill="currentColor">${p}</svg>`;
  }

  // ---------- rendering: console ----------
  function renderConsole() {
    const notes = Object.values(S.notes).sort((a, b) => b.receivedAt.localeCompare(a.receivedAt));
    const review = notes.filter(r => r.status === 'anm_review');
    const docq = notes.filter(r => r.status === 'doctor');
    const alertsOpen = S.alerts.filter(a => !a.ack).length;
    const tabs = S.role === 'anm'
      ? [['review', `Review queue`, review.length], ['alerts', 'SMS alerts', alertsOpen], ['records', 'Women & consent'], ['govt', 'Sent to govt systems', S.govt.length], ['audit', 'Audit log']]
      : [['doctor', 'Referrals to approve', docq.length], ['records', 'Women & consent'], ['audit', 'Audit log']];
    if (!tabs.some(t => t[0] === S.tab)) S.tab = tabs[0][0];
    $('#tabs').innerHTML = tabs.map(([k, l, n]) => `<button class="tab ${S.tab === k ? 'on' : ''}" data-tab="${k}">${l}${n ? `<span class="n">${n}</span>` : ''}</button>`).join('');
    $('#role-name').textContent = S.role === 'anm' ? `${SEED.anm.name} · ${SEED.anm.title}` : `${SEED.doctor.name} · ${SEED.doctor.title}`;

    const pane = $('#pane'); let h = '';
    const live = notes.filter(r => r.status === 'processing');
    if (live.length) h += `<div class="live">${live.map(r => `<span><b>Agent</b> working on ${esc(W(r.womanId).name)}: ${esc(r.stages.at(-1)?.label || 'received')}…</span>`).join('')}</div>`;

    if (S.tab === 'review' || S.tab === 'doctor') {
      const list = S.tab === 'review' ? review : docq;
      if (!list.length) h += `<div class="empty">${S.tab === 'review' ? 'Nothing to review. Records the agent is unsure about, and anything with a danger sign, land here.' : 'No referrals waiting. The ANM sends cases here when a rule says referral.'}</div>`;
      else {
        const sel = list.find(r => r.id === S.sel) || list[0]; S.sel = sel.id;
        h += `<div class="split"><div class="qlist">${list.map(r => { const w = W(r.womanId); return `<button class="qi ${r.id === sel.id ? 'on' : ''}" data-sel="${r.id}">
            <b>${esc(w.name)}</b><span>${w.month} mo · ${hhmm(r.receivedAt)}</span><em class="${r.decision?.refer ? 'bad' : 'warn'}">${esc(r.reviewReason || '')}</em></button>`; }).join('')}</div>
          <div class="detail">${detail(sel)}</div></div>`;
      }
    } else if (S.tab === 'alerts') {
      h += S.alerts.length ? S.alerts.map(a => `<div class="alert ${a.ack ? 'ack' : ''}"><div class="ah"><b>${hhmm(a.t)}</b><span>${esc(a.via)}</span></div><code>${esc(a.text)}</code>
        ${a.ack ? `<div class="fine">Called back · logged</div>` : `<button class="btn" data-ack="${a.id}">I've called the ASHA</button>`}</div>`).join('')
        : `<div class="empty">No SMS alerts. When an ASHA taps a danger sign, it reaches here by SMS even with no mobile data.</div>`;
    } else if (S.tab === 'records') {
      h += `<table class="tbl"><thead><tr><th>Woman</th><th>Month</th><th>ID used</th><th>Consent</th><th>Visits</th><th></th></tr></thead><tbody>`;
      h += SEED.women.map(w => { const n = notes.filter(r => r.womanId === w.id).length; const c = S.consent[w.id];
        return `<tr><td><b>${esc(w.name)}</b><br><small>w/o ${esc(w.husband)}</small></td><td>${w.month}</td><td><small>${w.abha ? 'ABHA ' + esc(w.abha) : esc(w.rch) + '<br>(no ABHA yet)'}</small></td>
          <td>${c === 'yes' ? '<span class="chip c-ok">given</span>' : c === 'no' ? '<span class="chip c-rev">declined</span>' : c === 'withdrawn' ? '<span class="chip c-bad">withdrawn</span>' : '<span class="chip">not asked</span>'}</td>
          <td>${n}</td><td>${c === 'yes' ? `<button class="link" data-withdraw="${w.id}">Withdraw consent</button>` : ''}</td></tr>`; }).join('');
      h += `</tbody></table><p class="fine pad">The ANM sees only her sub-centre. GPS and contacts are never collected. Audio is deleted 30 days after a record is checked.</p>`;
    } else if (S.tab === 'govt') {
      h += S.govt.length ? S.govt.map(g => `<details class="gov"><summary><b>${esc(g.woman)}</b> → ${esc(g.target)}<span>${hhmm(g.t)}</span></summary><pre>${esc(JSON.stringify(g.bundle, null, 2))}</pre></details>`).join('')
        : `<div class="empty">Nothing sent yet. Only confirmed or approved records are pushed, as FHIR-style bundles, to mock ABHA / state RCH endpoints.</div>`;
    } else if (S.tab === 'audit') {
      h += `<table class="tbl audit"><thead><tr><th>Time</th><th>Who</th><th>What</th><th>Note</th></tr></thead><tbody>${S.audit.map(a => `<tr><td>${hhmm(a.t)}</td><td>${esc(a.who)}</td><td>${esc(a.what)}</td><td><small>${esc(a.noteId)}</small></td></tr>`).join('')}</tbody></table>`;
    }
    pane.innerHTML = h;
  }

  function highlight(text, spans) {
    if (!spans?.length) return esc(text);
    const s = [...spans].sort((a, b) => a.start - b.start); let out = '', i = 0;
    for (const sp of s) { if (sp.start < i) continue; out += esc(text.slice(i, sp.start)) + `<mark class="m-${sp.field}">` + esc(text.slice(sp.start, sp.end)) + '</mark>'; i = sp.end; }
    return out + esc(text.slice(i));
  }
  function detail(r) {
    const w = W(r.womanId); const f = r.fields || {}; const d = r.decision || { flags: [] };
    const conf = c => `<span class="conf"><i style="width:${Math.round((c ?? 0) * 100)}%" class="${c < 0.8 ? 'lo' : ''}"></i></span>`;
    const row = (k, label, val, c, editable = true) => `<tr><td>${label}</td><td>${editable ? `<input data-edit="${k}" value="${esc(val ?? '')}" placeholder="—">` : esc(val ?? '—')}</td><td>${c != null ? conf(c) : ''}${f[k]?.editedBy ? '<small> edited</small>' : ''}</td></tr>`;
    const url = r.audioKey && audioUrls[r.audioKey];
    return `<div class="dh"><div><h3>${esc(w.name)} <small>${w.month} months · w/o ${esc(w.husband)} · ${w.abha ? 'ABHA linked' : 'RCH ' + esc(w.rch)}</small></h3>
        <div class="fine">From ${esc(SEED.asha.name)} · recorded ${hhmm(r.createdAt)} · received ${hhmm(r.receivedAt)} · ${r.audioKB} KB · extracted by ${r.extractor === 'llm' ? 'LLM' : 'patterns'}</div></div></div>
      <div class="cols"><div><div class="lbl">What the ASHA said</div><div class="transcript">${highlight(r.transcript, r.spans)}</div>
        ${url ? `<audio controls src="${url}"></audio>` : `<div class="fine">${r.withdrawn ? 'Audio deleted (consent withdrawn).' : 'No audio in this demo note (typed or sample text).'}</div>`}
        ${r.ashaConfirmed === false ? '<div class="flag warn">ASHA said the readback was wrong</div>' : r.ashaConfirmed ? '<div class="fine ok">ASHA confirmed the readback</div>' : ''}</div>
      <div><div class="lbl">Fields · you can correct them</div><table class="ftbl">
        ${row('month', 'Month', f.month?.value, f.month?.conf)}${row('bp', 'BP', f.bp?.value, f.bp?.conf)}${row('weight', 'Weight (kg)', f.weight?.value, f.weight?.conf)}${row('hb', 'Hb', f.hb?.value, f.hb?.conf)}
        <tr><td>Symptoms</td><td colspan="2">${(f.symptoms || []).map(k => `<span class="chip c-bad">${SYM(k).label}</span>`).join(' ') || '<small>none</small>'}</td></tr></table>
        <div class="lbl">Why it's here</div>${d.flags.map(x => `<div class="flag ${x.level === 'refer' ? 'bad' : 'warn'}"><code>${x.code}</code> ${esc(x.text)}</div>`).join('') || '<div class="fine">Low confidence on a field</div>'}
        <div class="acts">${S.tab === 'doctor'
          ? `<button class="btn primary" data-doc="${r.id}" data-ok="1">Approve referral, book teleconsult</button><button class="btn" data-doc="${r.id}" data-ok="0">Not needed, recheck in a week</button>`
          : `<button class="btn primary" data-approve="${r.id}">${d.refer ? 'Checked. Send to doctor' : 'Approve and save'}</button>`}</div>
        <p class="fine">${S.tab === 'doctor' ? 'Nothing is referred without your approval.' : 'Nothing is saved to government systems until a person approves it.'}</p></div></div>`;
  }

  function renderTop() {
    document.querySelectorAll('[data-net]').forEach(b => b.classList.toggle('on', b.dataset.net === S.net));
    document.querySelectorAll('[data-role]').forEach(b => b.classList.toggle('on', b.dataset.role === S.role));
  }
  function renderAll() { renderPhone(); renderConsole(); renderTop(); }

  // ---------- events ----------
  document.addEventListener('click', e => {
    const t = e.target.closest('[data-act],[data-net],[data-role],[data-tab],[data-sel],[data-approve],[data-doc],[data-ack],[data-withdraw]');
    if (!t) return;
    const a = t.dataset.act;
    if (t.dataset.net) { S.net = t.dataset.net; log('Demo', `Network set to ${S.net === 'sms' ? 'no data (SMS only)' : S.net.toUpperCase()}`); save(); renderAll(); pump(); return; }
    if (t.dataset.role) { S.role = t.dataset.role; S.tab = S.role === 'anm' ? 'review' : 'doctor'; renderAll(); return; }
    if (t.dataset.tab) { S.tab = t.dataset.tab; renderConsole(); return; }
    if (t.dataset.sel) { S.sel = t.dataset.sel; renderConsole(); return; }
    if (t.dataset.approve) return anmApprove(t.dataset.approve);
    if (t.dataset.doc) return doctorDecide(t.dataset.doc, t.dataset.ok === '1');
    if (t.dataset.ack) { const al = S.alerts.find(x => x.id === t.dataset.ack); al.ack = true; log('ANM ' + SEED.anm.name, 'Called the ASHA back about the SMS alert', al.noteId); save(); renderConsole(); return; }
    if (t.dataset.withdraw) return withdrawConsent(t.dataset.withdraw);
    switch (a) {
      case 'home': if (S.cur?.recording) stopRecording(); speechSynthesis.cancel(); S.screen = 'home'; S.cur = null; renderPhone(); break;
      case 'visit': openVisit(t.dataset.id); break;
      case 'play-consent': speak(consentText(W(S.cur.womanId))); break;
      case 'consent-yes': consent(true); break;
      case 'consent-no': consent(false); break;
      case 'rec': startRecording(); break;
      case 'stop': stopRecording(); break;
      case 'sample': { const s = SEED.samples[+t.dataset.i]; S.cur.transcript = s.text; S.cur.seconds = 14; renderPhone(); break; }
      case 'danger': toggleDanger(t.dataset.k); break;
      case 'save': saveNote(); break;
      case 'check': openCheck(t.dataset.id); break;
      case 'pick': pickWoman(t.dataset.id); break;
      case 'say': speak(t.dataset.t); break;
      case 'fu-ok': answerFollowup(false); break;
      case 'fu-skip': answerFollowup(true); break;
      case 'readback': { const r = S.notes[S.checking]; speak(Engine.readbackHindi(W(r.womanId), r.fields, r.decision)); break; }
      case 'rb-ok': case 'rb-bad': {
        const r = S.notes[S.checking]; speechSynthesis.cancel(); server.finalize(r.id, a === 'rb-ok');
        S.doneMsg = r.status === 'saved' ? 'रिकॉर्ड सेव हो गया। ₹' + SEED.incentivePerVisit + ' जुड़ गए। (Saved and synced.)' : r.decision.refer ? 'खतरे का संकेत है। ANM और डॉक्टर अभी देखेंगे। (Sent to ANM, doctor will decide on referral.)' : 'ANM एक बार देख लेंगी। (Sent to ANM to check.)';
        S.screen = 'done'; renderAll(); break;
      }
    }
  });
  document.addEventListener('input', e => { if (e.target.id === 'note-text' && S.cur) S.cur.transcript = e.target.value; });
  document.addEventListener('keydown', e => {
    if (S.screen === 'readback' && (e.key === '1' || e.key === '2')) document.querySelector(`[data-act="${e.key === '1' ? 'rb-ok' : 'rb-bad'}"]`)?.click();
  });
  $('#reset').addEventListener('click', () => { if (confirm('Reset the demo data?')) { localStorage.removeItem(KEY); S = fresh(); renderAll(); } });
  $('#settings').addEventListener('click', () => {
    const k = prompt('Optional: paste a Groq API key (free tier) to use an LLM for field extraction. It stays in this browser only. Leave empty to use the built-in pattern extractor.', S.groqKey || '');
    if (k !== null) { S.groqKey = k.trim(); save(); toast(S.groqKey ? 'LLM extraction on' : 'Using pattern extraction'); }
  });
  window.addEventListener('online', () => pump());
  speechSynthesis?.getVoices();

  renderAll(); pump();
})();
