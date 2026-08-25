# NetSage AI

> **AI-Assisted Cisco Network Troubleshooting Helper**  
> Academic Project – Cisco + Applied AI | Python + FastAPI + React

---

## 🎯 Project Overview

NetSage AI is a full-stack academic prototype demonstrating how AI can assist — but **never replace** — human judgment in Cisco network troubleshooting. The system combines:

- **32 realistic Cisco Packet Tracer troubleshooting cases** (VLAN, Gateway, DHCP, DNS, Routing, ACL, NAT, Wireless)
- **AI diagnosis** via LLM (real AI) or deterministic fallback (Demo Mode)
- **Deterministic Python rule checker** (independent of AI)
- **Human review workflow** (Accept / Edit / Reject — mandatory)
- **Responsible AI logging** with 7 documented AI error examples
- **Dashboard** with live charts and statistics
- **Guided demo** walkthrough for presentations

---

## 🏗️ Architecture

```mermaid
graph TB
    subgraph Frontend ["React Frontend (Vite, port 5173)"]
        A[Dashboard] --> API
        B[Diagnose Case] --> API
        C[Case Library] --> API
        D[Responsible AI] --> API
        E[Demo] --> API
    end
    subgraph Backend ["FastAPI Backend (port 8000)"]
        API --> F[main.py]
        F --> G[ai/diagnosis.py]
        F --> H[rules/checker.py]
        F --> I[data/cases.json]
        F --> J[db/database.py]
        G --> K{OpenAI API\nor DEMO fallback}
        J --> L[(SQLite reviews.db)]
    end
    subgraph Data
        I --> M[32 Cases JSON+CSV]
        N[responsible_ai/review_log.csv]
    end
```

---

## 📁 Project Structure

```
netsage-ai/
├── backend/
│   ├── main.py                  # FastAPI app — all routes
│   ├── requirements.txt
│   ├── .env.example             # API key configuration
│   ├── ai/
│   │   ├── diagnosis.py         # LLM + Demo fallback engine
│   │   └── prompts.py           # Prompt builder
│   ├── rules/
│   │   └── checker.py           # Deterministic rule checks (AI-independent)
│   ├── data/
│   │   ├── cases.json           # 32 troubleshooting cases
│   │   └── cases.csv            # Same in CSV format
│   ├── models/
│   │   └── schemas.py           # Pydantic models
│   └── db/
│       └── database.py          # SQLite async operations
├── frontend/
│   └── src/
│       ├── App.jsx
│       ├── index.css            # Full design system
│       ├── pages/
│       │   ├── Dashboard.jsx
│       │   ├── DiagnoseCase.jsx
│       │   ├── CaseLibrary.jsx
│       │   ├── ResponsibleAI.jsx
│       │   └── Demo.jsx
│       ├── components/
│       │   ├── Navbar.jsx
│       │   ├── DiagnosisResult.jsx
│       │   ├── RuleCheckerResults.jsx
│       │   ├── HumanReviewPanel.jsx
│       │   └── VerificationPanel.jsx
│       └── services/
│           └── api.js
├── prompts/
│   └── diagnose_prompt.md       # AI system prompt with 3 worked examples
├── responsible_ai/
│   └── review_log.csv           # 7 documented AI error cases
├── tests/
│   └── test_checker.py          # Unit tests for rule checker
└── README.md
```

---

## ⚡ Quick Start

### 1. Clone / Open the project

```bash
cd netsage-ai
```

### 2. Backend Setup

```bash
cd backend

# Install Python dependencies
pip install -r requirements.txt

# (Optional) Configure AI – copy and fill in your OpenAI key
cp .env.example .env
# Edit .env and set OPENAI_API_KEY=sk-...

# Start the backend
uvicorn main:app --reload --host 0.0.0.0 --port 8000
```

The API will be available at: http://localhost:8000  
Swagger docs at: http://localhost:8000/docs

### 3. Frontend Setup

```bash
cd frontend
npm install
npm run dev
```

The app will be available at: http://localhost:5173

### 4. Run Tests

```bash
# From the project root
pytest tests/test_checker.py -v
```

---

## 🔑 AI Configuration

| Configuration | Description |
|---|---|
| `OPENAI_API_KEY` | Your OpenAI API key. Leave empty for Demo Mode. |
| `OPENAI_MODEL` | Default: `gpt-4o-mini` (cost-efficient) |
| `OPENAI_BASE_URL` | For Azure, Ollama, or other compatible APIs |

> **Demo Mode**: When no API key is set, the system uses a deterministic keyword-matching engine. The UI clearly labels all responses as "DEMO MODE" with a warning banner. This is NOT passed off as real AI output.

---

## 📊 Case Dataset

| Category | Count | IDs |
|---|---|---|
| VLAN | 4 | VLAN-001 to VLAN-004 |
| Default Gateway | 4 | GW-001 to GW-004 |
| DHCP | 4 | DHCP-001 to DHCP-004 |
| DNS | 4 | DNS-001 to DNS-004 |
| Routing | 5 | ROUTE-001 to ROUTE-005 |
| ACL | 4 | ACL-001 to ACL-004 |
| NAT | 3 | NAT-001 to NAT-003 |
| Wireless | 4 | WIFI-001 to WIFI-004 |
| **Total** | **32** | |

Each case contains: case_id, title, category, symptom, topology_note, show_command_outputs, expected_fault, osi_layer, concept_tag, severity, expected_next_command, expected_fix.

---

## 🤖 AI Prompt Design

The prompt (`prompts/diagnose_prompt.md`) instructs the AI to:

1. Parse the symptom carefully
2. Analyze topology information
3. Inspect show-command outputs
4. Identify evidence supporting/refuting each hypothesis
5. Identify missing evidence
6. Determine root cause
7. Assign confidence (low/medium/high)
8. Identify OSI layer
9. Recommend next diagnostic command
10. Recommend exact CLI fix steps
11. **Always set `human_review_required: true`**

The prompt includes **3 worked examples** (VLAN, Routing, DHCP) so the AI understands the expected response format.

---

## 🔍 Python Rule Checker

The deterministic rule checker (`backend/rules/checker.py`) is **completely independent of the AI**:

| Function | What It Checks |
|---|---|
| `check_duplicate_ips()` | Same IP on multiple interfaces |
| `check_subnet_masks()` | Inconsistent or suspicious masks |
| `check_gateway_mismatch()` | Gateway outside host subnet |
| `check_interface_status()` | Admin-down or physically-down interfaces |
| `check_missing_vlan()` | Access ports on inactive/missing VLANs |
| `check_missing_routes()` | Empty routing table, missing default route |

Returns structured results with rule, status (PASS/FAIL/WARN/INFO), severity, evidence, and recommendation.

---

## 👤 Human Review System

Every diagnosis requires human review:

- **Accept** – Engineer agrees with AI diagnosis
- **Edit** – Engineer corrects root cause, explanation, or fix
- **Reject** – Engineer rejects diagnosis with required reason

All decisions are stored in SQLite with timestamp and reviewer ID. The Responsible AI page shows aggregate statistics and documented error cases.

---

## 📋 Responsible AI

The `responsible_ai/review_log.csv` contains **7 pre-seeded examples** where the AI was wrong:

1. **ROUTE-003** – AI assumed ACL issue; actual issue was wrong next-hop in static route
2. **DHCP-003** – AI suggested server was down; actual issue was missing ip helper-address
3. **DNS-002** – AI assumed server misconfiguration; actual issue was ACL blocking UDP 53
4. **WIFI-003** – AI identified only isolation issue; missed unapplied ACL
5. **ACL-002** – AI assumed ACL on correct interface; ACL was on wrong interface/direction
6. **NAT-001** – AI focused on ACL; missed missing ip nat inside/outside commands
7. **VLAN-004** – AI proposed STP without reading the CDP mismatch error in output

---

## 🎮 Demo Workflow

The Demo page provides a guided 7-step walkthrough:

1. 🔴 **Broken Network** – Problem description and symptom
2. 🔍 **Gather Evidence** – Show commands and output
3. 🐍 **Python Rule Checker** – Deterministic findings
4. 🤖 **AI Diagnosis** – Live diagnosis with mode indicator
5. 👤 **Human Review** – Accept / Edit / Reject
6. 🔧 **Apply Fix** – CLI commands
7. ✅ **Verification** – Before/after comparison

---

## 🧪 Test Results

Run with:
```bash
pytest tests/test_checker.py -v
```

Tests cover:
- `check_duplicate_ips`: 4 test cases
- `check_subnet_masks`: 3 test cases  
- `check_gateway_mismatch`: 5 test cases
- `check_interface_status`: 4 test cases
- `check_missing_vlan`: 4 test cases
- `check_missing_routes`: 4 test cases
- `run_all_checks` integration: 4 test cases

---

## ⚠️ Limitations

1. **No real Packet Tracer integration** – The system analyzes text output only; it cannot connect to live devices.
2. **Demo Mode is not AI** – When no API key is configured, responses come from keyword matching, not an LLM.
3. **Show-output quality matters** – The AI and rule checker are only as good as the pasted show-command output.
4. **Single-user** – SQLite is used for simplicity; production would require PostgreSQL.

---

## 🚀 Future Improvements

- REST API integration with Cisco DNA Center / RESTCONF / NETCONF
- Real-time Packet Tracer socket integration
- Multi-user authentication and role management
- Retrieval-Augmented Generation (RAG) with Cisco documentation
- EIGRP, BGP, and IPv6 case categories
- Automated verification using expected output templates
- Export reports as PDF for project submission

---

## 📚 Assignment Requirement Mapping

| Requirement | Implementation |
|---|---|
| ≥30 cases | ✅ 32 cases in cases.json + cases.csv |
| All 8 categories | ✅ VLAN, GW, DHCP, DNS, Routing, ACL, NAT, Wireless |
| All case fields | ✅ 12 fields per case |
| AI structured JSON output | ✅ diagnose_prompt.md enforces JSON schema |
| 3 worked examples in prompt | ✅ VLAN, Routing, DHCP examples |
| Python rule checker | ✅ 6 deterministic check functions |
| Human review (Accept/Edit/Reject) | ✅ HumanReviewPanel.jsx + /review API |
| ≥5 AI error examples | ✅ 7 in review_log.csv |
| Dashboard with charts | ✅ 4 Recharts charts |
| Demo workflow | ✅ 7-step guided Demo page |
| README | ✅ This file |
| Tests | ✅ pytest test_checker.py |
| Demo/fallback mode | ✅ Clearly labeled in UI |
