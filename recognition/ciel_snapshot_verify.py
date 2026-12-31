"""Offline C-IEL v0.7 receipt verification. No RPC, signing, or authorization."""
from hashlib import sha256
from math import isqrt
import json,re,sys

ZERO="0x"+"00"*32
ZERO_ADDRESS="0x"+"00"*20
DOMAIN=sha256(b"IEL-EQL-CIEL-SETTLEMENT-v2").digest()
LIMIT=2**256

def need(ok,msg):
    if not ok:raise ValueError(msg)

def uint(v):
    need(type(v) is str and re.fullmatch(r"0|[1-9][0-9]*",v) is not None and len(v)<=78,"noncanonical uint")
    n=int(v);need(n<LIMIT,"uint overflow");return n

def word(n):
    need(type(n) is int and 0<=n<LIMIT,"uint overflow")
    return n.to_bytes(32,"big")

def hexbytes(v,n):
    need(type(v) is str and re.fullmatch("0x[0-9a-fA-F]{"+str(2*n)+"}",v) is not None,"malformed hex")
    return bytes.fromhex(v[2:])

def addr(v):
    return "0x"+hexbytes(v,20).hex()

def aw(v):
    return bytes(12)+hexbytes(v,20)

def digest(*words):
    return "0x"+sha256(b"".join(words)).hexdigest()

def hashword(v):
    return hexbytes(v,32)

def canonical(v):
    return json.dumps(v,sort_keys=True,separators=(",",":"),allow_nan=False).encode()

def verify(snapshot,authenticated_descriptor):
    """Descriptor must be independently authenticated; equality isn't finality proof."""
    need(snapshot["mode"]=="sepolia-finalized-ciel-snapshot" and type(snapshot["chainId"]) is int and snapshot["chainId"]==11155111,"Sepolia snapshot only")
    fields=("chainId","settlement","asset","checkpoint")
    need({k:snapshot[k] for k in fields}==authenticated_descriptor,"checkpoint descriptor mismatch")
    cp=snapshot["checkpoint"];end=uint(cp["block"]);hashword(cp["blockHash"])
    vault=addr(snapshot["settlement"]);asset=addr(snapshot["asset"])
    need(vault!=ZERO_ADDRESS and asset!=ZERO_ADDRESS and vault!=asset,"invalid contract descriptor")
    state={};nonces={};claims=entropy=0;head=ZERO;previous=(-1,-1)
    records=snapshot["records"]
    need(type(records) is list and len(records)==uint(cp["sequence"]),"incomplete sequence")
    for i,r in enumerate(records,1):
        need(uint(r["index"])==i,"sequence mismatch")
        pos=(uint(r["block"]),uint(r["logIndex"]))
        need(previous<pos and pos[0]<=end,"order or block mismatch");previous=pos
        hashword(r["tx"])
        actor=addr(r["actor"]);recipient=addr(r["recipient"])
        need(actor not in (ZERO_ADDRESS,vault),"invalid actor")
        amount=uint(r["amount"]);nonce=uint(r["nonce"]);kind=r["kind"];evidence=r["evidence"]
        need(type(kind) is int and kind in (1,2,3) and amount>0 and evidence!=ZERO and hashword(evidence)!=bytes(32),"invalid receipt")
        need(nonce==nonces.get(actor,0) and r["previous"]==head,"stale nonce or head")
        a=state.get(actor,0);b=state.get(recipient,0)
        if kind==2:
            need(recipient not in (actor,ZERO_ADDRESS,vault) and a>=amount,"invalid send")
            c=r["ciel"];source=c["sourceEvidence"]
            need(hashword(source)!=bytes(32),"missing source evidence")
            need(uint(c["senderBefore"])==a and uint(c["recipientBefore"])==b and c["priorHead"]==head,"prebalance or head mismatch")
            expected=digest(DOMAIN,word(11155111),aw(vault),aw(actor),aw(recipient),word(amount),word(nonce),word(a),word(b),hashword(head),hashword(source))
            need(c["certificate"]==expected and evidence==expected,"transfer certificate mismatch")
            state[actor]=a-amount;state[recipient]=b+amount
        else:
            need(recipient==actor and "ciel" not in r,"invalid deposit/withdraw receipt")
            if kind==1:
                state[actor]=a+amount;claims+=amount
            else:
                need(a>=amount,"insufficient claim")
                state[actor]=a-amount;claims-=amount
        nonces[actor]=nonce+1
        entropy+=1+isqrt(amount)
        need(claims==uint(r["claims"]) and entropy==uint(r["entropy"]),"claims or entropy mismatch")
        word(state[actor]);word(state.get(recipient,0));word(nonces[actor])
        expected=digest(DOMAIN,word(11155111),aw(vault),word(i),hashword(head),word(kind),aw(actor),aw(recipient),word(amount),word(nonce),hashword(evidence),word(claims),word(entropy))
        need(expected==r["head"],"receipt head mismatch")
        head=expected
    need(sum(state.values())==claims==uint(cp["claims"]) and head==cp["head"],"checkpoint mismatch")
    need(uint(cp["vaultBalance"])>=claims,"underbacked checkpoint")
    return {"status":"OFFLINE_CONSISTENCY_ONLY","records":len(records),"claims":str(claims),"head":head,
            "balances":{k:str(v) for k,v in sorted(state.items())},"nonces":{k:str(v) for k,v in sorted(nonces.items())},
            "snapshot_sha256":sha256(canonical(snapshot)).hexdigest(),"live_finality_verified":False,"authorization":False}

if __name__=="__main__":
    if len(sys.argv)!=3:raise SystemExit("Usage: python recognition/ciel_snapshot_verify.py snapshot.json independently-authenticated-descriptor.json")
    with open(sys.argv[1]) as f:s=json.load(f)
    with open(sys.argv[2]) as f:d=json.load(f)
    print(json.dumps(verify(s,d),sort_keys=True,indent=2))
