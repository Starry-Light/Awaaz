// node tests/engine.test.js
global.window = global;
require('../js/engine.js');
require('../js/data.js');

let fails = 0;
function expect(name, cond) { console.log((cond ? 'ok   ' : 'FAIL ') + name); if (!cond) fails++; }
const run = i => { const s = SEED.samples[i]; const e = Engine.extract(s.text, SEED.women); return { f: e.fields, d: Engine.check(e.fields) }; };

let r = run(0);
expect('Sunita: month 7', r.f.month?.value === 7);
expect('Sunita: BP 140/90', r.f.bp?.sys === 140 && r.f.bp?.dia === 90);
expect('Sunita: pre-eclampsia rule', r.d.flags.some(x => x.code === 'ANC-PE') && r.d.refer);

r = run(1);
expect('Rekha: no flags, nothing missing', r.d.flags.length === 0 && r.d.missing.length === 0 && !r.d.needsReview);
expect('Rekha: IFA given', r.f.ifa?.value === true);

r = run(2);
expect('Puja: weight missing', r.d.missing.some(m => m.key === 'weight'));
expect('Puja: reduced movement after month 6', r.d.flags.some(x => x.code === 'ANC-FM'));

r = run(3);
expect('Anita (Devanagari): Hb 6.8, severe anaemia', r.f.hb?.value === 6.8 && r.d.flags.some(x => x.code === 'ANC-HB7'));

r = run(4);
expect('Misheard BP goes to review', r.d.flags.some(x => x.code === 'RANGE_BP') && r.d.lowConf.includes('bp'));

const neg = Engine.extract('Rekha chautha mahina, soojan nahi hai, BP 110 by 70, wajan 50 kilo', SEED.women);
expect('Negation: "soojan nahi" is not a symptom', !neg.fields.symptoms.includes('swelling'));

const wrong = Engine.extract(SEED.samples[0].text, SEED.women);
expect('Name detection finds Sunita', wrong.fields.mentioned.includes('w1'));

console.log(fails ? `\n${fails} failed` : '\nall passed');
process.exit(fails ? 1 : 0);
