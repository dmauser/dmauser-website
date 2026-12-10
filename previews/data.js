// Shared sample data pulled from github.com/dmauser (public repos, Dec 2026)
window.SITE = {
  name: "Daniel Mauser",
  role: "Cloud Solution Engineer at Microsoft",
  place: "Dallas, TX",
  repos: 84, followers: 669,
  domains: [
    { id: "private", name: "Private access", color: "#ff2e7e" },
    { id: "routing", name: "Routing & Virtual WAN", color: "#2b8fd6" },
    { id: "hybrid", name: "Hybrid connectivity", color: "#f29b1d" },
    { id: "dns", name: "DNS", color: "#19a974" },
    { id: "nva", name: "Firewalls & NVAs", color: "#8a5cf6" },
    { id: "multi", name: "Multicloud", color: "#e5484d" },
    { id: "ai", name: "AI & tooling", color: "#0fb5ae" }
  ],
  labs: [
    ["PrivateLink", "Content and labs on Azure Private Link and private endpoints", 316, "private", "2025-02"],
    ["opnazure", "Deploy an OPNsense firewall VM on Azure with Bicep", 185, "nva", "2026-04"],
    ["Lab", "Networking labs, content and sample scripts", 68, "ai", "2024-11"],
    ["azure-virtualwan", "Azure Virtual WAN articles and labs", 60, "routing", "2026-10"],
    ["azure-dns-private-resolver", "Labs for Azure DNS Private Resolver", 30, "dns", "2026-01"],
    ["azure-gateway-lb", "Gateway Load Balancer with OPNsense firewalls in HA", 26, "nva", "2026-05"],
    ["AzureVM-Router", "Linux or Windows VM with IP forwarding, ready to route", 18, "routing", "2026-08"],
    ["azure-vnet-encryption", "Virtual network encryption lab", 16, "private", "2026-07"],
    ["azure-expressroute", "ExpressRoute articles and labs", 15, "hybrid", "2024-04"],
    ["network-desk", "20 specialist AI agents for cloud networking in Copilot CLI", 13, "ai", "2026-10"],
    ["azure-routeserver", "Azure Route Server labs", 12, "routing", "2024-10"],
    ["azure-virtualwan-nexthop", "Validating the Virtual WAN next hop IP feature", 9, "routing", "2025-06"],
    ["azure-vpn-s2s-nat", "Site-to-site VPN with NAT rules", 8, "hybrid", "2025-05"],
    ["azure-hub-spoke", "Labs and articles on hub and spoke", 7, "routing", "2026-06"],
    ["gcp-network-base-lab", "Base GCP lab: VPC, Ubuntu VM and Cloud Router", 4, "multi", "2026-06"],
    ["azure-opnsense-labs", "Templates and labs with OPNsense", 1, "nva", "2026-03"],
    ["ms-foundry-secure-access", "Securing access to Azure AI Foundry, three scenarios", 2, "ai", "2026-07"],
    ["azure-er-scalablegw", "ExpressRoute scalable gateway lab", 1, "hybrid", "2026-03"],
    ["azure-nsp-lab", "Network security perimeter lab", 1, "private", "2026-03"],
    ["az-dnsruleset-failover", "Measuring DNS Private Resolver with several forwarding targets", 0, "dns", "2026-08"],
    ["azure-dnsresolver-failover", "DNS resolver failover patterns", 0, "dns", "2026-10"],
    ["azure-gcp-interconnect-lab", "Private VM-to-VM between Azure and GCP over Cross-Cloud Interconnect", 0, "multi", "2026-12"],
    ["azure-aws-interconnect-lab", "Private VM-to-VM between Azure and AWS over AWS Interconnect", 0, "multi", "2026-09"],
    ["finops-sre-agent-pack", "FinOps skills and agents for Azure SRE Agent", 1, "ai", "2026-12"]
  ],
  posts: [
    ["2026-11-18", "Routing intent in Virtual WAN, one packet walk at a time", "How traffic between spokes, branches and ExpressRoute actually flows once routing intent is on.", 9],
    ["2026-10-24", "What I measured when DNS Private Resolver loses a target", "Failover timings from a forwarding ruleset pointed at several DNS servers.", 7],
    ["2026-09-19", "Azure to AWS, privately, for the price of a lunch", "A minimum-cost lab for VM-to-VM traffic over AWS Interconnect multicloud.", 11],
    ["2026-05-10", "OPNsense behind Gateway Load Balancer, in HA", "Transparent inspection without touching your route tables.", 8]
  ]
};
