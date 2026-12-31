// Read-only build reproducibility; never accesses a wallet, RPC or mainnet.
// Expected digests were recovered from the archived, actually signed Sepolia
// deployment packages, not computed from the present compilation.
const { artifacts, ethers } = require("hardhat");
const { createHash } = require("node:crypto");
const fs = require("node:fs");
const path = require("node:path");
const OUT = process.env.EQL_VERIFY_OUT || "sepolia-verification";
const sha = hex => createHash("sha256").update(Buffer.from(hex.slice(2),"hex")).digest("hex");
const asset = "0x177d03a42a143bd4174998f2498401966041a412";
const roles = [
  "0x27705dcd4fc493db163977bdd6b18080ed858e00",
  "0x130bca458f8f77dfc367ce8fc25b2b36aeb1b0be",
  "0x28bc938a2ca719ca26d001e58321fa66cfa0a6e8",
  "0x3decdc20cdf6449c8efee1373cba9ee8113ae3f3"
];
const targets = [
  { fqn:"contracts/EquilibriaCielTest.sol:EquilibriaCielTest",
    address:asset, types:["uint256","uint256","address","address","address","address"],
    args:[ethers.parseEther("1000"),ethers.parseEther("1000000"),...roles],
    creation:"9d5840cce652474bab58c5950dbdff958f61903a2ebe52c7fd8d42511d34d942",
    full:"8c0ed81f4086cde3877b00f41d05f622a83fec115e4b01101880db49e4e6bab4" },
  { fqn:"contracts/IELCielSettlementTest.sol:IELCielSettlementTest",
    address:"0xad3c6df363de19ca863adddc629f725eb15fc5e9",
    types:["address"],args:[asset],
    creation:"c952b91efa37bc86b4cac0684e783c903b139464968a7d2680a16091bdc5b0cd",
    full:"264b87d5a52c191291817a0486da05c8fc086c4a79934a9fec51a12bc3602c87" }
];
async function main(){
  // Build artifacts first; validate every target before writing any package.
  const data = [];
  for(const t of targets){
    const artifact = await artifacts.readArtifact(t.fqn);
    const build = await artifacts.getBuildInfo(t.fqn);
    if(!build || !build.solcLongVersion.startsWith("0.8.26+commit.8a97fa7a")) throw Error("Wrong compiler: "+t.fqn);
    const args = ethers.AbiCoder.defaultAbiCoder().encode(t.types,t.args);
    if(sha(artifact.bytecode)!==t.creation || sha(artifact.bytecode+args.slice(2))!==t.full)
      throw Error("Frozen creation transaction mismatch: "+t.fqn);
    const name=t.fqn.split(":")[1];
    data.push({input:build.input, filename:name+".standard.json",
      entry:{contract:t.fqn,address:t.address,chainId:11155111,
        compiler:"v0.8.26+commit.8a97fa7a",evmVersion:build.input.settings.evmVersion,
        optimizer:build.input.settings.optimizer,constructorArguments:args.slice(2),
        creationSha256:t.creation,fullDeploymentSha256:t.full,inputFile:name+".standard.json"}});
  }
  fs.mkdirSync(OUT,{recursive:true});
  for(const d of data)fs.writeFileSync(path.join(OUT,d.filename),JSON.stringify(d.input,null,2)+"\n");
  fs.writeFileSync(path.join(OUT,"manifest.json"),JSON.stringify({sourceCommit:"b92885ed4ed4fdfd5a18dcd93d9339f173755983",
    status:"LOCAL_EXACT_CREATION_MATCH_NOT_EXPLORER_VERIFICATION",targets:data.map(d=>d.entry)},null,2)+"\n");
  console.log("Both frozen Sepolia creation payloads matched; standard JSON + constructor arguments exported. No transaction submitted.");
}
main().catch(e=>{console.error(e);process.exitCode=1});
