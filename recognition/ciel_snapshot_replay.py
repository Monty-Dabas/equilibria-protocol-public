"""Synthetic signed-correction ledger controls, independent fixture encoding."""
import copy,json
from hashlib import sha256
from pathlib import Path
from ciel_snapshot_verify import verify

def build():
    addr=lambda n:"0x"+f"{n:040x}"
    h=lambda n:"0x"+f"{n:064x}"
    vault,asset,a,b=map(addr,(10,11,12,13))
    domain=sha256(b"IEL-EQL-CIEL-SETTLEMENT-v2").hexdigest()
    def pack(*items):
        # Independent hex padding of Solidity static ABI words.
        encoded=domain+"".join((item[2:] if isinstance(item,str) else f"{item:x}").zfill(64) for item in items)
        return "0x"+sha256(bytes.fromhex(encoded)).hexdigest()
    head=h(0);records=[]
    # deposit 9; transfer 4; withdraw 1 => claims 8, entropy 4+3+2.
    for i,(kind,actor,recipient,amount,nonce,claims,entropy) in enumerate(
        [(1,a,a,9,0,9,4),(2,a,b,4,1,9,7),(3,b,b,1,0,8,9)],1):
        source=h(i+100);evidence=source;c=None
        if kind==2:
            evidence=pack(11155111,vault,a,b,4,1,9,0,head,source)
            c={"sourceEvidence":source,"senderBefore":"9","recipientBefore":"0","priorHead":head,"certificate":evidence}
        result=pack(11155111,vault,i,head,kind,actor,recipient,amount,nonce,evidence,claims,entropy)
        r={"index":str(i),"actor":actor,"recipient":recipient,"kind":kind,"amount":str(amount),"nonce":str(nonce),"evidence":evidence,
           "claims":str(claims),"entropy":str(entropy),"previous":head,"head":result,"tx":h(i),"block":"100","logIndex":str(i)}
        if c:r["ciel"]=c
        records.append(r);head=result
    s={"mode":"sepolia-finalized-ciel-snapshot","chainId":11155111,"settlement":vault,"asset":asset,"records":records,
       "checkpoint":{"head":head,"sequence":"3","claims":"8","vaultBalance":"8","block":"101","blockHash":h(999)}}
    def desc(v):return {k:copy.deepcopy(v[k]) for k in ("chainId","settlement","asset","checkpoint")}
    d=desc(s);result=verify(s,d)
    if result["balances"]!={a:"5",b:"3"} or result["nonces"]!={a:"2",b:"1"}:raise ValueError("ledger mismatch")
    negatives=0
    for change,alter_descriptor in [
        (lambda x:x["records"][1]["ciel"].update(senderBefore="8"),False),
        (lambda x:x["records"][1].update(nonce="0"),False),
        (lambda x:x["records"][1].update(previous=h(9)),False),
        (lambda x:x["records"].reverse(),False),
        (lambda x:x["records"].pop(),False),
        (lambda x:x["records"][1]["ciel"].update(certificate=h(99)),False),
        (lambda x:x["checkpoint"].update(vaultBalance="7"),True),
        (lambda x:x["checkpoint"].update(blockHash=h(45)),False),
        (lambda x:x.update(chainId=1),True),
        (lambda x:x["records"][2].update(amount="01"),False),
        (lambda x:x["records"][1].pop("ciel"),False)]:
        t=copy.deepcopy(s);change(t)
        try:verify(t,desc(t) if alter_descriptor else d)
        except (ValueError,KeyError):negatives+=1
        else:raise ValueError("negative control accepted")
    return {"scope":"synthetic ABI and state replay, not live verification","result":result,"negative_controls":negatives,
            "implementation_sha256":sha256(Path(__file__).with_name("ciel_snapshot_verify.py").read_bytes()).hexdigest()}
if __name__=="__main__":print(json.dumps(build(),sort_keys=True,indent=2))
