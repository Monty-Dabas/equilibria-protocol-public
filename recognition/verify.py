"""Finite integer replay and adverse controls. No dependencies; no network."""
from equilibrium import action, evidence, interval
from fractions import Fraction
import json
from itertools import combinations, product
from recognize import plan, synthetic_deck

def verify():
    counts = {"quote_bounds": 0, "refinement": 0, "quorum_pairs": 0, "directions": 0, "negative_controls": 0}
    for supply, headroom, treasury_fraction, allowance, lo, hi in product(
        (1, 9, 99, 100, 1000, 10001, 10**21),
        (0, 1, 1000, 10**22), (0, 1, 2), (0, 1, 10**22),
        (-10000, -126, -125, -26, -25, -1, 0, 25, 26, 125, 126, 10000),
        (-10000, -126, -125, -26, -25, -1, 0, 25, 26, 125, 126, 10000)):
        if lo > hi:
            continue
        cap = supply + headroom
        treasury = supply * treasury_fraction // 2
        d, n = action(supply, cap, lo, hi, treasury, allowance)
        assert 0 <= n <= supply // 100
        assert 0 < supply + d*n <= cap
        assert (d == 0) == (n == 0)
        if d == 1:
            assert lo > 25 and n <= cap-supply
        elif d == -1:
            assert hi < -25 and n <= min(treasury, allowance)
        if lo <= 25 and hi >= -25:
            assert (d, n) == (0, 0)
        counts["quote_bounds"] += 1
    # Exact containment of clipped rational pressures and monotone refinement.
    for supply in (3, 17, 1000, 10003):
        worlds = [(str(i), w) for i, w in enumerate((0, supply//2, supply, supply+1, supply*3))]
        for k in range(1, len(worlds)+1):
            for subset in combinations(worlds, k):
                lo, hi = interval(supply, subset)
                for _, w in subset:
                    p = max(-10000, min(10000, Fraction(10000*(w-supply), supply)))
                    assert lo <= p <= hi
                for world in subset:
                    sublo, subhi = interval(supply, [world])
                    assert lo <= sublo <= subhi <= hi
                    counts["refinement"] += 1
    for a, b in product(combinations(range(3), 2), repeat=2):
        assert set(a) & set(b)
        counts["quorum_pairs"] += 1
    # Same evidence cannot distinguish opposite monetary directions.
    assert interval(1000, [("low", 900), ("high", 1100)]) == (-1000, 1000)
    assert action(1000, 2000, -1000, 1000, 1000, 1000) == (0, 0)
    assert action(1000, 2000, 125, 250, 1000, 1000) == (1, 10)
    assert action(1000, 2000, -250, -125, 1000, 1000) == (-1, 10)
    counts["directions"] = 3
    for fn in (
        lambda: interval(1000, []),
        lambda: interval(1000, [("x", -1)]),
        lambda: interval(1000, [("x", 1), ("x", 2)]),
        lambda: action(1000, 2000, 20, -20, 1000, 1000),
        lambda: action(0, 100, 50, 100, 0, 0),
        lambda: evidence(1000, [("x", 1001)], "", 100, 0, "synthetic"),
    ):
        try:
            fn()
        except ValueError:
            counts["negative_controls"] += 1
        else:
            raise AssertionError("invalid input admitted")
    p, h = evidence(1000, [("b", 1100), ("a", 1050)], "synthetic-v1", 100, 0, "fixture")
    assert h == evidence(1000, [("a", 1050), ("b", 1100)], "synthetic-v1", 100, 0, "fixture")[1]
    assert h != evidence(1000, [("a", 1051), ("b", 1100)], "synthetic-v1", 100, 0, "fixture")[1]
    worlds = synthetic_deck()
    root = plan(1000,worlds,{})
    assert root["status"] == "acquire" and root["next_probe"] == "sector"
    assert root["adaptive_worst_case"] == 2 and root["minimum_fixed_bank"] == 3
    adaptive_checks = 1
    for w in worlds:
        seen = {}
        for _ in range(2):
            decision = plan(1000,worlds,seen)
            assert decision["status"] == "acquire" and decision["direction"] == 0
            probe = decision["next_probe"]
            seen[probe] = w["readings"][probe]
            adaptive_checks += 1
        decision = plan(1000,worlds,seen)
        assert decision["status"] == "determined"
        assert decision["direction"] == (1 if w["wanted"]>1000 else -1)
        adaptive_checks += 1
    blind = [{**w,"readings":{}} for w in worlds[:2]]
    assert plan(1000,blind,{})["status"] == "unresolvable"
    adaptive_checks += 1
    try:
        plan(1000,worlds,{"sector":"missing"})
    except ValueError:
        counts["negative_controls"] += 1
    else:
        raise AssertionError("empty refined fibre admitted")
    counts["adaptive_recognition"] = adaptive_checks
    return {"scope":"finite synthetic integer and rational replay only", "counts":counts,
            "adaptive_synthetic_deck":root,
            "total":sum(counts.values()), "example":{"record":p,"evidenceHash":h},
            "limitations":["candidate coverage is externally supplied","not market stability or field validation","not EVM execution"]}

if __name__ == "__main__":
    print(json.dumps(verify(), indent=2, sort_keys=True))
