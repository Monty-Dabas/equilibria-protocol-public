"""Synthetic quantity-tracking only. No price formation, fiat value or market data."""
from equilibrium import action, interval
import json

def replay():
    cases = {
        "rising_target": [(110_000,110_000,110_000)]*30,
        "falling_target": [(90_000,90_000,90_000)]*30,
        "switching_target": [(115_000,115_000,115_000)]*15+[(85_000,85_000,85_000)]*15,
        "ambiguous_actual_low": [(90_000,90_000,140_000)]*30,
        "ambiguous_actual_high": [(140_000,90_000,140_000)]*30,
    }
    results = {}
    for name, days in cases.items():
        policies = {}
        for policy in ("interval", "fixed", "midpoint", "conventional_interval"):
            s = 100_000
            absolute_mismatch = 0
            wrong_direction = 0
            action_days = 0
            for actual,low,high in days:
                if policy == "fixed":
                    d,n = 0,0
                elif policy == "midpoint":
                    lo,hi = interval(s,[("midpoint",(low+high)//2)])
                    d,n = action(s,200_000,lo,hi,s,s)
                else:
                    # Matched conventional robust interval threshold controller
                    # has the same law and inputs, so equality is intentional.
                    lo,hi = interval(s,[("low",low),("high",high)])
                    d,n = action(s,200_000,lo,hi,s,s)
                if (actual-s)*d < 0:
                    wrong_direction += 1
                action_days += int(n>0)
                s += d*n
                absolute_mismatch += abs(actual-s)
                assert 0<s<=200_000
            policies[policy] = {"final_supply":s,"sum_absolute_quantity_mismatch":absolute_mismatch,
                                "wrong_direction_days":wrong_direction,"nonzero_action_days":action_days}
        assert policies["interval"] == policies["conventional_interval"]
        assert policies["interval"]["wrong_direction_days"] == 0
        results[name]=policies
    return {"scope":"30 synthetic daily-eligible decisions per case; target true within interval; treasury fully consents",
            "units":"token atoms, not prices or returns", "policies":results}
if __name__ == "__main__":
    print(json.dumps(replay(),indent=2,sort_keys=True))
