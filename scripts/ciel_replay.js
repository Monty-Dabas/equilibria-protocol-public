const assert = require("node:assert/strict");
const { createHash } = require("node:crypto");
const VAULT = "0xad3c6df363de19ca863adddc629f725eb15fc5e9";
const TOKEN = "0x177d03a42a143bd4174998f2498401966041a412";
const START = 12444777, TOKEN_START = 12444731;
const ORDINARY = "0x1f1cc5eae6d3a466a86662c22eb93ee6555c57b669c981ffd5a4a82117833d4f";
const HOLDERS = Object.freeze(["0x27705dcd4fc493db163977bdd6b18080ed858e00",
  "0x242e2c2a02877c0cb8f1206ed4fa7781fe162532"]);
const ZERO = "0x" + "00".repeat(32);
const sha = bytes => "0x" + createHash("sha256").update(bytes).digest("hex");
const DOMAIN = sha("IEL-EQL-CIEL-SETTLEMENT-v2");
const LIMIT = 1n << 256n;
function uint(s) {
  assert(typeof s === "string" && /^(0|[1-9][0-9]{0,77})$/.test(s) && BigInt(s) < LIMIT, "uint256");
  return BigInt(s);
}
function hash(s) {
  assert(typeof s === "string" && /^0x[0-9a-f]{64}$/.test(s) && s !== ZERO, "Missing hash");
}
function address(s) {
  assert(typeof s === "string" && /^0x[0-9a-f]{40}$/.test(s) && BigInt(s) !== 0n, "Address");
}
function sqrt(n) {
  if (n < 2n) return n;
  let x = 1n << BigInt(Math.ceil(n.toString(2).length / 2));
  for (;;) {
    const y = (x + n / x) / 2n;
    if (y >= x) return x;
    x = y;
  }
}
// Every Solidity field is a static ABI word. Addresses and uint8 are left padded.
function digest(...values) {
  const words = [DOMAIN,11155111n,VAULT,...values].map(x => {
    const n = BigInt(x);
    assert(n >= 0n && n < LIMIT, "Arithmetic overflow");
    return n.toString(16).padStart(64,"0");
  });
  return sha(Buffer.from(words.join(""), "hex"));
}

// Offline consistency only. Authentication of block and evidence is external.
function replay({ snapshot: s, entropy: finalEntropy, accounts, flows }) {
  assert(s.mode === "sepolia-finalized-ciel-snapshot" && s.chainId === 11155111 &&
    s.asset === TOKEN && s.settlement === VAULT, "Deployment");
  const cp = s.checkpoint, end = uint(cp.block);
  hash(cp.blockHash);
  assert(end >= START && Array.isArray(s.records) && Array.isArray(flows), "Checkpoint range");
  assert.equal(uint(cp.sequence), BigInt(s.records.length), "Sequence length");
  const used = new Set(), txBlocks = new Map(), byPosition = new Map();
  function position(l, start, last, width) {
    const block = uint(l.block), log = uint(l.logIndex);
    hash(l.tx);
    assert(l.tx !== ORDINARY && block >= start && block <= end, "Log scope");
    assert(!txBlocks.has(l.tx) || txBlocks.get(l.tx) === block, "Transaction block");
    txBlocks.set(l.tx,block);
    assert(!last || last.block < block || (last.block === block && last.log < log), "Log order");
    for (let i = 0n; i < width; i++) {
      const key = block + "/" + (log+i);
      assert(!used.has(key), "Overlapping logs");
      used.add(key);
    }
    return { block, log: log + width - 1n };
  }
  let vault = 0n, last;
  for (const f of flows) {
    last = position(f, TOKEN_START, last, 1n);
    address(f.from); address(f.to);
    assert((f.from === VAULT) !== (f.to === VAULT), "Vault flow");
    vault += (f.to === VAULT ? 1n : -1n) * uint(f.amount);
    assert(vault >= 0n && vault < LIMIT, "Vault range");
    byPosition.set(f.block + "/" + f.logIndex, f);
  }

  let head = ZERO, claims = 0n, entropy = 0n, index = 0n, sends = 0, witness = null;
  const state = new Map(), deposits = new Map(), transfers = new Map();
  function account(a) {
    address(a);
    assert(a !== VAULT, "Vault participant");
    if (!state.has(a)) state.set(a, {balance: 0n, nextNonce: 0n});
    return state.get(a);
  }
  HOLDERS.forEach(account);
  last = null;
  for (const r of s.records) {
    const { actor, recipient, kind, evidence } = r;
    assert([1,2,3].includes(kind), "Kind");
    last = position(r, START, last, kind === 2 ? 2n : 1n);
    assert.equal(uint(r.index), ++index, "Sequence");
    const a = account(actor), b = account(recipient), amount = uint(r.amount);
    assert(amount > 0n, "Zero amount");
    assert.equal(uint(r.nonce), a.nextNonce, "Nonce");
    assert.equal(r.previous, head, "Previous head");
    hash(evidence);
    if (kind !== 1) assert(a.balance >= amount, "Insufficient claim");
    if (kind === 2) {
      const c = r.ciel;
      assert(actor !== recipient && c, "Native certificate required");
      hash(c.sourceEvidence);
      assert.equal(uint(c.senderBefore), a.balance, "Sender prebalance");
      assert.equal(uint(c.recipientBefore), b.balance, "Recipient prebalance");
      assert.equal(c.priorHead, head, "Cut head");
      const cert = digest(actor,recipient,amount,a.nextNonce,a.balance,b.balance,head,c.sourceEvidence);
      assert(c.certificate === cert && evidence === cert, "Transfer SHA-256");
      a.balance -= amount;
      b.balance += amount;
      sends++;
      const deposit = deposits.get(actor + "/" + amount);
      if (deposit) transfers.set(recipient + "/" + amount, { deposit, send: r.index });
    } else {
      assert(actor === recipient && !Object.hasOwn(r,"ciel"), "Deposit/withdraw shape");
      const key = r.block + "/" + (last.log - 1n);
      const f = byPosition.get(key);
      assert(f && f.tx === r.tx && f.amount === r.amount &&
        f.from === (kind === 1 ? actor : VAULT) && f.to === (kind === 1 ? VAULT : actor),
        "Escrow transfer mismatch");
      byPosition.delete(key);
      const delta = kind === 1 ? amount : -amount;
      a.balance += delta;
      claims += delta;
      const link = actor + "/" + amount;
      if (kind === 1) deposits.set(link, r.index);
      else if (!witness && transfers.has(link)) witness = { ...transfers.get(link), withdraw: r.index };
    }
    entropy += 1n + sqrt(amount);
    assert.equal(uint(r.claims), claims, "Claims");
    assert.equal(uint(r.entropy), entropy, "Entropy");
    head = digest(index,head,kind,actor,recipient,amount,a.nextNonce,evidence,claims,entropy);
    assert.equal(r.head, head, "Receipt SHA-256");
    a.nextNonce++;
  }
  let surplus = 0n;
  for (const f of byPosition.values()) {
    assert.equal(f.to, VAULT, "Unmatched withdrawal");
    surplus += uint(f.amount);
  }
  const expected = {};
  let sum = 0n;
  for (const [key,a] of state) {
    sum += a.balance;
    expected[key] = { balance: String(a.balance), nextNonce: String(a.nextNonce) };
  }
  assert.deepEqual(accounts, expected, "Final participant state");
  assert(sum === claims && claims === uint(cp.claims) && vault === uint(cp.vaultBalance) &&
    vault === claims + surplus, "Escrow conservation");
  assert(head === cp.head && entropy === uint(finalEntropy), "Final head or entropy");
  return { nativeSends: sends, surplus: String(surplus), witness, complete: witness !== null };
}
module.exports = { replay, VAULT, TOKEN, START, TOKEN_START, ORDINARY, HOLDERS };

if (require.main === module) {
  const fs = require("node:fs");
  const [file, expected] = process.argv.slice(2);
  assert(file && expected && /^[0-9a-f]{64}$/.test(expected),
    "Usage: node scripts/ciel_replay.js <report.json> <trusted file SHA-256 hex>");
  const raw = fs.readFileSync(file);
  assert.equal(sha(raw).slice(2), expected, "Report digest mismatch");
  const report = JSON.parse(raw);
  const result = replay(report.data);
  assert.deepEqual(report.result, result, "Reported outcome differs from replay");
  console.log("OFFLINE_REPLAY_ONLY", report.data.snapshot.checkpoint, result);
  if (!result.complete) process.exitCode = 2;
}
