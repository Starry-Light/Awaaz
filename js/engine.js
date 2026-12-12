// Field extraction + antenatal rule checks.
// Extraction is pattern-based so the demo runs with no keys and no network.
// If a Groq key is set (free tier), an LLM pass is tried first and this is the fallback.

(function (global) {
  const NUM_WORDS = {
    ek: 1, do: 2, teen: 3, char: 4, chaar: 4, paanch: 5, panch: 5, chhe: 6, che: 6, chhah: 6, saat: 7, sat: 7, aath: 8, ath: 8, nau: 9,
    'एक': 1, 'दो': 2, 'तीन': 3, 'चार': 4, 'पांच': 5, 'पाँच': 5, 'छह': 6, 'छः': 6, 'सात': 7, 'आठ': 8, 'नौ': 9,
  };
  const ORDINALS = {
    pehla: 1, pahla: 1, dusra: 2, doosra: 2, teesra: 3, tisra: 3, chautha: 4, chotha: 4, paanchva: 5, panchva: 5, chhatha: 6, chhata: 6,
    saatva: 7, satva: 7, aathva: 8, athva: 8, nauva: 9,
    'पहला': 1, 'दूसरा': 2, 'तीसरा': 3, 'चौथा': 4, 'पांचवा': 5, 'पांचवां': 5, 'छठा': 6, 'सातवा': 7, 'सातवां': 7, 'आठवा': 8, 'आठवां': 8, 'नौवां': 9,
  };

  const SYMPTOMS = [
    { key: 'swelling', label: 'Swelling (feet/face)', hi: 'सूजन', re: /(soo?jan|sujan|सूजन|swelling)/i },
    { key: 'headache', label: 'Headache', hi: 'सिर दर्द', re: /(sar|sir)\s*(me|mein)?\s*dard|सिर\s*(में)?\s*दर्द|headache/i },
    { key: 'blurred', label: 'Blurred vision', hi: 'धुंधला दिखना', re: /(dhundh?la|धुंधला|blurr?)/i },
    { key: 'bleeding', label: 'Bleeding', hi: 'खून आना', re: /(khoon\s*(aa|gir)|bleeding|ब्लीडिंग|खून\s*(आ|गिर))/i },
    { key: 'fits', label: 'Fits / convulsions', hi: 'दौरा', re: /(daura|jhatke|दौरा|झटके|fits)/i },
    { key: 'fever', label: 'Fever', hi: 'बुखार', re: /(bukhar|bukhaar|बुखार|fever)/i },
    { key: 'lowMovement', label: 'Baby moving less', hi: 'बच्चा कम हिल रहा', re: /(bachch?a\s*(kam|nahi|nahin)\s*hil|बच्चा\s*(कम|नहीं)\s*हिल|movement\s*kam)/i },
  ];

  const NEG = /^\s*(nahi|nahin|nahi\s*hai|नहीं|नही|no)\b/i;

  function numFrom(word) {
    if (!word) return null;
    const w = word.toLowerCase();
    if (/^\d+(\.\d+)?$/.test(w)) return parseFloat(w);
    return NUM_WORDS[w] ?? null;
  }

  function extract(text, knownNames) {
    const t = ' ' + text + ' ';
    const fields = {};
    const spans = [];
    const mark = (m, field) => { if (m) spans.push({ start: m.index, end: m.index + m[0].length, field }); };

    // month of pregnancy
    let m = t.match(/(\d{1,2}|[a-z]+|[ऀ-ॿ]+)\s*(va|vaan|wa|waan|th|वां|वा)?\s*(mahin[aea]?|month|महीना|महीने|माह)/i);
    if (m) {
      const base = m[1].toLowerCase();
      let v = numFrom(base);
      if (v == null) v = ORDINALS[base] ?? numFrom(base.replace(/(vaan|waan|van|vaa|va|wa|an)$/, '')) ?? ORDINALS[base.replace(/n$/, '')] ?? null;
      if (v != null) { fields.month = { value: v, conf: /\d/.test(base) ? 0.95 : 0.88 }; mark(m, 'month'); }
    }
    if (!fields.month) {
      const o = Object.keys(ORDINALS).find(k => new RegExp('(^|\\s)' + k + 'n?(\\s|$)', 'i').test(t));
      if (o) fields.month = { value: ORDINALS[o], conf: 0.75 };
    }

    // BP 140 by 90 / 140/90 / बीपी 140 बाय 90
    m = t.match(/(\d{2,3})\s*(by|bye|baay|\/|over|बाय|बटा|पर)\s*(\d{2,3})/i);
    if (m) { fields.bp = { value: `${m[1]}/${m[3]}`, sys: +m[1], dia: +m[3], conf: 0.93 }; mark(m, 'bp'); }

    // weight
    m = t.match(/(\d{2,3}(\.\d)?)\s*(kilo|kg|किलो|kilogram)/i);
    if (m) { fields.weight = { value: parseFloat(m[1]), conf: 0.92 }; mark(m, 'weight'); }

    // haemoglobin
    m = t.match(/(hb|h\.b\.|hemoglobin|haemoglobin|हीमोग्लोबिन|एचबी|खून)\s*(level|लेवल)?\s*(\d{1,2}(\.\d)?)/i);
    if (m) { fields.hb = { value: parseFloat(m[3]), conf: 0.9 }; mark(m, 'hb'); }

    // symptoms with simple negation ("soojan nahi hai")
    fields.symptoms = [];
    for (const s of SYMPTOMS) {
      const sm = t.match(s.re);
      if (!sm) continue;
      const after = t.slice(sm.index + sm[0].length, sm.index + sm[0].length + 12);
      if (NEG.test(after)) continue;
      fields.symptoms.push(s.key);
      mark(sm, 'symptom');
    }
    if (/(koi\s*(dikkat|problem|takleef)\s*nahi|कोई\s*(दिक्कत|परेशानी)\s*नहीं)/i.test(t) && fields.symptoms.length === 0) {
      fields.noComplaints = true;
    }

    // IFA / TT
    m = t.match(/(iron|ifa|आयरन|आइरन)\s*(ki|की)?\s*(goli|tablet|गोली)/i);
    if (m) { fields.ifa = { value: true, conf: 0.9 }; mark(m, 'ifa'); }
    m = t.match(/(tt|td|tika|teeka|टीका|injection|इंजेक्शन)/i);
    if (m) { fields.tt = { value: true, conf: 0.8 }; mark(m, 'tt'); }

    // names mentioned (used to catch a note recorded against the wrong woman)
    const mentioned = [];
    for (const n of knownNames || []) {
      const parts = [n.first, ...(n.alt || [])];
      for (const p of parts) {
        const re = new RegExp('(^|\\s)' + p + '(\\s|$|ji|[,.।])', 'i');
        const nm = t.match(re);
        if (nm) { mentioned.push(n.id); spans.push({ start: nm.index, end: nm.index + nm[0].length, field: 'name' }); break; }
      }
    }
    fields.mentioned = [...new Set(mentioned)];
    spans.forEach(s => { s.start = Math.max(0, s.start - 1); s.end = s.end - 1; });
    return { fields, spans, source: 'patterns' };
  }

  // ---------- rules (deterministic, no AI) ----------
  const REQUIRED = [
    { key: 'month', ask: 'कौन सा महीना चल रहा है?', askEn: 'Which month of pregnancy?' },
    { key: 'bp', ask: 'बीपी कितना है?', askEn: 'What was the BP?' },
    { key: 'weight', ask: 'वजन कितना है?', askEn: 'What was her weight (kg)?' },
  ];

  const RANGES = {
    month: [1, 10], weight: [30, 120], hb: [3, 18],
  };

  function check(f) {
    const flags = [];
    const missing = REQUIRED.filter(r => !f[r.key]);
    const lowConf = [];

    for (const [k, [lo, hi]] of Object.entries(RANGES)) {
      if (f[k] && (f[k].value < lo || f[k].value > hi)) { f[k].conf = 0.3; lowConf.push(k); flags.push({ level: 'review', code: 'RANGE_' + k.toUpperCase(), text: `${k} value ${f[k].value} is outside the normal range, probably misheard` }); }
    }
    if (f.bp && (f.bp.sys < 70 || f.bp.sys > 220 || f.bp.dia < 40 || f.bp.dia > 140 || f.bp.dia >= f.bp.sys)) {
      f.bp.conf = 0.3; lowConf.push('bp');
      flags.push({ level: 'review', code: 'RANGE_BP', text: `BP ${f.bp.value} doesn't look possible, probably misheard` });
    }
    for (const [k, v] of Object.entries(f)) if (v && v.conf !== undefined && v.conf < 0.8 && !lowConf.includes(k)) lowConf.push(k);

    const s = new Set(f.symptoms || []);
    const highBP = f.bp && f.bp.conf >= 0.5 && (f.bp.sys >= 140 || f.bp.dia >= 90);
    const veryHighBP = f.bp && f.bp.conf >= 0.5 && (f.bp.sys >= 160 || f.bp.dia >= 110);
    if (veryHighBP) flags.push({ level: 'refer', code: 'ANC-BP2', text: 'BP 160/110 or above: urgent referral' });
    else if (highBP && (s.has('headache') || s.has('blurred') || s.has('swelling')))
      flags.push({ level: 'refer', code: 'ANC-PE', text: 'High BP with headache, blurred vision or swelling: possible pre-eclampsia, refer' });
    else if (highBP) flags.push({ level: 'review', code: 'ANC-BP1', text: 'BP 140/90 or above: recheck within a week' });
    if (s.has('bleeding')) flags.push({ level: 'refer', code: 'ANC-BLEED', text: 'Bleeding in pregnancy: urgent referral' });
    if (s.has('fits')) flags.push({ level: 'refer', code: 'ANC-FITS', text: 'Fits: emergency referral' });
    if (s.has('lowMovement') && (f.month?.value || 0) >= 6) flags.push({ level: 'refer', code: 'ANC-FM', text: 'Baby moving less after month 6: refer for check-up' });
    if (s.has('fever')) flags.push({ level: 'review', code: 'ANC-FEVER', text: 'Fever: ANM to follow up' });
    if (f.hb && f.hb.conf >= 0.5) {
      if (f.hb.value < 7) flags.push({ level: 'refer', code: 'ANC-HB7', text: 'Hb below 7: severe anaemia, refer' });
      else if (f.hb.value < 10) flags.push({ level: 'review', code: 'ANC-HB10', text: 'Hb 7 to 10: moderate anaemia, check IFA is being taken' });
    }
    const refer = flags.some(x => x.level === 'refer');
    const needsReview = refer || flags.length > 0 || lowConf.length > 0;
    return { flags, missing, lowConf, refer, needsReview };
  }

  // ---------- optional LLM pass (Groq free tier) ----------
  async function llmExtract(text, key) {
    const body = {
      model: 'llama-3.1-8b-instant',
      temperature: 0,
      response_format: { type: 'json_object' },
      messages: [
        { role: 'system', content: 'You turn an ASHA worker\'s Hindi/Hinglish antenatal visit note into JSON. Only use what is said. Keys: month (int|null), bp_sys (int|null), bp_dia (int|null), weight_kg (number|null), hb (number|null), symptoms (array of: swelling, headache, blurred, bleeding, fits, fever, lowMovement), ifa_given (bool|null), tt_given (bool|null). Never guess.' },
        { role: 'user', content: text },
      ],
    };
    const r = await fetch('https://api.groq.com/openai/v1/chat/completions', {
      method: 'POST', headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + key }, body: JSON.stringify(body),
    });
    if (!r.ok) throw new Error('LLM ' + r.status);
    const j = JSON.parse((await r.json()).choices[0].message.content);
    const f = { symptoms: (j.symptoms || []).filter(x => SYMPTOMS.some(s => s.key === x)) };
    if (j.month) f.month = { value: j.month, conf: 0.9 };
    if (j.bp_sys && j.bp_dia) f.bp = { value: `${j.bp_sys}/${j.bp_dia}`, sys: j.bp_sys, dia: j.bp_dia, conf: 0.9 };
    if (j.weight_kg) f.weight = { value: j.weight_kg, conf: 0.9 };
    if (j.hb) f.hb = { value: j.hb, conf: 0.88 };
    if (j.ifa_given) f.ifa = { value: true, conf: 0.85 };
    if (j.tt_given) f.tt = { value: true, conf: 0.8 };
    return f;
  }

  function readbackHindi(woman, f, decision) {
    const parts = [`${woman.nameHi}`];
    if (f.month) parts.push(`${f.month.value} महीना`);
    if (f.bp) parts.push(`बीपी ${f.bp.sys} बाय ${f.bp.dia}`);
    if (f.weight) parts.push(`वजन ${f.weight.value} किलो`);
    if (f.hb) parts.push(`खून ${f.hb.value}`);
    const sy = (f.symptoms || []).map(k => SYMPTOMS.find(s => s.key === k).hi);
    if (sy.length) parts.push(sy.join(', '));
    let tail = 'सही है तो एक दबाएं।';
    if (decision.refer) tail = 'यह खतरे का संकेत है। रिकॉर्ड ए एन एम को भेजा जाएगा। ' + tail;
    return parts.join('। ') + '। ' + tail;
  }

  global.Engine = { extract, check, llmExtract, readbackHindi, SYMPTOMS, REQUIRED };
})(typeof window !== 'undefined' ? window : globalThis);
