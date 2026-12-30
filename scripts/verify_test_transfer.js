/* Read-only receipt verification. No signer/private key and no transaction broadcast. */
const { ethers } = require("ethers");
const ABI = [
  "event Transfer(address indexed from,address indexed to,uint256 value)",
  "function symbol() view returns (string)",
  "function decimals() view returns (uint8)",
  "function cap() view returns (uint256)",
  "function treasury() view returns (address)",
  "function reporter1() view returns (address)",
  "function reporter2() view returns (address)",
  "function reporter3() view returns (address)",
  "function balanceOf(address) view returns (uint256)"
];
async function verifyTransfer(provider, expected, allowLocal = false) {
  const net = await provider.getNetwork();
  const id = BigInt(expected.chainId);
  if (net.chainId !== id || !([11155111n, 80002n].includes(id) || (allowLocal && id === 31337n))) {
    throw Error("Wrong or unapproved test chain");
  }
  const token = ethers.getAddress(expected.token);
  const from = ethers.getAddress(expected.from);
  const to = ethers.getAddress(expected.to);
  const amount = BigInt(expected.amountAtoms);
  if (amount <= 0n || from === to || to === ethers.ZeroAddress) throw Error("Invalid transfer expectation");
  const dep = await provider.getTransactionReceipt(expected.deploymentTx);
  if (!dep || dep.status !== 1 || !dep.contractAddress || ethers.getAddress(dep.contractAddress) !== token) {
    throw Error("Deployment receipt mismatch");
  }
  const runtime = await provider.getCode(token);
  if (runtime === "0x" || ethers.keccak256(runtime) !== expected.runtimeKeccak256) {
    throw Error("Deployed runtime digest mismatch");
  }
  const c = new ethers.Contract(token, ABI, provider);
  if (await c.symbol() !== "tEQL" || await c.decimals() !== 18n ||
      await c.cap() !== 1000000n * 10n**18n || ethers.getAddress(await c.treasury()) !== ethers.getAddress(expected.treasury)) {
    throw Error("Test token identity mismatch");
  }
  const reporters = await Promise.all([c.reporter1(),c.reporter2(),c.reporter3()]);
  if (expected.reporters.length !== 3 || reporters.some((r,i)=>ethers.getAddress(r)!==ethers.getAddress(expected.reporters[i]))) {
    throw Error("Reporter wiring mismatch");
  }
  const tx = await provider.getTransaction(expected.transferTx);
  const receipt = await provider.getTransactionReceipt(expected.transferTx);
  if (!tx || !receipt || receipt.status !== 1 || !tx.to || ethers.getAddress(tx.to)!==token ||
      ethers.getAddress(tx.from)!==from || receipt.blockNumber < dep.blockNumber) throw Error("Transfer receipt mismatch");
  const iface = new ethers.Interface([...ABI, "function transfer(address,uint256) returns (bool)"]);
  const decoded = iface.parseTransaction({data:tx.data,value:tx.value});
  if (!decoded || decoded.name !== "transfer" || ethers.getAddress(decoded.args[0]) !== to || decoded.args[1] !== amount || tx.value !== 0n) {
    throw Error("Transfer calldata mismatch");
  }
  const events = receipt.logs.flatMap(log => {
    if (ethers.getAddress(log.address)!==token) return [];
    try {const v = iface.parseLog(log);return v ? [v] : [];} catch {return [];}
  });
  const transfers=events.filter(v=>v.name==="Transfer");
  if (transfers.length!==1 || ethers.getAddress(transfers[0].args.from)!==from ||
      ethers.getAddress(transfers[0].args.to)!==to || transfers[0].args.value!==amount) {
    throw Error("Transfer event mismatch");
  }
  const latestBalance = await c.balanceOf(to);
  const head = await provider.getBlockNumber();
  return {chainId:id.toString(),token,from,to,amountAtoms:amount.toString(),deploymentTx:dep.hash,
          transferTx:receipt.hash,blockNumber:receipt.blockNumber, confirmations:Math.max(0, head-receipt.blockNumber+1),
          latestRecipientBalanceAtoms:latestBalance.toString(),localSimulation:id===31337n,
          verified:true, note:"Latest balance may reflect later transfers; confirmations are not finality. Runtime digest must be independently retained from the approved deployment."};
}
if (require.main === module) {
  (async()=>{
    const file=process.argv[2];
    if(!file || !process.env.EQL_READONLY_RPC_URL) throw Error("Provide expectation JSON path and read-only RPC URL in local environment");
    const expected=JSON.parse(require("fs").readFileSync(file,"utf8"));
    console.log(JSON.stringify(await verifyTransfer(new ethers.JsonRpcProvider(process.env.EQL_READONLY_RPC_URL),expected),null,2));
  })().catch(e=>{console.error(e.message);process.exitCode=1});
}
module.exports={verifyTransfer};
