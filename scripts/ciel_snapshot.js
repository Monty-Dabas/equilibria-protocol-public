// Read-only. The four-argument CLI retains the original IEL v2 snapshot shape.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { ethers, artifacts } = require("hardhat");
const { verifyCode } = require("./iel_asset_check");

async function checkpoint(p, start, at) {
  assert.equal((await p.getNetwork()).chainId, 11155111n, "Sepolia only");
  const final = await p.getBlock("finalized");
  assert(final && final.hash && final.number >= start, "No finalized deployment checkpoint");
  const n = at ?? final.number;
  assert(Number.isSafeInteger(n) && n >= start && n <= final.number, "Outside finalized range");
  const block = await p.getBlock(n);
  assert(block && block.number === n && ethers.isHexString(block.hash, 32) &&
    block.hash !== ethers.ZeroHash, "Missing checkpoint");
  if (n === final.number) assert.equal(block.hash, final.hash, "Finalized hash mismatch");
  return block;
}

async function logs(p, address, topics, start, end, span) {
  assert(Number.isSafeInteger(span) && span > 0);
  const result = [];
  for (let lo = start; lo <= end; lo += span) {
    const hi = Math.min(end, lo + span - 1);
    for (const l of await p.getLogs({ address, fromBlock: lo, toBlock: hi, topics })) {
      assert(!l.removed && l.address.toLowerCase() === address.toLowerCase() &&
        l.blockNumber >= lo && l.blockNumber <= hi, "Removed or misplaced log");
      result.push(l);
    }
  }
  return result.sort((a,b) => a.blockNumber - b.blockNumber || a.index - b.index);
}

function position(l) {
  return { tx: l.transactionHash, block: String(l.blockNumber), logIndex: String(l.index) };
}

function decode(v, events) {
  const records = [];
  for (let i = 0; i < events.length; i++) {
    const l = events[i], parsed = v.interface.parseLog(l);
    assert.equal(parsed.name, "Receipt", "Orphan CIEL certificate");
    const x = parsed.args;
    const r = { index: String(x.index), actor: x.actor.toLowerCase(), recipient: x.recipient.toLowerCase(),
      kind: Number(x.kind), amount: String(x.amount), nonce: String(x.nonce), evidence: x.evidence,
      claims: String(x.claims), entropy: String(x.entropyAfter), previous: x.previousHead,
      head: x.newHead, ...position(l) };
    if (r.kind === 2) {
      // _record emits Receipt immediately before CielTransferCertificate.
      const c = events[++i];
      assert(c && c.transactionHash === l.transactionHash && c.blockNumber === l.blockNumber &&
        c.blockHash === l.blockHash && c.index === l.index + 1, "Missing adjacent certificate");
      const event = v.interface.parseLog(c), y = event.args;
      assert(event.name === "CielTransferCertificate" && y.index === x.index, "Certificate index");
      r.ciel = { sourceEvidence: y.sourceEvidence, senderBefore: String(y.senderBefore),
        recipientBefore: String(y.recipientBefore), priorHead: y.priorHead, certificate: y.certificate };
    }
    records.push(r);
  }
  return records;
}

async function acquire(p, address_, start, { at, span = 2000, tokenStart, watch = [] } = {}) {
  assert(Number.isSafeInteger(start) && start >= 0, "Invalid deployment block");
  const address = ethers.getAddress(address_);
  const block = await checkpoint(p, start, at);
  const end = block.number, opt = { blockTag: end };
  const contract = async (name, addr) => new ethers.Contract(addr, (await artifacts.readArtifact(name)).abi, p);
  const v = await contract("IELCielSettlementTest", address);
  const asset = await v.token(opt), t = await contract("EquilibriaCielTest", asset);
  const roles = await Promise.all(["cap","treasury","reporter1","reporter2","reporter3"].map(k => t[k](opt)));
  await Promise.all([
    verifyCode(p, "EquilibriaCielTest", asset, roles, end),
    verifyCode(p, "IELCielSettlementTest", address, [asset], end)
  ]);
  assert(await t.symbol(opt) === "tEQL7" && await t.decimals(opt) === 18n, "Wrong asset");
  const topics = ["Receipt","CielTransferCertificate"].map(name => v.interface.getEvent(name).topicHash);
  const records = decode(v, await logs(p, address, [topics], start, end, span));
  const [head, sequence, claims, balance] = await Promise.all([
    v.head(opt), v.sequence(opt), v.totalClaims(opt), t.balanceOf(address,opt)
  ]);
  assert.equal(BigInt(records.length), sequence, "Incomplete log history");
  const snapshot = { mode: "sepolia-finalized-ciel-snapshot", chainId: 11155111,
    settlement: address.toLowerCase(), asset: asset.toLowerCase(), records,
    checkpoint: { head, sequence: String(sequence), claims: String(claims), vaultBalance: String(balance),
      block: String(end), blockHash: block.hash } };
  const result = { snapshot };
  if (tokenStart !== undefined) {
    // Include direct surplus even if sent before the vault was deployed.
    assert(Number.isSafeInteger(tokenStart) && tokenStart >= 0 && tokenStart <= start);
    result.entropy = String(await v.entropy(opt));
    const accounts = [...new Set(watch.concat(records.flatMap(r => [r.actor, r.recipient])))].sort();
    result.accounts = {};
    for (const account of accounts) {
      const [balance, nonce] = await Promise.all([v.balanceOf(account,opt), v.nextNonce(account,opt)]);
      result.accounts[account] = { balance: String(balance), nextNonce: String(nonce) };
    }
    result.flows = [];
    const transfers = await logs(p, asset, [t.interface.getEvent("Transfer").topicHash], tokenStart, end, span);
    for (const l of transfers) {
      const [from, to, amount] = t.interface.parseLog(l).args;
      if (from === address || to === address) result.flows.push({
        ...position(l), from: from.toLowerCase(), to: to.toLowerCase(), amount: String(amount)
      });
    }
  }
  assert.equal((await p.getBlock(end)).hash, block.hash, "Finalized checkpoint changed");
  return result;
}

async function main() {
  const [url,address,start,out] = process.argv.slice(2);
  assert(url && address && start && out, "Usage: node scripts/ciel_snapshot.js <read-only Sepolia RPC URL> <settlement> <deployment block> <output JSON>");
  const p = new ethers.JsonRpcProvider(url, undefined, { cacheTimeout: -1 });
  try {
    const { snapshot } = await acquire(p, address, Number(start));
    fs.writeFileSync(out, JSON.stringify(snapshot,null,2)+"\n", {flag:"wx"});
    console.log("Snapshot acquired. Independently replay and authenticate checkpoint before use.");
  } finally { p.destroy(); }
}
module.exports = { acquire, checkpoint, decode, logs };
if (require.main === module) main().catch(e => { console.error(e.shortMessage || e.message); process.exitCode = 1; });
