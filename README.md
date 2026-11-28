# BolKhata

A voice-first credit ledger (udhaar khata) for India's kirana shopkeepers. Speak an entry in Hindi, Hinglish, English, Marathi or Tamil, confirm it, and the ledger updates. No typing, no login, no API keys.

## Run it
Open `index.html` in Chrome or Edge on desktop or Android. Allow microphone access. Voice input uses the browser's Web Speech API, so Chrome or Edge is recommended. A text box is provided as a fallback.

## Try these
- "Ramesh ji ne 250 rupaye ka saman liya" (adds credit, then says "Haan")
- "Ramesh ne 100 rupaye diye" (records a payment)
- "Ramesh ka kitna baaki hai?"
- "Aaj kis kis ka paisa baaki hai?"
- "Ramesh ko yaad dilao" (opens a pre-filled WhatsApp reminder)

## How it handles messy input
- Always repeats name, amount and type back, and never saves without confirmation
- Low confidence or silence: asks to repeat, then points to the typed fallback
- Spoken numbers ("do sau pachaas", "dhai sau", "two fifty") are converted to digits
- Similar names (Ramesh vs Rakesh) trigger a one-tap choice
- 30-second Undo after each entry

## Tech
Single HTML file. Data stays in the browser's localStorage. No backend, no secrets.

## Run with Docker
```
docker compose up --build
```
Then open http://localhost:8080 (the mic works on localhost in Chrome).
