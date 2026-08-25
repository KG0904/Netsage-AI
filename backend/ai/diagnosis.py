"""
NetSage AI – AI Diagnosis Engine
==================================
Provider abstraction layer for LLM-based diagnosis.

Priority:
  1. OpenAI API (or compatible endpoint) if OPENAI_API_KEY is set
  2. Demo/fallback mode with deterministic, clearly-labeled responses

The UI is always informed of which mode is active via the 'mode' field.
Demo mode responses are NOT passed off as real AI output.
"""

import os
import json
import re
import hashlib
from typing import Optional
from dotenv import load_dotenv

load_dotenv()

OPENAI_API_KEY = os.getenv("OPENAI_API_KEY", "")
OPENAI_MODEL = os.getenv("OPENAI_MODEL", "gpt-4o-mini")
OPENAI_BASE_URL = os.getenv("OPENAI_BASE_URL", "https://api.openai.com/v1")


def _is_ai_available() -> bool:
    """Return True if a valid OpenAI-compatible API key is configured."""
    return bool(OPENAI_API_KEY and OPENAI_API_KEY.strip() and 
                not OPENAI_API_KEY.startswith("sk-placeholder"))


async def diagnose_with_ai(
    symptom: str,
    topology_note: str,
    show_command_outputs: str,
    config_info: Optional[str] = None
) -> dict:
    """
    Main diagnosis entry point.
    
    If OPENAI_API_KEY is set and valid, uses the real LLM.
    Otherwise, falls back to deterministic demo mode.
    
    Always returns a dict matching the AIdiagnosisResult schema.
    """
    if _is_ai_available():
        try:
            return await _call_openai(symptom, topology_note, show_command_outputs, config_info)
        except Exception as e:
            # Gracefully fall back to demo mode on API errors
            result = _demo_fallback(symptom, topology_note, show_command_outputs)
            result["mode"] = "DEMO"
            result["alternative_causes"] = result.get("alternative_causes", []) + [
                f"[API Error – Fallback mode active: {str(e)[:100]}]"
            ]
            return result
    else:
        return _demo_fallback(symptom, topology_note, show_command_outputs)


async def _call_openai(
    symptom: str,
    topology_note: str,
    show_command_outputs: str,
    config_info: Optional[str] = None
) -> dict:
    """Call OpenAI-compatible API and parse the structured JSON response."""
    from openai import AsyncOpenAI
    from ai.prompts import build_messages
    
    client = AsyncOpenAI(api_key=OPENAI_API_KEY, base_url=OPENAI_BASE_URL)
    messages = build_messages(symptom, topology_note, show_command_outputs, config_info)
    
    response = await client.chat.completions.create(
        model=OPENAI_MODEL,
        messages=messages,
        temperature=0.1,  # Low temperature for consistent, factual output
        max_tokens=2000,
        response_format={"type": "json_object"}
    )
    
    content = response.choices[0].message.content
    parsed = json.loads(content)
    
    # Enforce human_review_required = True always
    parsed["human_review_required"] = True
    parsed["mode"] = "AI"
    
    # Normalize fields
    parsed.setdefault("missing_evidence", [])
    parsed.setdefault("alternative_causes", [])
    parsed.setdefault("fix_steps", [])
    parsed.setdefault("evidence", [])
    
    return parsed


def _demo_fallback(
    symptom: str,
    topology_note: str,
    show_command_outputs: str
) -> dict:
    """
    Deterministic demo mode diagnosis.
    
    Uses keyword matching to produce a plausible but clearly labeled response.
    This is NOT AI – it is a rule-based fallback for demonstration purposes.
    The mode field is always set to "DEMO" so the UI can display a warning.
    """
    symptom_lower = symptom.lower()
    output_lower = show_command_outputs.lower()
    topo_lower = topology_note.lower()
    combined = symptom_lower + " " + output_lower + " " + topo_lower
    
    # Keyword-based category detection
    if any(k in combined for k in ["vlan", "access vlan", "trunk", "native vlan", "switchport"]):
        if "inactive" in output_lower:
            return _demo_response(
                root_cause="VLAN assigned to access port does not exist in the VLAN database, causing the port to be inactive.",
                confidence="medium",
                evidence=[
                    "Port shows 'Inactive' status in show vlan brief or switchport output",
                    "VLAN ID referenced but not present in VLAN database"
                ],
                osi_layer="Layer 2 (Data Link)",
                concept="VLAN",
                next_command="show vlan brief",
                fix_steps=[
                    "Create the missing VLAN: vlan <id>",
                    "Name it: name <VLAN_NAME>",
                    "Verify: show vlan brief"
                ],
                alternatives=["Trunk misconfiguration preventing VLAN propagation", "VTP pruning removing the VLAN"]
            )
        elif "trunk" in combined or "allowed" in combined:
            return _demo_response(
                root_cause="VLAN is not included in the trunk's allowed VLAN list, causing inter-VLAN traffic to be dropped.",
                confidence="medium",
                evidence=[
                    "Trunk port shows limited allowed VLANs in show interfaces trunk",
                    "Specific VLAN traffic is being dropped while others work"
                ],
                osi_layer="Layer 2 (Data Link)",
                concept="VLAN",
                next_command="show interfaces trunk",
                fix_steps=[
                    "Add VLAN to trunk: switchport trunk allowed vlan add <id>",
                    "Verify: show interfaces trunk"
                ],
                alternatives=["VLAN not created on switch", "Native VLAN mismatch on trunk"]
            )
        elif "native" in combined or "mismatch" in combined:
            return _demo_response(
                root_cause="Native VLAN mismatch between the two ends of a trunk link, causing untagged frame misdelivery.",
                confidence="medium",
                evidence=[
                    "CDP-4-NATIVE_VLAN_MISMATCH warning in logs",
                    "Different native VLANs configured on each end of the trunk"
                ],
                osi_layer="Layer 2 (Data Link)",
                concept="VLAN",
                next_command="show interfaces trunk",
                fix_steps=[
                    "Match native VLANs on both ends: switchport trunk native vlan <id>",
                    "Verify: show interfaces trunk on both switches"
                ],
                alternatives=["Incorrect VLAN allowed list", "STP blocking port"]
            )
        else:
            return _demo_response(
                root_cause="Port is assigned to the wrong VLAN, placing the host in a different broadcast domain than intended.",
                confidence="medium",
                evidence=[
                    "Host cannot communicate with peers despite same IP subnet",
                    "show vlan brief shows port in incorrect VLAN"
                ],
                osi_layer="Layer 2 (Data Link)",
                concept="VLAN",
                next_command="show vlan brief",
                fix_steps=[
                    "Reassign port: switchport access vlan <correct-id>",
                    "Verify: show vlan brief"
                ],
                alternatives=["VLAN does not exist", "Trunk not carrying the VLAN"]
            )
    
    elif any(k in combined for k in ["default gateway", "gateway", "cannot reach", "off-subnet", "off subnet"]):
        if "shutdown" in output_lower or "administratively down" in output_lower:
            return _demo_response(
                root_cause="Router interface serving as the default gateway is administratively shut down.",
                confidence="high",
                evidence=[
                    "Interface shows 'administratively down' in show ip interface brief",
                    "'shutdown' command present in interface configuration"
                ],
                osi_layer="Layer 3 (Network)",
                concept="Default Gateway",
                next_command="show ip interface brief",
                fix_steps=[
                    "Bring up interface: no shutdown",
                    "Verify: show ip interface brief"
                ],
                alternatives=["Wrong IP on router interface", "Physical connectivity issue"]
            )
        else:
            return _demo_response(
                root_cause="Host has an incorrect default gateway configured that does not match the router interface on the same subnet.",
                confidence="medium",
                evidence=[
                    "Host gateway IP does not match any router interface in the same subnet",
                    "Host can reach local subnet but not remote networks"
                ],
                osi_layer="Layer 3 (Network)",
                concept="Default Gateway",
                next_command="show ip interface brief",
                fix_steps=[
                    "Identify correct router interface IP for the host's subnet",
                    "Update host default gateway to match router interface IP"
                ],
                alternatives=["Router interface misconfigured with wrong subnet mask", "Router interface is down"]
            )
    
    elif any(k in combined for k in ["dhcp", "169.254", "apipa", "ip address", "lease"]):
        if "excluded" in output_lower and ("1 192.168" in output_lower or "0 10." in output_lower):
            return _demo_response(
                root_cause="DHCP excluded-address range covers the entire pool, leaving no addresses for dynamic assignment.",
                confidence="high",
                evidence=[
                    "ip dhcp excluded-address covers full usable range",
                    "show ip dhcp pool shows 0 leased addresses"
                ],
                osi_layer="Layer 3 (Network)",
                concept="DHCP",
                next_command="show ip dhcp pool",
                fix_steps=[
                    "Remove overly broad exclusion: no ip dhcp excluded-address <range>",
                    "Add correct exclusion for static hosts only",
                    "Verify: show ip dhcp pool"
                ],
                alternatives=["DHCP service disabled", "DHCP pool network mismatch"]
            )
        elif "helper" in combined or "relay" in combined:
            return _demo_response(
                root_cause="DHCP relay agent (ip helper-address) not configured on the router interface facing the DHCP clients' subnet.",
                confidence="medium",
                evidence=[
                    "Clients on remote subnet get no DHCP response",
                    "No ip helper-address configured on router interface"
                ],
                osi_layer="Layer 3 (Network)",
                concept="DHCP",
                next_command="show running-config interface",
                fix_steps=[
                    "Add relay: ip helper-address <DHCP-server-IP> on client-facing interface",
                    "Verify: show running-config interface <if>"
                ],
                alternatives=["DHCP server unreachable", "DHCP pool exhausted"]
            )
        else:
            return _demo_response(
                root_cause="DHCP pool misconfiguration – either wrong default-router, wrong network, or conflicting exclusions.",
                confidence="low",
                evidence=[
                    "Hosts receive 169.254.x.x (APIPA) indicating no DHCP response",
                    "DHCP pool configuration requires review"
                ],
                osi_layer="Layer 3 (Network)",
                concept="DHCP",
                next_command="show ip dhcp pool",
                fix_steps=[
                    "Review pool: show ip dhcp pool",
                    "Verify default-router matches router interface IP",
                    "Check excluded-address ranges"
                ],
                alternatives=["DHCP server unreachable", "ip helper-address missing"]
            )
    
    elif any(k in combined for k in ["dns", "hostname", "name resolution", "nslookup", "cannot find host"]):
        return _demo_response(
            root_cause="DNS resolution failure. The DNS server configured on the host is either unreachable, misconfigured, or has an incorrect zone.",
            confidence="medium",
            evidence=[
                "IP connectivity works but hostname resolution fails",
                "nslookup returns NXDOMAIN or timeout"
            ],
            osi_layer="Layer 7 (Application)",
            concept="DNS",
            next_command="show ip dhcp pool",
            fix_steps=[
                "Verify DNS server IP in DHCP pool or static config",
                "Test DNS: nslookup <hostname> <dns-server-ip>",
                "Check ACL for UDP port 53 if DNS server is on different subnet"
            ],
            alternatives=["Firewall blocking UDP 53", "DNS zone deleted or misconfigured", "DNS service not running"]
        )
    
    elif any(k in combined for k in ["route", "routing", "ospf", "static route", "unreachable", "no route"]):
        if "ospf" in combined and ("area" in combined or "neighbor" in combined):
            return _demo_response(
                root_cause="OSPF neighbor relationship not forming, possibly due to area mismatch, authentication mismatch, or hello/dead timer inconsistency.",
                confidence="medium",
                evidence=[
                    "show ip ospf neighbor shows no neighbors",
                    "OSPF area numbers may differ on each end of the link"
                ],
                osi_layer="Layer 3 (Network)",
                concept="Routing",
                next_command="show ip ospf neighbor",
                fix_steps=[
                    "Verify matching OSPF area on both routers for the connecting network",
                    "Check hello and dead timers match",
                    "Verify no authentication mismatch"
                ],
                alternatives=["MTU mismatch", "ACL blocking OSPF multicast 224.0.0.5", "Hello/dead timer mismatch"]
            )
        else:
            return _demo_response(
                root_cause="Missing static or dynamic route to the destination network. The routing table does not contain an entry covering the destination.",
                confidence="medium",
                evidence=[
                    "show ip route shows no entry for destination network",
                    "Ping to destination returns 0% success"
                ],
                osi_layer="Layer 3 (Network)",
                concept="Routing",
                next_command="show ip route",
                fix_steps=[
                    "Add static route: ip route <dest-net> <mask> <next-hop>",
                    "Or configure dynamic routing (OSPF/EIGRP) to learn routes automatically",
                    "Verify: show ip route <destination>"
                ],
                alternatives=["Incorrect next-hop address", "ACL blocking traffic despite route existing", "Interface down"]
            )
    
    elif any(k in combined for k in ["acl", "access-list", "access list", "blocked", "denied", "permit"]):
        return _demo_response(
            root_cause="ACL misconfiguration blocking required traffic. Either missing permit statement, wrong direction, wrong interface, or incorrect source/destination.",
            confidence="medium",
            evidence=[
                "Access list match counters show unexpected denies",
                "Traffic fails after ACL was applied or modified"
            ],
            osi_layer="Layer 3 (Network)",
            concept="ACL",
            next_command="show access-lists",
            fix_steps=[
                "Review ACL: show access-lists",
                "Verify direction (in/out) and interface: show ip interface <if>",
                "Add missing permit statements before implicit deny",
                "Verify source/destination are not reversed"
            ],
            alternatives=["ACL applied to wrong interface", "Missing permit ip any any at end of ACL", "Source/destination reversed"]
        )
    
    elif any(k in combined for k in ["nat", "translation", "overload", "pat", "internet access"]):
        if "inside" in combined or "outside" in combined:
            return _demo_response(
                root_cause="NAT inside/outside interface designations missing or incorrectly applied.",
                confidence="medium",
                evidence=[
                    "show ip nat statistics shows no inside or outside interfaces",
                    "No NAT translations being created despite NAT overload configured"
                ],
                osi_layer="Layer 3 (Network)",
                concept="NAT",
                next_command="show ip nat statistics",
                fix_steps=[
                    "Designate inside interface: ip nat inside",
                    "Designate outside interface: ip nat outside",
                    "Verify: show ip nat statistics"
                ],
                alternatives=["NAT ACL not matching internal hosts", "Static NAT entry has wrong public IP"]
            )
        else:
            return _demo_response(
                root_cause="NAT misconfiguration preventing address translation. ACL may be too restrictive or NAT statement incorrect.",
                confidence="low",
                evidence=[
                    "show ip nat translations shows no or partial entries",
                    "Some hosts can access internet while others cannot"
                ],
                osi_layer="Layer 3 (Network)",
                concept="NAT",
                next_command="show ip nat statistics",
                fix_steps=[
                    "Check NAT ACL covers all internal hosts",
                    "Verify inside/outside interface designation",
                    "Review: show ip nat translations"
                ],
                alternatives=["ACL too restrictive", "Missing inside/outside designation", "Wrong static NAT public IP"]
            )
    
    elif any(k in combined for k in ["wireless", "wifi", "wlan", "ssid", "access point", "wlc"]):
        return _demo_response(
            root_cause="Wireless configuration issue – possibly SSID mismatch, wrong VLAN mapping, or missing client isolation.",
            confidence="low",
            evidence=[
                "Wireless clients unable to connect or receiving wrong IP range",
                "WLAN configuration on WLC may have incorrect SSID or VLAN mapping"
            ],
            osi_layer="Layer 2 (Data Link)",
            concept="Wireless",
            next_command="show wlan summary",
            fix_steps=[
                "Verify SSID spelling matches exactly (case-sensitive)",
                "Check VLAN mapping: show wlan <id>",
                "Verify trunk port allows wireless VLAN"
            ],
            alternatives=["VLAN not permitted on trunk to WLC", "Client isolation disabled", "DHCP not serving wireless VLAN"]
        )
    
    # Generic fallback
    return _demo_response(
        root_cause="Unable to determine root cause with confidence in DEMO mode. Symptom analysis suggests a network connectivity issue requiring manual investigation.",
        confidence="low",
        evidence=[
            "Symptom indicates a network-level connectivity failure",
            "Insufficient specific keyword matches for precise diagnosis in DEMO mode"
        ],
        osi_layer="Layer 3 (Network)",
        concept="Routing",
        next_command="show ip interface brief",
        fix_steps=[
            "Follow OSI model troubleshooting: verify Layer 1 → Layer 2 → Layer 3",
            "Check interface status: show ip interface brief",
            "Check routing table: show ip route",
            "Check ACLs: show access-lists"
        ],
        alternatives=[
            "Physical connectivity issue (Layer 1)",
            "VLAN misconfiguration (Layer 2)",
            "Routing issue (Layer 3)",
            "ACL blocking traffic"
        ]
    )


def _demo_response(
    root_cause: str,
    confidence: str,
    evidence: list,
    osi_layer: str,
    concept: str,
    next_command: str,
    fix_steps: list,
    alternatives: list = None
) -> dict:
    """Build a standardized demo mode response."""
    return {
        "root_cause": f"[DEMO MODE] {root_cause}",
        "confidence": confidence,
        "evidence": evidence,
        "missing_evidence": [
            "Connect an OpenAI API key in .env to get real AI analysis",
            "Additional show command outputs may narrow the diagnosis"
        ],
        "osi_layer": osi_layer,
        "concept": concept,
        "next_command": next_command,
        "fix_steps": fix_steps,
        "alternative_causes": alternatives or [],
        "human_review_required": True,
        "mode": "DEMO"
    }
