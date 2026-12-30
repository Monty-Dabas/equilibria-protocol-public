const { expect } = require("chai");
const { ethers } = require("hardhat");
const { verifyTransfer } = require("../scripts/verify_test_transfer");

describe("tEQL independent receipt verification rehearsal",function(){
  it("checks a real local EVM receipt and rejects mistaken recipient, amount, chain and runtime",async function(){
    const [treasury,r1,r2,r3,founder,wrong]=await ethers.getSigners();
    const Factory=await ethers.getContractFactory("EquilibriaRecognitionTest");
    const token=await Factory.deploy(ethers.parseEther("1000"),ethers.parseEther("1000000"),treasury.address,r1.address,r2.address,r3.address);
    await token.waitForDeployment();
    const address=await token.getAddress();
    const tx=await token.transfer(founder.address,ethers.parseEther("1"));
    await tx.wait();
    const p={chainId:"31337",token:address,from:treasury.address,to:founder.address,
      amountAtoms:ethers.parseEther("1").toString(),deploymentTx:token.deploymentTransaction().hash,
      transferTx:tx.hash,runtimeKeccak256:ethers.keccak256(await ethers.provider.getCode(address)),
      treasury:treasury.address,reporters:[r1.address,r2.address,r3.address]};
    const result=await verifyTransfer(ethers.provider,p,true);
    expect(result.verified).to.equal(true);
    expect(result.latestRecipientBalanceAtoms).to.equal(ethers.parseEther("1").toString());
    for (const overrides of [{to:wrong.address},{amountAtoms:"1"},{chainId:"11155111"},{runtimeKeccak256:ethers.ZeroHash},{transferTx:ethers.ZeroHash}]) {
      let rejected=false;
      try{await verifyTransfer(ethers.provider,{...p,...overrides},true);}catch{rejected=true;}
      expect(rejected).to.equal(true);
    }
    let refused=false;try{await verifyTransfer(ethers.provider,p);}catch{refused=true;}
    expect(refused).to.equal(true);
  });
});
