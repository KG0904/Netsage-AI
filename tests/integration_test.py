import httpx

BASE = "http://localhost:8000"

# Test cases endpoint
r = httpx.get(f"{BASE}/cases")
cases = r.json()
print(f"Cases: {len(cases)} cases loaded")

# Test diagnosis endpoint
r2 = httpx.post(f"{BASE}/diagnose", json={
    "case_id": "VLAN-001",
    "symptom": "PC-A cannot ping PC-B in VLAN 10",
    "topology_note": "SW1 Catalyst 2960",
    "show_command_outputs": "show vlan brief\nVLAN 10 active Fa0/1\nVLAN 1 active Fa0/2"
}, timeout=10)
d = r2.json()
conf = d["ai_diagnosis"]["confidence"]
mode = d["ai_diagnosis"]["mode"]
print(f"Diagnosis: confidence={conf}, mode={mode}")
print(f"Rule checks: {len(d['rule_checker_results'])} checks")
print(f"Diagnosis ID: {d['diagnosis_id'][:8]}...")

# Test review endpoint
r3 = httpx.post(f"{BASE}/review", json={
    "diagnosis_id": d["diagnosis_id"],
    "case_id": "VLAN-001",
    "ai_root_cause": d["ai_diagnosis"]["root_cause"],
    "ai_confidence": "medium",
    "decision": "Accepted",
    "reviewer_notes": "Test acceptance"
})
msg = r3.json()["message"]
print(f"Review: {msg}")

# Test dashboard stats
r4 = httpx.get(f"{BASE}/dashboard/stats")
stats = r4.json()
total_cases = stats["total_cases"]
total_reviews = stats["total_reviews"]
agreement = stats["agreement_rate"]
print(f"Dashboard: {total_cases} cases, {total_reviews} reviews, AI agreement={agreement}%")

# Test responsible AI log
r5 = httpx.get(f"{BASE}/responsible-ai/log")
log = r5.json()
print(f"Responsible AI Log: {log['count']} entries")

print("\nALL API TESTS PASSED!")
