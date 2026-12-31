"""Read-only URE typed diagnostic layered after the unchanged C-IEL offline verifier."""
from hashlib import sha256
from pathlib import Path
import copy,json,sys
from ciel_snapshot_verify import verify
from ciel_snapshot_replay import build
from native_eql.ure_typed_audit import audit_arithmetic

def check(b):
    if not b:raise RuntimeError("Equilibria URE replay mismatch")
def verify_with_typed(snapshot,descriptor):
    # Never substitute the mathematical adapter for the original receipt guard.
    old=verify(snapshot,descriptor)
    typed=audit_arithmetic(snapshot["records"])
    for k in ("balances","nonces","claims"):check(old[k]==typed[k])
    return {"legacy":old,"typed":typed,"live_finality_verified":False,"authorization":False}
def fixture():
    # Independently reconstruct the existing synthetic three-record ABI case.
    addr=lambda n:"0x"+f"{n:040x}";h=lambda n:"0x"+f"{n:064x}"
    vault,asset,a,b=map(addr,(10,11,12,13));domain=sha256(b"IEL-EQL-CIEL-SETTLEMENT-v2").digest()
    def pack(*v):
        words=[(bytes.fromhex(x[2:]).rjust(32,b"\0") if isinstance(x,str) else x.to_bytes(32,"big")) for x in v]
        return "0x"+sha256(domain+b"".join(words)).hexdigest()
    head=h(0);records=[]
    for i,(kind,actor,recipient,amount,nonce,claims,entropy) in enumerate([(1,a,a,9,0,9,4),(2,a,b,4,1,9,7),(3,b,b,1,0,8,9)],1):
        source=h(i+100);evidence=source
        if kind==2:evidence=pack(11155111,vault,a,b,4,1,9,0,head,source)
        new=pack(11155111,vault,i,head,kind,actor,recipient,amount,nonce,evidence,claims,entropy)
        rec={"index":str(i),"actor":actor,"recipient":recipient,"kind":kind,"amount":str(amount),"nonce":str(nonce),"evidence":evidence,"claims":str(claims),"entropy":str(entropy),"previous":head,"head":new,"tx":h(i),"block":"100","logIndex":str(i)}
        if kind==2:rec["ciel"]={"sourceEvidence":source,"senderBefore":"9","recipientBefore":"0","priorHead":head,"certificate":evidence}
        records.append(rec);head=new
    s={"mode":"sepolia-finalized-ciel-snapshot","chainId":11155111,"settlement":vault,"asset":asset,"records":records,
       "checkpoint":{"head":head,"sequence":"3","claims":"8","vaultBalance":"8","block":"101","blockHash":h(999)}}
    return s,{k:copy.deepcopy(s[k]) for k in ("chainId","settlement","asset","checkpoint")}
def run():
    s,d=fixture();got=verify_with_typed(s,d)
    check(got["legacy"]==build()["result"])
    refused=0
    for fn in (lambda t:t["records"][1].update(nonce="0"),lambda t:t["records"][1]["ciel"].update(senderBefore="8"),lambda t:t["records"][2].update(claims="9"),lambda t:t["checkpoint"].update(blockHash="0x"+"ff"*32),lambda t:t["records"].reverse()):
        x=copy.deepcopy(s);fn(x)
        try:verify_with_typed(x,d)
        except (ValueError,KeyError):refused+=1
        else:raise RuntimeError("legacy negative accepted")
    return {"schema":"eql-ure-typed/1","synthetic":True,"matched_legacy":True,"typed":got["typed"],"negative_controls":refused,"authorization":False,"live_finality_verified":False}
if __name__=="__main__":
    raw=json.dumps(run(),sort_keys=True,indent=2)+"\n"
    if "--verify" in sys.argv:check(raw==Path(__file__).with_name("URE_CIEL_CERTIFICATE.json").read_text())
    print(raw,end="")
