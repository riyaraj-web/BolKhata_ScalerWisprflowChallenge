"use strict";
/*
 * BolKhata: voice-first udhaar ledger for kirana shopkeepers.
 * Everything runs in the browser. No backend, no login, no API keys.
 * Parsing lives in parser.js; this file handles speech, screens and storage.
 */

const STORAGE_KEY = "bolkhata_v2";
const UNDO_MS = 30000;
const LISTEN_MS = 7000;
const LOW_CONFIDENCE = 0.4;

/* Replies exist in Hindi and English. Marathi uses Hindi, Tamil uses English. */
const REPLY_LANG = { "hi-IN": "hi", "mr-IN": "hi", "en-IN": "en", "ta-IN": "en" };

const STRINGS = {
  hi: {
    tagline: "बोलिए, खाता अपने आप लिख जाएगा",
    tap: "माइक दबाइए और बोलिए",
    hint: "उदाहरण: “रमेश जी ने 250 का सामान लिया” · “रमेश का कितना बाकी है?” · “आज किस किस का बाकी है?” · “रमेश को याद दिलाओ”",
    placeholder: "या यहाँ लिखिए (माइक न चले तो)",
    send: "भेजें",
    ledger: "खाता",
    empty: "अभी कोई एंट्री नहीं है। माइक दबाकर पहली एंट्री बोलिए।",
    yes: "हाँ",
    no: "नहीं",
    remind: "याद दिलाओ",
    undo: "वापस लें",
    clear: "चुकता",
    credit: "उधार दिया",
    payment: "पेमेंट मिला",
    newCustomer: "नया ग्राहक",
    toPayment: "पेमेंट है",
    toCredit: "उधार है",
    listening: "बोलिए, मैं सुन रहा हूँ…",
    noSpeech: "इस ब्राउज़र में आवाज़ नहीं चलती। नीचे लिखिए या Chrome इस्तेमाल कीजिए।",
    permission: "कृपया माइक की अनुमति दीजिए।",
    retry: "माफ़ कीजिए, दोबारा बोलिए।",
    noisy: "दुकान में शोर हो तो फ़ोन पास रखिए।",
    silent: "कुछ सुनाई नहीं दिया। दोबारा बोलिए।",
    keypad: "नीचे लिख भी सकते हैं।",
    needName: "नाम समझ नहीं आया। दोबारा बोलिए।",
    needAmount: (n) => `${n} के कितने रुपये? दोबारा बोलिए।`,
    confirm: (n, a, t) => `${n}, ${a} रुपये ${t === "credit" ? "उधार" : "जमा"}। सही है?`,
    saved: (n, b) => `हो गया। ${n} का कुल ${b} रुपये बाकी है।`,
    toast: (n, a) => `${n} ${inr(a)} लिखा गया`,
    cancelled: "ठीक है, नहीं लिखा। दोबारा बोलिए।",
    undone: "एंट्री हटा दी गई।",
    owing: (list) => `बाकी है: ${list}`,
    nobody: "अभी किसी का पैसा बाकी नहीं है।",
    balance: (n, b) => (b > 0 ? `${n} का ${b} रुपये बाकी है।` : `${n} का कुछ बाकी नहीं है।`),
    reminderReady: (n) => `${n} को याद दिलाने का संदेश तैयार है।`,
    reminderText: (n, b) => `नमस्ते ${n} जी, आपका ${b} रुपये बाकी है। धन्यवाद!`,
    choose: (a, b) => `${a} या ${b}?`,
    fresh: "(नया)",
    rupees: "रुपये",
  },
  en: {
    tagline: "Just speak. Your khata writes itself.",
    tap: "Tap the mic and speak",
    hint: "Try: “Ramesh ji took 250 rupees of goods” · “How much does Ramesh owe?” · “Who owes me today?” · “Remind Ramesh”",
    placeholder: "Or type here (if the mic does not work)",
    send: "Send",
    ledger: "Khata",
    empty: "No entries yet. Tap the mic and say your first entry.",
    yes: "Yes",
    no: "No",
    remind: "Remind",
    undo: "Undo",
    clear: "Clear",
    credit: "Credit given",
    payment: "Payment received",
    newCustomer: "New customer",
    toPayment: "It is a payment",
    toCredit: "It is credit",
    listening: "Go ahead, I am listening…",
    noSpeech: "Voice does not work in this browser. Type below or use Chrome.",
    permission: "Please allow the microphone.",
    retry: "Sorry, please say that again.",
    noisy: "If the shop is noisy, hold the phone closer.",
    silent: "I did not hear anything. Please try again.",
    keypad: "You can also type below.",
    needName: "I did not catch the name. Please say it again.",
    needAmount: (n) => `How many rupees for ${n}? Please say it again.`,
    confirm: (n, a, t) => `${n}, ${a} rupees ${t === "credit" ? "credit" : "payment"}. Is that right?`,
    saved: (n, b) => `Done. ${n} now owes ${b} rupees.`,
    toast: (n, a) => `${n} ${inr(a)} saved`,
    cancelled: "Okay, not saved. Please say it again.",
    undone: "Entry removed.",
    owing: (list) => `Pending: ${list}`,
    nobody: "Nobody owes you anything right now.",
    balance: (n, b) => (b > 0 ? `${n} owes ${b} rupees.` : `${n} owes nothing.`),
    reminderReady: (n) => `Reminder for ${n} is ready.`,
    reminderText: (n, b) => `Hello ${n}, you have ${b} rupees pending. Thank you!`,
    choose: (a, b) => `${a} or ${b}?`,
    fresh: "(new)",
    rupees: "rupees",
  },
};

const app = {
  entries: [],
  pending: null,
  failures: 0,
  undoTimer: null,
  recognizer: null,
  listening: false,
};

const $ = (id) => document.getElementById(id);
const strings = () => STRINGS[REPLY_LANG[$("lang").value]];

function inr(amount) {
  return "₹" + Number(amount).toLocaleString("en-IN");
}

function el(tag, className, text) {
  const node = document.createElement(tag);
  if (className) node.className = className;
  if (text !== undefined) node.textContent = text;
  return node;
}

function button(label, className, onClick) {
  const node = el("button", className, label);
  node.type = "button";
  node.addEventListener("click", onClick);
  return node;
}

/* ---------- storage ---------- */

function loadEntries() {
  try {
    const stored = JSON.parse(localStorage.getItem(STORAGE_KEY));
    return Array.isArray(stored) ? stored : [];
  } catch (error) {
    return [];
  }
}

function saveEntries() {
  try {
    localStorage.setItem(STORAGE_KEY, JSON.stringify(app.entries));
  } catch (error) {
    /* Storage can be blocked; the app keeps working in memory. */
  }
}

/* ---------- speech output ---------- */

function setStatus(message) {
  $("status").textContent = message;
}

function say(message) {
  setStatus(message);
  if (!("speechSynthesis" in window)) return;
  window.speechSynthesis.cancel();
  const utterance = new SpeechSynthesisUtterance(message);
  utterance.lang = $("lang").value;
  utterance.rate = 0.95;
  window.speechSynthesis.speak(utterance);
}

/* ---------- ledger maths ---------- */

function balances() {
  const totals = {};
  for (const entry of app.entries) {
    const sign = entry.type === "credit" ? 1 : -1;
    totals[entry.name] = (totals[entry.name] || 0) + sign * entry.amount;
  }
  return totals;
}

/* Exact match, or a near match (Ramesh vs Rakesh) that needs a human check. */
function findCustomer(name, knownNames) {
  const lower = name.toLowerCase();
  const exact = knownNames.find((n) => n.toLowerCase() === lower);
  if (exact) return { exact };
  /* "रमेश" should reach the saved "रमेश सिंह" when only one customer has that first name. */
  const sameFirst = knownNames.filter((n) => n.toLowerCase().split(" ")[0] === lower);
  if (sameFirst.length === 1) return { exact: sameFirst[0] };
  const close = knownNames.find(
    (n) => name.length >= 4 && levenshtein(n.toLowerCase(), lower) === 1
  );
  return close ? { close } : {};
}

/* ---------- understanding what was said ---------- */

function handleUtterance(raw) {
  const text = normalize(raw);
  if (!text) return;

  if (app.pending && !app.pending.choose) {
    if (YES_WORDS.test(text)) return confirmPending();
    if (NO_WORDS.test(text)) return cancelPending();
  }

  const totals = balances();
  const names = Object.keys(totals);
  const intent = detectIntent(text, names);
  const s = strings();

  switch (intent.kind) {
    case "remind":
      return sendReminder(intent.name);
    case "list":
      return speakDues(totals);
    case "balance":
      return say(s.balance(intent.name, totals[intent.name]));
    default:
      return startEntry(text, names);
  }
}

function startEntry(text, knownNames) {
  const s = strings();
  const name = parseName(text);
  const amount = parseAmount(text);
  const type = detectType(text);

  if (!name) return fail(s.needName);
  if (!amount) return fail(s.needAmount(name));

  app.failures = 0;
  const match = findCustomer(name, knownNames);
  if (match.close) {
    app.pending = { choose: true, a: match.close, b: name, amount, type };
    return showChoice();
  }
  app.pending = {
    name: match.exact || name,
    amount,
    type,
    isNew: !match.exact && knownNames.length > 0,
  };
  showCard();
}

function fail(message) {
  app.failures += 1;
  const s = strings();
  const extra = app.failures >= 2 ? " " + s.keypad : "";
  say(message + extra);
  if (app.failures >= 2) $("txt").focus();
}

function speakDues(totals) {
  const s = strings();
  const owing = Object.keys(totals)
    .filter((n) => totals[n] > 0)
    .sort((a, b) => totals[b] - totals[a])
    .slice(0, 5);
  if (!owing.length) return say(s.nobody);
  const list = owing.map((n) => `${n} ${totals[n]} ${s.rupees}`).join(", ");
  say(s.owing(list));
}

function sendReminder(name) {
  const s = strings();
  const owed = balances()[name];
  if (!(owed > 0)) return say(s.balance(name, 0));
  say(s.reminderReady(name));
  const url = "https://wa.me/?text=" + encodeURIComponent(s.reminderText(name, owed));
  window.open(url, "_blank");
}

/* ---------- confirmation card ---------- */

function showCard() {
  const s = strings();
  const p = app.pending;
  const card = $("card");
  card.replaceChildren();

  const kind = p.type === "credit" ? s.credit : s.payment;
  const suffix = p.isNew ? ` · ${s.newCustomer}` : "";
  card.append(el("div", "big", `${p.name} · ${inr(p.amount)}`), el("div", "", kind + suffix));

  const row = el("div", "row");
  const yes = button(s.yes, "btn", confirmPending);
  const no = button(s.no, "btn alt", cancelPending);
  const flip = button(p.type === "credit" ? s.toPayment : s.toCredit, "btn alt", flipType);
  row.append(yes, no, flip);
  card.append(row);
  card.style.display = "block";

  say(s.confirm(p.name, p.amount, p.type));
  yes.focus();
}

function showChoice() {
  const s = strings();
  const p = app.pending;
  const card = $("card");
  card.replaceChildren();
  card.append(el("div", "big", s.choose(p.a, p.b)));

  const row = el("div", "row");
  row.append(
    button(p.a, "btn", () => {
      app.pending = { name: p.a, amount: p.amount, type: p.type };
      showCard();
    }),
    button(`${p.b} ${s.fresh}`, "btn alt", () => {
      app.pending = { name: p.b, amount: p.amount, type: p.type, isNew: true };
      showCard();
    })
  );
  card.append(row);
  card.style.display = "block";
  say(s.choose(p.a, p.b));
}

function flipType() {
  app.pending.type = app.pending.type === "credit" ? "payment" : "credit";
  showCard();
}

function cancelPending() {
  app.pending = null;
  $("card").style.display = "none";
  say(strings().cancelled);
}

function confirmPending() {
  if (!app.pending || app.pending.choose) return;
  const s = strings();
  const p = app.pending;
  app.pending = null;

  const entry = { id: Date.now(), name: p.name, amount: p.amount, type: p.type, ts: Date.now() };
  app.entries.push(entry);
  saveEntries();
  renderLedger();

  $("card").style.display = "none";
  say(s.saved(p.name, balances()[p.name]));
  showUndo(entry);
}

function showUndo(entry) {
  $("undotxt").textContent = strings().toast(entry.name, entry.amount);
  $("undo").style.display = "block";
  clearTimeout(app.undoTimer);
  app.undoTimer = setTimeout(() => ($("undo").style.display = "none"), UNDO_MS);
  $("undobtn").onclick = () => {
    app.entries = app.entries.filter((e) => e.id !== entry.id);
    saveEntries();
    renderLedger();
    $("undo").style.display = "none";
    say(strings().undone);
  };
}

/* ---------- ledger screen ---------- */

function renderLedger() {
  const s = strings();
  const list = $("list");
  list.replaceChildren();
  const totals = balances();
  const names = Object.keys(totals).sort((a, b) => totals[b] - totals[a]);

  if (!names.length) {
    list.append(el("p", "hint", s.empty));
    return;
  }
  for (const name of names) {
    const card = el("div", "cust");
    const top = el("div", "top");
    const label = el("span", "name", name);
    label.addEventListener("click", () => card.classList.toggle("open"));
    const owed = totals[name];
    top.append(label, el("span", owed > 0 ? "owe" : "clear", owed > 0 ? inr(owed) : s.clear));
    if (owed > 0) top.append(button(s.remind, "rem", () => sendReminder(name)));

    const history = el("div", "hist");
    const rows = app.entries.filter((e) => e.name === name).reverse();
    for (const e of rows) {
      const date = new Date(e.ts).toLocaleDateString("en-IN");
      const kind = e.type === "credit" ? s.credit : s.payment;
      history.append(el("div", "", `${date} · ${kind} ${inr(e.amount)}`));
    }
    card.append(top, history);
    list.append(card);
  }
}

/* ---------- language ---------- */

function applyLanguage() {
  const s = strings();
  document.querySelectorAll("[data-i18n]").forEach((node) => {
    node.textContent = s[node.dataset.i18n];
  });
  $("txt").placeholder = s.placeholder;
  $("mic").setAttribute("aria-label", s.tap);
  setStatus(s.tap);
  renderLedger();
}

/* ---------- microphone ---------- */

function startListening() {
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const s = strings();
  if (!SpeechRecognition) return say(s.noSpeech);
  if (app.listening) return app.recognizer.stop();

  window.speechSynthesis && window.speechSynthesis.cancel();
  const recognizer = new SpeechRecognition();
  recognizer.lang = $("lang").value;
  recognizer.interimResults = false;
  recognizer.maxAlternatives = 1;
  app.recognizer = recognizer;

  let gotResult = false;
  const timeout = setTimeout(() => recognizer.stop(), LISTEN_MS);

  recognizer.onstart = () => {
    app.listening = true;
    $("mic").classList.add("on");
    setStatus(s.listening);
  };
  recognizer.onresult = (event) => {
    gotResult = true;
    const best = event.results[0][0];
    if (best.confidence && best.confidence < LOW_CONFIDENCE) return fail(s.retry);
    $("txt").value = best.transcript;
    handleUtterance(best.transcript);
  };
  recognizer.onerror = (event) => {
    if (event.error === "not-allowed") return say(s.permission);
    if (event.error !== "aborted") {
      gotResult = true;
      fail(`${s.retry} ${s.noisy}`);
    }
  };
  recognizer.onend = () => {
    clearTimeout(timeout);
    app.listening = false;
    $("mic").classList.remove("on");
    if (!gotResult) fail(s.silent);
  };
  recognizer.start();
}

/* ---------- start-up ---------- */

app.entries = loadEntries();
$("mic").addEventListener("click", startListening);
$("lang").addEventListener("change", applyLanguage);
$("typed").addEventListener("submit", (event) => {
  event.preventDefault();
  handleUtterance($("txt").value);
  $("txt").value = "";
});
applyLanguage();
