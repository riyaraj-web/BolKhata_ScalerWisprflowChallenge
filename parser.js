"use strict";
/*
 * BolKhata parser: turns a spoken sentence (Hindi, Hinglish or English) into
 * a name, an amount, a type (credit or payment) and an intent.
 * Pure functions, no DOM, so they can be tested with `node test.js`.
 */

const NUMBER_WORDS = {
  ek: 1, one: 1, do: 2, two: 2, teen: 3, three: 3, char: 4, chaar: 4, four: 4,
  paanch: 5, panch: 5, five: 5, chhe: 6, six: 6, saat: 7, seven: 7,
  aath: 8, eight: 8, nau: 9, nine: 9, das: 10, ten: 10,
  bees: 20, twenty: 20, tees: 30, thirty: 30, chalis: 40, forty: 40,
  pachas: 50, pachaas: 50, fifty: 50, saath: 60, sixty: 60,
  sattar: 70, seventy: 70, assi: 80, eighty: 80, nabbe: 90, ninety: 90,
  dhai: 2.5, dedh: 1.5,
  "एक": 1, "दो": 2, "तीन": 3, "चार": 4, "पांच": 5, "पाँच": 5, "छह": 6,
  "सात": 7, "आठ": 8, "नौ": 9, "दस": 10, "बीस": 20, "तीस": 30,
  "चालीस": 40, "पचास": 50, "साठ": 60, "सत्तर": 70, "अस्सी": 80,
  "नब्बे": 90, "ढाई": 2.5, "डेढ़": 1.5,
};

const HUNDRED = /^(sau|hundred|सौ)$/;
const THOUSAND = /^(hazaar|hazar|thousand|हज़ार|हजार)$/;
const HONORIFIC = /^(ji|bhai|bhaiya|sahab|जी|भाई|भैया|साहब)$/;
const PARTICLE = /^(ne|ko|ka|ki|ke|ने|को|का|की|के)$/;

const CREDIT_WORDS =
  /(liya|liye|udhaar|udhar|baad mein|baad me|credit|took|borrow|उधार|लिया|लिए|बाद में|सामान)/;
const PAID_WORDS =
  /(diye|diya|wapas|vapas|jama|paid|payment|returned|chuka|दिए|दिया|जमा|वापस|चुका|पेमेंट)/;

const REMIND_WORDS = /(yaad|remind|reminder|याद|रिमाइंडर)/;
const LIST_WORDS =
  /(kis kis|sabka|sab ka|aaj|all|who owes|list|किस किस|सबका|सब का|आज|सभी)/;
const BALANCE_WORDS =
  /(kitna|baaki|balance|how much|कितना|बाकी|बकाया|बैलेंस)/;

const YES_WORDS = /^(haan|han|ha|yes|sahi|theek|ok|हाँ|हां|हा|सही|ठीक)/;
const NO_WORDS = /^(nahi|nahin|no|galat|नहीं|नही|गलत)/;

function capitalize(word) {
  return word.charAt(0).toUpperCase() + word.slice(1);
}

function normalize(raw) {
  return raw
    .toLowerCase()
    .replace(/[.?!।]/g, " ")
    .replace(/(?<!\d),|,(?!\d)/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

function toLatinDigits(text) {
  return text.replace(/[०-९]/g, (ch) => "०१२३४५६७८९".indexOf(ch));
}

/* "do sau pachaas" -> 250, "ढाई सौ" -> 250, "1,500" -> 1500, nothing -> null */
function parseAmount(raw) {
  const text = toLatinDigits(raw);
  const digits = text.match(/(\d[\d,]*)/);
  if (digits) return parseInt(digits[1].replace(/,/g, ""), 10);

  let total = 0;
  let current = 0;
  let seen = false;
  for (const word of text.split(/\s+/)) {
    if (HUNDRED.test(word)) {
      current = (current || 1) * 100;
      seen = true;
    } else if (THOUSAND.test(word)) {
      total += (current || 1) * 1000;
      current = 0;
      seen = true;
    } else if (NUMBER_WORDS[word] !== undefined) {
      current += NUMBER_WORDS[word];
      seen = true;
    }
  }
  total += current;
  return seen && total > 0 ? Math.round(total) : null;
}

/* Name is the text before the first particle (ne, ko, ka...), minus "ji". */
function parseName(text) {
  const words = text.split(/\s+/);
  const cut = words.findIndex((w) => PARTICLE.test(w));
  const candidates =
    cut > 0
      ? words.slice(0, cut)
      : words
          .filter((w) => /^[a-z\u0900-\u097f]+$/i.test(w) && NUMBER_WORDS[w] === undefined)
          .slice(0, 1);
  const cleaned = candidates.filter((w) => !HONORIFIC.test(w) && !/\d/.test(w));
  return capitalize(cleaned.join(" ").trim());
}

function detectType(text) {
  if (CREDIT_WORDS.test(text)) return "credit";
  if (PAID_WORDS.test(text)) return "payment";
  return "credit";
}

function levenshtein(a, b) {
  const row = [...Array(b.length + 1).keys()];
  for (let i = 1; i <= a.length; i++) {
    let prev = row[0];
    row[0] = i;
    for (let j = 1; j <= b.length; j++) {
      const old = row[j];
      row[j] = Math.min(row[j] + 1, row[j - 1] + 1, prev + (a[i - 1] === b[j - 1] ? 0 : 1));
      prev = old;
    }
  }
  return row[b.length];
}

/* Finds a saved customer mentioned in the sentence: full name, or just the first name. */
function findKnownName(text, knownNames) {
  const full = knownNames.find((n) => text.includes(n.toLowerCase()));
  if (full) return full;
  const words = text.split(/\s+/);
  const byFirst = knownNames.filter((n) => words.includes(n.toLowerCase().split(" ")[0]));
  return byFirst.length === 1 ? byFirst[0] : undefined;
}

/* What does the shopkeeper want? remind, list, balance or a new entry. */
function detectIntent(text, knownNames) {
  if (!text) return { kind: "none" };
  const known = findKnownName(text, knownNames);
  if (REMIND_WORDS.test(text) && known) return { kind: "remind", name: known };
  if (LIST_WORDS.test(text) && !/\d/.test(text) && !CREDIT_WORDS.test(text)) {
    return { kind: "list" };
  }
  const rest = known ? text.replace(known.toLowerCase().split(" ")[0], "") : text;
  if (BALANCE_WORDS.test(text) && known && parseAmount(rest) === null) {
    return { kind: "balance", name: known };
  }
  return { kind: "entry" };
}

if (typeof module !== "undefined") {
  module.exports = {
    normalize, parseAmount, parseName, detectType, detectIntent, findKnownName, levenshtein,
    YES_WORDS, NO_WORDS,
  };
}
