# BolKhata

A voice-first credit ledger (udhaar khata) for India's kirana shopkeepers. Speak an entry in Hindi, Hinglish or English, confirm it, and the ledger updates. No typing, no login, no API keys.

## Run with Docker (one command)
```
docker compose up --build
```
Open http://localhost:3000 in Chrome or Edge and allow the microphone.

No Docker? Open `index.html` in Chrome, or serve the folder with `python -m http.server 3000`.

## Try these (Hindi mode)
- "रमेश जी ने 250 का सामान लिया", then say "हाँ" (adds credit)
- "रमेश ने सौ रुपये दिए" (records a payment)
- "रमेश का कितना बाकी है"
- "आज किस किस का बाकी है"
- "रमेश को याद दिलाओ" (opens a pre-filled WhatsApp reminder)

The same works in English ("Ramesh took 250 rupees of goods") and Hinglish. A typing box is provided if the mic is unavailable.

## How it handles messy input
- Repeats name, amount and type back, and never saves without confirmation
- Low confidence or silence: asks to repeat, then points to the typing box
- Spoken numbers ("do sau pachaas", "ढाई सौ", "two fifty") become digits
- Similar names (Ramesh vs Rakesh) trigger a one-tap choice
- 30-second Undo after each entry
- Spoken and written replies in Hindi or English

## Files
- `index.html`: screen layout
- `style.css`: notebook-style design, large touch targets
- `parser.js`: understands the spoken sentence (name, amount, type, intent)
- `app.js`: speech in and out, confirmation flow, ledger, storage
- `test.js`: parser tests, run with `node test.js`
- `Dockerfile`, `docker-compose.yml`: serve the app on port 3000
- `.env.example`: documents that no environment variables or keys are needed

## Dependencies and fallbacks
Speech recognition uses the browser's Web Speech API (Chrome or Edge). If it is unavailable or becomes paid, the typing box keeps the app usable, and the recognizer can be swapped for an on-device or open model without changing the ledger code.

Data is stored in the browser's localStorage. No backend, no secrets.
