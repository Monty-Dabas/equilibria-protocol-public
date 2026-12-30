const fs = require("node:fs");
const path = require("node:path");
const { ethers, network } = require("hardhat");

async function main() {
  const { chainId } = await ethers.provider.getNetwork();
  const local = chainId === 31337n && ["hardhat","localhost"].includes(network.name);
  const testnet = (network.name === "sepolia" && chainId === 11155111n) ||
                  (network.name === "amoy" && chainId === 80002n);
  if (!local && !testnet) throw Error("Refusing non-test network");
  if (testnet && process.env.CONFIRM_EQL_TESTNET !== "YES") {
    throw Error("Set CONFIRM_EQL_TESTNET=YES only after reviewing testnet configuration");
  }
  const signers = await ethers.getSigners();
  if (!signers.length) throw Error("No testnet signer configured");
  const deployer = signers[0];
  const treasury = local ? deployer.address : ethers.getAddress(process.env.EQL_TEST_TREASURY || "");
  const reporters = local ? signers.slice(1,4).map(s=>s.address) :
    (process.env.EQL_TEST_REPORTERS || "").split(",").map(s=>ethers.getAddress(s.trim()));
  if (reporters.length !== 3 || new Set(reporters.map(a=>a.toLowerCase())).size !== 3 ||
      reporters.some(a=>a===ethers.ZeroAddress)) throw Error("Require three distinct test reporter addresses");
  if (testnet && reporters.some(a=>a.toLowerCase()===treasury.toLowerCase() || a.toLowerCase()===deployer.address.toLowerCase()))
    throw Error("Reporter addresses must differ from treasury and deployer for remote tests");
  const T = await ethers.getContractFactory("EquilibriaRecognitionTest");
  const token = await T.deploy(ethers.parseEther("1000"), ethers.parseEther("1000000"), treasury, ...reporters);
  await token.waitForDeployment();
  const tx = token.deploymentTransaction();
  const receipt = await tx.wait();
  const address = await token.getAddress();
  if (receipt.status !== 1 || receipt.contractAddress?.toLowerCase() !== address.toLowerCase() ||
      await token.symbol() !== "tEQL" || await token.totalSupply() !== ethers.parseEther("1000") ||
      await token.cap() !== ethers.parseEther("1000000") ||
      (await token.treasury()).toLowerCase() !== treasury.toLowerCase() ||
      (await token.reporter1()).toLowerCase() !== reporters[0].toLowerCase() ||
      (await token.reporter2()).toLowerCase() !== reporters[1].toLowerCase() ||
      (await token.reporter3()).toLowerCase() !== reporters[2].toLowerCase() ||
      (await ethers.provider.getCode(address)) === "0x") {
    throw Error("Deployment verification failed");
  }
  const result = { version:"v0.6-recognition-test", network:network.name, chainId:chainId.toString(),
    address, transactionHash:tx.hash, blockNumber:receipt.blockNumber, treasury, reporters,
    symbol:await token.symbol(), supply:(await token.totalSupply()).toString(), cap:(await token.cap()).toString(),
    verifiedWiring:true, localSimulation:local, testTokenOnly:true };
  const dir = path.join(__dirname,"..","deployments");
  fs.mkdirSync(dir,{recursive:true});
  fs.writeFileSync(path.join(dir,`recognition-${network.name}-deployment.local.json`),JSON.stringify(result,null,2)+"\n");
  console.log(JSON.stringify(result,null,2));
}
main().catch(e=>{console.error(e);process.exitCode=1});
