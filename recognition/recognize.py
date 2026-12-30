"""Finite recognition-completion and exact minimum worst-case next probe.
All observations must be externally acquired. A probe is a labelled column in
a declared finite candidate carrier, not a claim that economic reality is finite.
"""
from functools import lru_cache
from itertools import combinations
from equilibrium import interval

def classify(supply, world):
    lo, hi = interval(supply, [(world["id"],world["wanted"])])
    return 1 if lo > 25 else -1 if hi < -25 else 0

def plan(supply, worlds, observations):
    if not worlds:
        raise ValueError("empty source contract")
    interval(supply, [(w["id"],w["wanted"]) for w in worlds])
    probes = tuple(sorted(worlds[0]["readings"]))
    if any(set(w["readings"]) != set(probes) for w in worlds):
        raise ValueError("inconsistent probe manifest")
    if not set(observations) <= set(probes):
        raise ValueError("unknown probe")
    if any(not isinstance(w["readings"][p], str) for w in worlds for p in probes):
        raise ValueError("probe outputs must be opaque strings")
    active = tuple(i for i,w in enumerate(worlds) if all(w["readings"][p]==v for p,v in observations.items()))
    if not active:
        raise ValueError("inconsistent evidence")
    targets = tuple(classify(supply,w) for w in worlds)

    def split(ids,p):
        groups = {}
        for i in ids:
            groups.setdefault(worlds[i]["readings"][p], []).append(i)
        return tuple(tuple(v) for v in groups.values())

    @lru_cache(None)
    def solve(ids, remaining):
        if len({targets[i] for i in ids}) == 1:
            return 0, None
        best = None
        for p in remaining:
            parts = split(ids,p)
            if len(parts) <= 1:
                continue
            tail = tuple(q for q in remaining if q!=p)
            costs = [solve(g,tail)[0] for g in parts]
            if any(c is None for c in costs):
                continue
            candidate = (1+max(costs),p)
            if best is None or candidate < best:
                best = candidate
        return best if best is not None else (None,None)

    remaining = tuple(p for p in probes if p not in observations)
    cost, probe = solve(active,remaining)
    rows = [(worlds[i]["id"],worlds[i]["wanted"]) for i in active]
    lo, hi = interval(supply, rows)
    static_min = None
    for k in range(len(remaining)+1):
        for bank in combinations(remaining,k):
            seen = {}
            for i in active:
                key = tuple(worlds[i]["readings"][p] for p in bank)
                seen.setdefault(key,set()).add(targets[i])
            if all(len(v)==1 for v in seen.values()):
                static_min = k
                break
        if static_min is not None:
            break
    status = "determined" if cost==0 else "acquire" if probe is not None else "unresolvable"
    return {"status":status,"lowerBps":lo,"upperBps":hi,
            "direction":(1 if lo>25 else -1 if hi< -25 else 0) if status=="determined" else 0,
            "candidate_ids":[w[0] for w in rows],"next_probe":probe,
            "adaptive_worst_case":cost,"minimum_fixed_bank":static_min}

def synthetic_deck():
    return [{"id":f"{group}-{sign}","wanted":1100 if sign else 900,
             "readings":{"sector":str(group),**{f"p{i}":str(int(i==group and sign==1)) for i in range(3)}}}
            for group in range(3) for sign in range(2)]
