# Awaaz

**Live demo:** https://starry-light.github.io/Awaaz/ (opens with a guided tour)  
**Demo video (under 3 min):** [Google Drive](https://drive.google.com/drive/folders/1Saxt55OvaXx9nCjPKIKiJERRCHXkb8Fj?usp=sharing)

Round 1 prototype for Code Relay 5.0 (IIT Bhubaneswar), Web2 track, AI for Bharat, sub-track 02 (Healthcare). Team Phoenix.

ASHA workers usually write every home visit in a paper register and then type it all again into an app at night. Awaaz lets the ASHA record a visit by talking for about 45 seconds. The note waits on the phone until there's signal. A server then turns it into fields, checks them against the antenatal checklist, and reads the record back to her. Anything unclear or risky goes to the ANM, and a doctor has to approve any referral.

This repo is a working demo of that flow. The left side of the page is the ASHA's phone and the right side is the health centre console (ANM and PHC doctor). The "server" runs inside the browser so the demo works anywhere without keys or a backend.

**All data here is made up.** None of the women, IDs or ABHA numbers are real.

## Running it

It's plain HTML, CSS and JS with no build step and no dependencies.

```
cd awaaz
python -m http.server 8765
```

Then open http://localhost:8765 in Chrome or Edge. Opening `index.html` directly mostly works too, but the microphone needs `localhost` or https.

To run the extraction and rule tests:

```
node tests/engine.test.js
```

## What you can try

The page opens with a guided tour that walks you through all of this step by step. You can restart it with **Guided tour** in the top bar.


1. **Normal visit.** Tap Sunita, play the consent message, tap हाँ (she agrees). Record a note or open "Demo: use a sample note" and pick "Sunita: high BP + headache". Save it. You'll see the upload and processing steps, then the readback. In Chrome the readback is spoken in Hindi.
2. **ANM and doctor.** The record lands in the ANM's review queue with the matched words highlighted, a confidence bar for each field, and the rule that fired (`ANC-PE`). The ANM can correct a field and send it on. Switch the console to "PHC doctor" to approve the referral. The ASHA gets an SMS, and the record shows up under "Sent to govt systems" as a FHIR-style bundle.
3. **No signal.** Set the phone network to "No data" and save a visit. It stays on the phone ("भेजना बाकी: 1"). If you tap a danger sign such as bleeding, an SMS alert reaches the ANM straight away, because SMS works without data.
4. **Weak signal.** Switch to "Weak 2G". Uploads sometimes get cut off, or go through with the reply lost. The phone retries, and the server ignores a second copy of the same note ID. The audit log shows all of this.
5. **Wrong woman.** Open Rekha but use Sunita's sample note. The system sees Sunita's name in a note saved under Rekha and asks the ASHA to pick. Nothing gets merged on its own.
6. **Misheard number.** Use the "Misheard BP" sample (BP 14 by 90). The range check catches it, the field shows up underlined on the readback, and it goes to the ANM.
7. **Missing field.** Puja's sample has no weight. The ASHA gets asked one question, and she can answer it or skip it so the ANM fills it in later.
8. **Consent.** Under "Women & consent" you can withdraw a woman's consent. Her visit details and audio are wiped and only the visit count stays.

## How it's put together

| File | What it does |
| --- | --- |
| `js/engine.js` | Field extraction from Hindi / Hinglish / Devanagari notes, and the antenatal rules. The rules are plain code with no AI, so they give the same answer every time. |
| `js/app.js` | The phone screens, the offline queue and retry logic, the simulated server pipeline, and the ANM and doctor console. |
| `js/data.js` | Synthetic women, ASHA and sample notes. |
| `tests/engine.test.js` | Checks the extractor and rules on the sample notes. |

In the demo, speech to text uses the browser's built-in speech recognition (Chrome, `hi-IN`). Field extraction is pattern-based by default. The code can also call an LLM through Groq's free tier (set `groqKey` in the app state), in which case an LLM (`llama-3.1-8b-instant`, JSON output only) does the extraction first, with the patterns as a fallback. The key is kept in your browser and never leaves it except to call Groq.

### What changes for the pilot

The real system splits this into an Android app and a server in India:

- **Phone:** Android (Kotlin, Room/SQLite queue, under 15 MB), plus a toll-free IVR and SMS gateway for keypad phones.
- **Server:** FastAPI and Postgres with a Redis job queue. TrueForge (TrueFoundry's open-source agent harness) runs the pipeline steps and the human checkpoints.
- **Speech to text:** AI4Bharat IndicConformer for Odia and Hindi, with Bhashini as a fallback.
- **Field extraction:** Qwen2.5-7B, restricted to a JSON schema.
- **Readback:** AI4Bharat Indic Parler-TTS, in Odia.
- **Government systems:** ABHA/ABDM, state RCH, Swasth Bharat Portal and eSanjeevani through their APIs. They are mocked here.

The browser's speech recognition sends audio to the browser vendor, which is fine for a demo with made-up notes but not for real patients. That's why the pilot uses a self-hosted model.

## Known gaps

- The pattern extractor only knows the phrases in the sample notes and close variations. Real dialect speech (Desia, Sambalpuri) is the biggest open question. We'd test on 200 recorded Odia notes before any field use.
- The incentive amount (₹100 per verified visit) is illustrative, not the actual NHM rate.
- The IVR flow for keypad phones is designed but not built in this demo.
- Odia readback isn't in the demo yet. The UI and readback are in Hindi because that's what browser TTS supports well.

## Licence

MIT
