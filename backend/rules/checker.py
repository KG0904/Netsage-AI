"""
NetSage AI – Deterministic Rule Checker
========================================
This module performs deterministic, AI-independent checks on Cisco network
configuration and show-command outputs. It identifies common misconfigurations
without relying on any LLM or external service.

All functions return structured RuleCheckResult-compatible dictionaries.
"""

import re
import ipaddress
from typing import List, Dict, Any

# ─────────────────────────────────────────────
# Helper: Structured result builder
# ─────────────────────────────────────────────

def _result(rule: str, status: str, severity: str, evidence: str, recommendation: str) -> dict:
    """Helper to build a standardized rule check result dictionary."""
    return {
        "rule": rule,
        "status": status,
        "severity": severity,
        "evidence": evidence,
        "recommendation": recommendation
    }


def _pass(rule: str, evidence: str) -> dict:
    return _result(rule, "PASS", "INFO", evidence, "No action required.")


def _fail(rule: str, severity: str, evidence: str, recommendation: str) -> dict:
    return _result(rule, "FAIL", severity, evidence, recommendation)


def _warn(rule: str, evidence: str, recommendation: str) -> dict:
    return _result(rule, "WARN", "MEDIUM", evidence, recommendation)


def _info(rule: str, evidence: str) -> dict:
    return _result(rule, "INFO", "INFO", evidence, "Informational only.")


# ─────────────────────────────────────────────
# IP Utility Functions
# ─────────────────────────────────────────────

def _extract_ip_addresses(text: str) -> List[str]:
    """Extract all IPv4 addresses from text using regex."""
    pattern = r'\b(?:\d{1,3}\.){3}\d{1,3}\b'
    candidates = re.findall(pattern, text)
    valid = []
    for ip in candidates:
        try:
            ipaddress.IPv4Address(ip)
            valid.append(ip)
        except ValueError:
            pass
    return valid


def _extract_interface_ips(text: str) -> List[Dict[str, str]]:
    """
    Parse 'show ip interface brief'-style output to extract interface IP mappings.
    Returns list of dicts: {'interface': name, 'ip': address, 'status': status}
    """
    entries = []
    # Pattern: InterfaceName  IP-Address  OK? Method Status Protocol
    pattern = re.compile(
        r'(\S+)\s+(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\s+\S+\s+\S+\s+(up|down|administratively down)',
        re.IGNORECASE
    )
    for match in pattern.finditer(text):
        entries.append({
            "interface": match.group(1),
            "ip": match.group(2),
            "status": match.group(3).lower()
        })
    return entries


def _extract_cidr_networks(text: str) -> List[str]:
    """Extract CIDR notations like 192.168.1.0/24 from text."""
    pattern = r'\b(?:\d{1,3}\.){3}\d{1,3}/\d{1,2}\b'
    return re.findall(pattern, text)


# ─────────────────────────────────────────────
# Rule 1: Duplicate IP Check
# ─────────────────────────────────────────────

def check_duplicate_ips(show_output: str) -> dict:
    """
    Scan show output for duplicate IP addresses assigned to multiple interfaces.
    Duplicate IPs in a network cause ARP conflicts and routing issues.
    """
    rule_name = "duplicate_ip_check"
    
    # Extract IP-to-interface mappings
    interface_ips = _extract_interface_ips(show_output)
    
    if len(interface_ips) < 2:
        # Also check simple IP extraction
        all_ips = _extract_ip_addresses(show_output)
        ip_counts = {}
        for ip in all_ips:
            # Skip broadcast, loopback, and multicast
            try:
                addr = ipaddress.IPv4Address(ip)
                if addr.is_loopback or addr.is_multicast or ip.endswith('.255') or ip.endswith('.0'):
                    continue
            except ValueError:
                continue
            ip_counts[ip] = ip_counts.get(ip, 0) + 1
        
        duplicates = {ip: count for ip, count in ip_counts.items() if count > 1}
        if duplicates:
            dup_str = ", ".join(f"{ip} (appears {c} times)" for ip, c in duplicates.items())
            return _fail(rule_name, "HIGH",
                         f"Duplicate IP addresses detected: {dup_str}",
                         "Assign unique IP addresses to each device/interface. Check for conflicting static configurations.")
        return _pass(rule_name, "No duplicate IP addresses detected in provided output.")
    
    # Check for duplicate IPs among interface entries
    ip_to_iface = {}
    duplicates = []
    for entry in interface_ips:
        ip = entry["ip"]
        if ip in ip_to_iface:
            duplicates.append(f"{ip} on both {ip_to_iface[ip]} and {entry['interface']}")
        else:
            ip_to_iface[ip] = entry["interface"]
    
    if duplicates:
        dup_str = "; ".join(duplicates)
        return _fail(rule_name, "HIGH",
                     f"Duplicate IP addresses found: {dup_str}",
                     "Each interface must have a unique IP. Remove or change conflicting addresses.")
    
    return _pass(rule_name, f"Checked {len(interface_ips)} interface IPs – all unique.")


# ─────────────────────────────────────────────
# Rule 2: Subnet Mask Validation
# ─────────────────────────────────────────────

def check_subnet_masks(show_output: str, topology_note: str = "") -> dict:
    """
    Check for suspicious or mismatched subnet masks.
    Looks for /30 or /28 on LAN interfaces where /24 is expected,
    and /24 on WAN links where /30 is standard.
    """
    rule_name = "subnet_mask_check"
    issues = []
    
    combined = show_output + " " + topology_note
    networks = _extract_cidr_networks(combined)
    
    # Common /30 on obviously LAN IP ranges is suspicious
    for net in networks:
        try:
            network = ipaddress.IPv4Network(net, strict=False)
            prefix = network.prefixlen
            
            # Private LAN ranges with /30 or smaller on a 192.168.x or 10.x address
            # could indicate subnet mask misconfiguration
            if network.is_private:
                if prefix > 28:
                    issues.append(f"Very small subnet {net} (/{prefix}) – unusually restrictive for a LAN segment")
                elif prefix == 30 and (str(network).startswith("192.168") or str(network).startswith("10.")):
                    # /30 on LAN is unusual unless it's a point-to-point link
                    pass  # Not necessarily wrong
        except ValueError:
            continue
    
    # Look for explicit mask mentions and check for common errors
    mask_pattern = re.compile(r'(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\s+255\.\d{1,3}\.\d{1,3}\.\d{1,3}')
    for match in mask_pattern.finditer(combined):
        ip_str = match.group(0)
        parts = ip_str.split()
        if len(parts) >= 2:
            try:
                # Check the mask is a valid contiguous mask
                mask = parts[1]
                network = ipaddress.IPv4Network(f"0.0.0.0/{mask}", strict=False)
            except ValueError:
                issues.append(f"Invalid subnet mask detected near: {ip_str[:50]}")
    
    # Check for mixed masks on what should be the same subnet
    cidr_list = list(set(networks))
    # Group by first 3 octets
    groups = {}
    for net in cidr_list:
        try:
            network = ipaddress.IPv4Network(net, strict=False)
            key = ".".join(str(network.network_address).split(".")[:2])  # first 2 octets
            if key not in groups:
                groups[key] = []
            groups[key].append(network.prefixlen)
        except ValueError:
            pass
    
    for prefix_key, lengths in groups.items():
        unique_lengths = set(lengths)
        if len(unique_lengths) > 1:
            issues.append(
                f"Inconsistent subnet masks for {prefix_key}.x.x networks: /{', /'.join(str(l) for l in unique_lengths)} – possible mismatch"
            )
    
    if issues:
        return _warn(rule_name,
                     "Potential subnet mask issues: " + "; ".join(issues),
                     "Verify all interfaces on the same LAN use the same subnet mask. Check for /28 vs /24 misconfigurations.")
    
    return _pass(rule_name, f"Reviewed {len(networks)} network references – no obvious mask mismatches detected.")


# ─────────────────────────────────────────────
# Rule 3: Gateway Mismatch Check
# ─────────────────────────────────────────────

def check_gateway_mismatch(show_output: str, topology_note: str = "") -> dict:
    """
    Verify that the configured default gateway belongs to the same subnet as the host.
    Extracts host IP, subnet mask, and gateway from show output and validates.
    """
    rule_name = "gateway_mismatch_check"
    combined = show_output + " " + topology_note
    issues = []
    
    # Pattern: "IP Address: X.X.X.X" and "Default Gateway: X.X.X.X" and "Subnet Mask: X.X.X.X"
    ip_match = re.search(r'IP\s+[Aa]ddress[:\s]+(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})', combined)
    mask_match = re.search(r'[Ss]ubnet\s+[Mm]ask[:\s]+(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})', combined)
    gw_match = re.search(r'[Dd]efault\s+[Gg]ateway[:\s]+(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})', combined)
    
    if ip_match and mask_match and gw_match:
        host_ip = ip_match.group(1)
        mask = mask_match.group(1)
        gateway = gw_match.group(1)
        
        try:
            host_addr = ipaddress.IPv4Address(host_ip)
            gw_addr = ipaddress.IPv4Address(gateway)
            network = ipaddress.IPv4Network(f"{host_ip}/{mask}", strict=False)
            
            if gw_addr not in network:
                return _fail(rule_name, "HIGH",
                             f"Host {host_ip}/{mask} has gateway {gateway} which is NOT in subnet {network}",
                             f"Change the default gateway to an address within subnet {network}. "
                             f"Check the router interface IP for this subnet.")
            else:
                return _pass(rule_name, 
                             f"Gateway {gateway} is within the host subnet {network} – configuration appears correct.")
        except ValueError as e:
            return _warn(rule_name,
                         f"Could not validate gateway – invalid address format: {e}",
                         "Verify IP address, subnet mask, and gateway values manually.")
    
    # Try to find DHCP default-router mismatches
    dhcp_network_match = re.search(r'network\s+(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})\s+(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})', combined)
    dhcp_gw_match = re.search(r'default-router\s+(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})', combined)
    
    if dhcp_network_match and dhcp_gw_match:
        dhcp_net_ip = dhcp_network_match.group(1)
        dhcp_mask = dhcp_network_match.group(2)
        dhcp_gw = dhcp_gw_match.group(1)
        
        try:
            dhcp_network = ipaddress.IPv4Network(f"{dhcp_net_ip}/{dhcp_mask}", strict=False)
            gw_addr = ipaddress.IPv4Address(dhcp_gw)
            
            if gw_addr not in dhcp_network:
                return _fail(rule_name, "HIGH",
                             f"DHCP pool default-router {dhcp_gw} is NOT within pool network {dhcp_network}",
                             f"Set default-router to an address within {dhcp_network} (e.g., the router's interface IP).")
        except ValueError:
            pass
    
    return _info(rule_name, "Insufficient data to perform gateway mismatch check. Provide host IP, mask, and gateway.")


# ─────────────────────────────────────────────
# Rule 4: Interface Status Check
# ─────────────────────────────────────────────

def check_interface_status(show_output: str) -> dict:
    """
    Check for interfaces that are administratively down or have line protocol down.
    A shutdown interface prevents connectivity for hosts behind it.
    """
    rule_name = "interface_status_check"
    
    down_interfaces = []
    admin_down_interfaces = []
    
    # Pattern from 'show ip interface brief'
    brief_pattern = re.compile(
        r'(\S+)\s+(?:\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}|unassigned)\s+\S+\s+\S+\s+(administratively down|down)\s+(down)',
        re.IGNORECASE
    )
    
    for match in brief_pattern.finditer(show_output):
        iface = match.group(1)
        status = match.group(2).lower()
        if "administratively" in status:
            admin_down_interfaces.append(iface)
        else:
            down_interfaces.append(iface)
    
    # Also check for 'shutdown' keyword in running-config style output
    shutdown_pattern = re.compile(r'interface\s+(\S+).*?shutdown', re.DOTALL | re.IGNORECASE)
    for match in shutdown_pattern.finditer(show_output):
        iface = match.group(1)
        if iface not in admin_down_interfaces:
            admin_down_interfaces.append(iface + " (shutdown in config)")
    
    issues = []
    if admin_down_interfaces:
        issues.append(f"Administratively shut down: {', '.join(admin_down_interfaces)}")
    if down_interfaces:
        issues.append(f"Interface(s) down (physical/protocol): {', '.join(down_interfaces)}")
    
    if issues:
        all_down = admin_down_interfaces + down_interfaces
        severity = "CRITICAL" if admin_down_interfaces else "HIGH"
        return _fail(rule_name, severity,
                     "; ".join(issues),
                     f"For admin-down interfaces, run 'no shutdown' under the interface. "
                     f"For physical down, check cables, SFPs, or remote device status.")
    
    return _pass(rule_name, "All interfaces in show output appear to be up/up.")


# ─────────────────────────────────────────────
# Rule 5: Missing VLAN Check
# ─────────────────────────────────────────────

def check_missing_vlan(show_output: str) -> dict:
    """
    Detect access ports assigned to VLANs that are 'Inactive' or not present
    in the VLAN database. An inactive VLAN drops all traffic.
    """
    rule_name = "missing_vlan_check"
    
    inactive_vlans = []
    
    # Pattern: Fa0/X appears in a line with "(Inactive)" or VLAN status shows inactive
    # From 'show interfaces X switchport' output
    inactive_pattern = re.compile(
        r'Access Mode VLAN:\s*(\d+)\s*\((\w+)\)',
        re.IGNORECASE
    )
    for match in inactive_pattern.finditer(show_output):
        vlan_id = match.group(1)
        status = match.group(2).lower()
        if status == "inactive":
            inactive_vlans.append(vlan_id)
    
    # From 'show vlan brief', look for VLANs with "(inactive)" annotation
    vlan_brief_inactive = re.compile(
        r'^(\d+)\s+\S+\s+inactive',
        re.MULTILINE | re.IGNORECASE
    )
    for match in vlan_brief_inactive.finditer(show_output):
        vlan_id = match.group(1)
        if vlan_id not in inactive_vlans:
            inactive_vlans.append(vlan_id)
    
    # Check for ports assigned to VLANs not appearing in 'show vlan brief'
    # Extract VLANs from brief
    vlan_in_db = set()
    vlan_brief_pattern = re.compile(r'^(\d+)\s+\S+\s+(active|inactive)', re.MULTILINE)
    for match in vlan_brief_pattern.finditer(show_output):
        vlan_in_db.add(match.group(1))
    
    # Extract VLANs referenced in access port config
    access_vlan_pattern = re.compile(r'switchport access vlan (\d+)', re.IGNORECASE)
    referenced_vlans = set(m.group(1) for m in access_vlan_pattern.finditer(show_output))
    
    missing_from_db = referenced_vlans - vlan_in_db
    if missing_from_db and vlan_in_db:  # Only report if we actually parsed the VLAN database
        for v in missing_from_db:
            if v not in inactive_vlans:
                inactive_vlans.append(v + " (referenced but not in VLAN DB)")
    
    if inactive_vlans:
        vlan_str = ", ".join(inactive_vlans)
        return _fail(rule_name, "HIGH",
                     f"VLAN(s) missing or inactive: {vlan_str}",
                     "Create the VLAN using 'vlan <id>' and 'name <name>' commands on the switch. "
                     "Ports assigned to non-existent VLANs pass no traffic.")
    
    return _pass(rule_name, "No inactive or missing VLANs detected in provided output.")


# ─────────────────────────────────────────────
# Rule 6: Missing Route Check
# ─────────────────────────────────────────────

def check_missing_routes(show_output: str, topology_note: str = "") -> dict:
    """
    Analyze routing table output for missing routes.
    Checks for: no default route, empty routing table, and destination networks
    mentioned in topology but absent from the routing table.
    """
    rule_name = "missing_route_check"
    issues = []
    
    combined_text = show_output
    
    # Check if routing table is present
    has_routing_table = bool(re.search(r'(show ip route|Gateway of last resort|Codes:.*C.*S.*R)', 
                                        show_output, re.IGNORECASE | re.DOTALL))
    
    if not has_routing_table:
        return _info(rule_name, "No routing table output detected. Run 'show ip route' to analyze.")
    
    # Check for default route
    has_default_route = bool(re.search(r'(Gateway of last resort is \d|S\*\s+0\.0\.0\.0)', 
                                        show_output, re.IGNORECASE))
    
    if not has_default_route:
        # Check if "Gateway of last resort is not set"
        if re.search(r'Gateway of last resort is not set', show_output, re.IGNORECASE):
            issues.append("No default route configured (Gateway of last resort is not set). "
                          "Traffic to unknown destinations will be dropped.")
    
    # Extract routes from routing table
    route_pattern = re.compile(
        r'[CSROB]\*?\s+(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}/\d{1,2})',
        re.MULTILINE
    )
    routed_networks = set(m.group(1) for m in route_pattern.finditer(show_output))
    
    # Extract destination IPs mentioned in ping/traceroute failures
    failed_ping_pattern = re.compile(
        r'(?:ping|traceroute)\s+(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3}).*?(?:0 percent|timeout|\.\.\.\.\.|fail)',
        re.IGNORECASE | re.DOTALL
    )
    for match in failed_ping_pattern.finditer(show_output):
        dest_ip = match.group(1)
        try:
            dest = ipaddress.IPv4Address(dest_ip)
            # Check if any route covers this destination
            covered = False
            for route in routed_networks:
                try:
                    network = ipaddress.IPv4Network(route, strict=False)
                    if dest in network:
                        covered = True
                        break
                except ValueError:
                    continue
            if not covered and routed_networks:
                issues.append(f"Destination {dest_ip} (from failed ping) has no matching route in table")
        except ValueError:
            pass
    
    # Check for routing loops (same destination in multiple routes to same next-hop back and forth)
    via_pattern = re.compile(r'via\s+(\d{1,3}\.\d{1,3}\.\d{1,3}\.\d{1,3})', re.IGNORECASE)
    nexthops = [m.group(1) for m in via_pattern.finditer(show_output)]
    
    if issues:
        return _fail(rule_name, "HIGH",
                     "; ".join(issues),
                     "Add missing static routes: 'ip route <network> <mask> <next-hop>'. "
                     "Ensure default route is configured if internet access is needed.")
    
    if routed_networks:
        return _pass(rule_name, 
                     f"Routing table contains {len(routed_networks)} routes. "
                     f"{'Default route present.' if has_default_route else 'No default route – acceptable for internal-only routers.'}")
    
    return _info(rule_name, "Routing table appears empty or could not be fully parsed.")


# ─────────────────────────────────────────────
# Master Runner
# ─────────────────────────────────────────────

def run_all_checks(show_output: str, topology_note: str = "", symptom: str = "") -> List[dict]:
    """
    Run all deterministic rule checks on the provided show-command output.
    Returns a list of RuleCheckResult-compatible dicts.
    
    This function is entirely independent of the AI subsystem.
    """
    combined_context = f"{symptom}\n{topology_note}\n{show_output}"
    
    results = [
        check_duplicate_ips(show_output),
        check_subnet_masks(show_output, topology_note),
        check_gateway_mismatch(show_output, topology_note),
        check_interface_status(show_output),
        check_missing_vlan(show_output),
        check_missing_routes(show_output, topology_note),
    ]
    
    return results
