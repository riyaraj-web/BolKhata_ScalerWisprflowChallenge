"use strict";
// Run with: node test.js
const assert = require("assert");
const p = require("./parser.js");

const cases = [
  ["रमेश जी ने 250 का सामान ले", "रमेश", 250, "credit"],
  ["ramesh ji ne do sau pachaas rupaye ka saman liya", "Ramesh", 250, "credit"],
  ["सुनीता ने ढाई सौ रुपये दिए", "सुनीता", 250, "payment"],
  ["sunita ne 100 rupaye diye", "Sunita", 100, "payment"],
  ["रमेश जी ने दो सौ रुपये का सामान लिया", "रमेश", 200, "credit"],
  ["mohan ne 1,500 ka udhaar liya", "Mohan", 1500, "credit"],
];
for (const [text, name, amount, type] of cases) {
  const t = p.normalize(text);
  assert.strictEqual(p.parseName(t), name, text);
  assert.strictEqual(p.parseAmount(t), amount, text);
  assert.strictEqual(p.detectType(t), type, text);
}

const names = ["Ramesh", "रमेश"];
assert.strictEqual(p.detectIntent("ramesh ka kitna baaki hai", names).kind, "balance");
assert.strictEqual(p.detectIntent("रमेश का कितना बाकी है", names).kind, "balance");
assert.strictEqual(p.detectIntent("aaj kis kis ka paisa baaki hai", names).kind, "list");
assert.strictEqual(p.detectIntent("आज किस किस का बाकी है", names).kind, "list");
assert.strictEqual(p.detectIntent("ramesh ko yaad dilao", names).kind, "remind");
assert.strictEqual(p.detectIntent("रमेश को याद दिलाओ", names).kind, "remind");
assert.strictEqual(p.detectIntent("ramesh ne 100 rupaye diye", names).kind, "entry");
assert.strictEqual(p.levenshtein("ramesh", "rakesh"), 1);
const full = ["रमेश सिंह"];
assert.strictEqual(p.detectIntent("रमेश का कितना बाकी है", full).kind, "balance");
assert.strictEqual(p.detectIntent("रमेश को याद दिलाओ", full).name, "रमेश सिंह");
console.log("All parser tests passed");
