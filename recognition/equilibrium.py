"""Exact finite-candidate monetary *policy adapter*, not an economic oracle."""
from fractions import Fraction
from hashlib import sha256
import json

BPS = 10_000
SEAM = 25
MAX_CHANGE = 100

def exact_int(x, name):
    if type(x) is not int:
        raise ValueError(f"{name} must be an integer")
    return x

def interval(supply, candidates):
    """Outward-rounded interval for desired circulating balances, in token atoms.
    Candidate pairs (world_id, desired_balance_atoms) must come from a supplied
    coverage contract; this function cannot establish actual-world coverage.
    """
    if exact_int(supply, "supply") <= 0:
        raise ValueError("nonpositive supply")
    if not candidates:
        raise ValueError("empty compatible fibre")
    identifiers = set()
    pressures = []
    for identifier, wanted in candidates:
        if not isinstance(identifier, str) or not identifier or identifier in identifiers:
            raise ValueError("missing or duplicate world ID")
        identifiers.add(identifier)
        if exact_int(wanted, "desired balance") < 0:
            raise ValueError("negative desired balance")
        p = Fraction(BPS * (wanted - supply), supply)
        pressures.append(max(-BPS, min(BPS, p)))
    lo, hi = min(pressures), max(pressures)
    return lo.numerator // lo.denominator, -((-hi.numerator) // hi.denominator)

def action(supply, cap, lo, hi, treasury, allowance):
    """Solidity quote parity, all monetary quantities in token atoms."""
    for x in (supply, cap, lo, hi, treasury, allowance):
        exact_int(x, "quote operand")
    if not 0 < supply <= cap or not 0 <= treasury <= supply or allowance < 0:
        raise ValueError("invalid accounting state")
    if not -BPS <= lo <= hi <= BPS:
        raise ValueError("invalid interval")
    amount = 0
    if lo > SEAM:
        amount = min(supply * min(MAX_CHANGE, lo - SEAM) // BPS, cap - supply)
        return (1 if amount else 0, amount)
    if hi < -SEAM:
        amount = min(supply * min(MAX_CHANGE, -hi - SEAM) // BPS,
                     supply - 1, treasury, allowance)
        return (-1 if amount else 0, amount)
    return (0, 0)

def evidence(supply, candidates, source_contract, observed_at, epoch, provenance):
    """Deterministic SHA-256 commitment to the source-labelled candidate record.
    This is an IEL-compatible evidence field, not an IEL ledger entry/signature.
    Do not include confidential source readings in a public artifact.
    """
    if not isinstance(source_contract, str) or not source_contract or not isinstance(provenance, str) or not provenance:
        raise ValueError("missing source/provenance")
    if exact_int(observed_at, "observed_at") < 0 or exact_int(epoch, "epoch") != observed_at // 86400:
        raise ValueError("invalid observation epoch")
    rows = sorted(candidates)
    lo, hi = interval(supply, rows)
    packet = dict(schema="EQL-recognition-test-v1", source_contract=source_contract,
                  supply=supply, candidates=rows, lowerBps=lo, upperBps=hi,
                  observedAt=observed_at, epoch=epoch, provenance=provenance)
    payload = json.dumps(packet, sort_keys=True, separators=(",", ":"), ensure_ascii=True).encode()
    return packet, "0x" + sha256(payload).hexdigest()
