const {ethers,artifacts}=require("hardhat");
async function verifyCode(provider, name, address, expectedImmutable, blockTag="latest"){
  const a=await artifacts.readArtifact(name);const b=await artifacts.getBuildInfo(a.sourceName+":"+a.contractName);
  const refs=b.output.contracts[a.sourceName][a.contractName].evm.deployedBytecode.immutableReferences;
  const template=a.deployedBytecode.toLowerCase();let actual=(await provider.getCode(address,blockTag)).toLowerCase();
  if(template.length!==actual.length)throw Error("Runtime length mismatch: "+name);
  const values=[];
  for(const slots of Object.values(refs)){
    const value=actual.slice(2+slots[0].start*2,2+(slots[0].start+slots[0].length)*2);values.push(value);
    for(const slot of slots){const i=2+slot.start*2,j=i+slot.length*2;if(actual.slice(i,j)!==value)throw Error("Immutable slots inconsistent");actual=actual.slice(0,i)+template.slice(i,j)+actual.slice(j);}
  }
  if(template!==actual||values.sort().join()!==expectedImmutable.map(x=>ethers.zeroPadValue(typeof x==="bigint"?ethers.toBeHex(x):x,32).slice(2).toLowerCase()).sort().join())throw Error("Runtime mismatch: "+name);
}
async function verifyAsset(provider,address,blockTag="latest"){
  const a=await artifacts.readArtifact("EquilibriaRecognitionTest");const t=new ethers.Contract(address,a.abi,provider);const opt={blockTag};
  if(await t.symbol(opt)!=="tEQL"||await t.decimals(opt)!==18n)throw Error("Wrong tEQL");
  await verifyCode(provider,"EquilibriaRecognitionTest",address,[await t.cap(opt),await t.treasury(opt),await t.reporter1(opt),await t.reporter2(opt),await t.reporter3(opt)],blockTag);
  return t;
}
module.exports={verifyAsset,verifyCode};
