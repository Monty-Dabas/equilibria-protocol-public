// Read-only Sepolia evidence. Does not use a wallet or the configured Hardhat network.
const fs = require("node:fs");
const assert = require("node:assert/strict");
const { ethers } = require("ethers");
const { acquire, checkpoint } = require("./ciel_snapshot");
const { replay, VAULT, TOKEN, START, TOKEN_START, ORDINARY, HOLDERS } = require("./ciel_replay");

const reads = new Set(["eth_chainId","eth_getBlockByNumber","eth_getCode","eth_call",
  "eth_getLogs","eth_getTransactionReceipt","eth_blockNumber"]);
class Reader extends ethers.JsonRpcProvider {
  async _send(payload) {
    for (const request of [payload].flat()) assert(reads.has(request.method), "Read-only RPC");
    // Send individual reads for endpoints that do not support JSON-RPC batching.
    return Promise.all([payload].flat().map(async request => {
      let response;
      for (let attempt = 0; attempt < 3; attempt++) {
        if (attempt) await new Promise(resolve => setTimeout(resolve, 1000 * attempt));
        response = await fetch(this._getConnection().url, {
          method: "POST", headers: { "Content-Type": "application/json" },
          body: JSON.stringify(request), redirect: "error", signal: AbortSignal.timeout(30000)
        });
        if (response.status !== 429 && response.status < 500) break;
        await response.body?.cancel();
      }
      assert(response.ok, "RPC " + request.method + " HTTP " + response.status);
      const reply = await response.json();
      assert(reply.jsonrpc === "2.0" && reply.id === request.id, "RPC response mismatch");
      return reply;
    }));
  }
}

// PR #3 is a separate observation. Never turn an ERC-20 Transfer into a Receipt.
async function ordinary(p, at) {
  const r = await p.getTransactionReceipt(ORDINARY);
  assert(r && r.status === 1 && r.hash === ORDINARY && r.blockNumber === 12444911 &&
    r.blockNumber <= at && r.to.toLowerCase() === TOKEN && r.logs.length === 1, "Ordinary receipt");
  assert.equal((await p.getBlock(r.blockNumber)).hash, r.blockHash, "Ordinary block");
  const l = r.logs[0];
  assert(!l.removed && l.address.toLowerCase() === TOKEN && l.transactionHash === ORDINARY &&
    l.blockHash === r.blockHash && l.blockNumber === r.blockNumber, "Ordinary log");
  const token = new ethers.Interface(["event Transfer(address indexed from,address indexed to,uint256 value)"]);
  const [from,to,value] = token.parseLog(l).args;
  assert.equal(from.toLowerCase(), HOLDERS[0]);
  assert.equal(to.toLowerCase(), HOLDERS[1]);
  assert.equal(value, 10n ** 18n);
  return { type: "ERC20_ONLY", tx: ORDINARY, block: String(r.blockNumber), blockHash: r.blockHash,
    from: from.toLowerCase(), to: to.toLowerCase(), amount: String(value), asset: TOKEN };
}

async function collect(p, at, span) {
  const data = await acquire(p, VAULT, START, { at, span, tokenStart: TOKEN_START, watch: HOLDERS });
  return { data, ordinary: await ordinary(p,at) };
}

function compare(a,b) {
  assert.deepEqual(a,b,"RPC disagreement");
  const result = replay(a.data);
  return { ...a, result };
}

async function main() {
  const [file, height] = process.argv.slice(2);
  const { CIEL_RPC, CIEL_WITNESS } = process.env;
  assert(file && CIEL_RPC && CIEL_WITNESS, "Set CIEL_RPC and CIEL_WITNESS and specify a new output file");
  const urls = [CIEL_RPC, CIEL_WITNESS].map(s => new URL(s));
  assert(urls.every(u => u.protocol === "https:") && urls[0].hostname !== urls[1].hostname,
    "Use distinct HTTPS RPC hosts");
  const providers = urls.map(u => new Reader(u.href, undefined, {cacheTimeout:-1}));
  try {
    const blocks = await Promise.all(providers.map(p => checkpoint(p,START)));
    const at = height === undefined ? Math.min(...blocks.map(b => b.number)) : Number(height);
    const span = Number(process.env.CIEL_SPAN || 2000);
    const [a,b] = await Promise.all(providers.map(p => collect(p,at,span)));
    const report = compare(a,b);
    fs.writeFileSync(file, JSON.stringify(report,null,2)+"\n", {flag:"wx"});
    console.log("Two RPC reads matched", report.data.snapshot.checkpoint, report.result);
    if (!report.result.complete) process.exitCode = 2;
  } finally { providers.forEach(p => p.destroy()); }
}
module.exports = { Reader, ordinary, compare };
if (require.main === module) main().catch(e => {
  console.error("LIVE_UNVERIFIED", e.code || "read failed", e instanceof assert.AssertionError ? e.message : "");
  process.exitCode = 1;
});
