// Everything you are likely to edit by hand lives here.

export const SITE = {
  name: 'Daniel Mauser',
  handle: 'dmauser',
  role: 'Cloud Infrastructure Solution Engineer at Microsoft',
  place: 'Dallas, TX',
  description:
    'Learn cloud infrastructure by doing: in-depth articles and labs you deploy yourself, covering connectivity, security, multicloud and operations on Azure, AWS and Google Cloud. By Daniel Mauser, Cloud Infrastructure Solution Engineer at Microsoft.',
  github: 'https://github.com/dmauser',
  linkedin: '', // add your LinkedIn URL to show the link
};

// Comments on blog posts, stored as GitHub Discussions through giscus (https://giscus.app).
// They show only once categoryId is filled in. To get it: turn on Discussions for the repo,
// install the giscus app on it, then read the category id from https://giscus.app.
export const GISCUS = {
  repo: 'dmauser/dmauser-website',
  repoId: 'R_kgDOWOzBUg',
  category: 'Announcements', // only maintainers (and giscus) can start discussions here
  categoryId: 'DIC_kwDOWOzBUs4DNLYi',
};

export type Domain = { id: string; name: string; color: string; deep: string };

// Sections follow the GitHub profile README (github.com/dmauser). A repository goes in the first
// section that lists it there; `match` ties each section to its heading in that README.
// color: bright, for dots and globe arcs. deep: for colored panels with white text (6:1 or more).
export const DOMAINS: (Domain & { match?: RegExp })[] = [
  { id: 'hybrid', name: 'Hybrid connectivity', color: '#f29b1d', deep: '#8a4500', match: /hybrid/i },
  { id: 'hubspoke', name: 'Hub and spoke', color: '#2b8fd6', deep: '#1a5a99', match: /hub\s*(&|and)\s*spoke/i },
  { id: 'vwan', name: 'Virtual WAN', color: '#6d7cff', deep: '#3a44b8', match: /virtual wan/i },
  { id: 'routing', name: 'Routing, Route Server and NVAs', color: '#8a5cf6', deep: '#5530c2', match: /routing|route server/i },
  { id: 'private', name: 'Private Link and DNS', color: '#ff2e7e', deep: '#a8124c', match: /private link/i },
  { id: 'security', name: 'Firewall and network security', color: '#e5484d', deep: '#ad2328', match: /firewall|security/i },
  { id: 'core', name: 'Core networking and edge', color: '#c9a800', deep: '#6e5500', match: /core networking|edge/i },
  { id: 'multi', name: 'GCP and multicloud', color: '#19a974', deep: '#0b6644', match: /gcp|multi-?cloud/i },
  { id: 'tools', name: 'Tools and extensions', color: '#0fb5ae', deep: '#086b66', match: /tools|extensions/i },
  { id: 'more', name: 'More labs', color: '#93a6c3', deep: '#34476a' },
];
export const domain = (id: string) => DOMAINS.find((d) => d.id === id) ?? DOMAINS[DOMAINS.length - 1];

// Section for repositories the profile README doesn't list yet. Others are sorted by keywords (lib/github.ts).
export const DOMAIN_OF: Record<string, string> = {
  'azure-gcp-interconnect-lab': 'multi',
  'azure-hub-spoke-base-lab': 'hubspoke',
  'conn-hs-vwan-diagrams': 'vwan',
  'azure-vwan-vrf': 'vwan',
  'azure-skytap-vwan': 'vwan',
  'azure-nsp-lab': 'security',
  'fabric-network-security': 'security',
  'powerbi-network-security': 'private',
  'powerbi-sql-networking': 'private',
  'powerplat-network-security': 'private',
  'azure-pls-scale': 'private',
  'azure-dnsresolver-failover': 'private',
  'az-dnsruleset-failover': 'private',
  'azure-firewall': 'security',
  'pfsense-azure': 'routing',
  LinuxNVA: 'routing',
  'azure-opnsense-labs': 'routing',
  'azure-appgw-mtls': 'core',
  'azure-loadbalancer': 'core',
  WebAppTM: 'core',
  'webapp-cdn-sample': 'core',
  'azure-bastion-entra_auth': 'core',
  'azure-subnet-ext': 'core',
  'azure-vm-net-tools': 'tools',
  'PS-Network-Capture': 'tools',
  'azure-dhcp-perftest': 'core',
  'azure-er-scalablegw': 'hybrid',
  'azure-expressroute-deploy': 'hybrid',
  'azure-vpn-p2s': 'hybrid',
  'azure-p2s-er-issue-repro': 'hybrid',
  'azure-zt-lab': 'hybrid',
  'az-sre-dtrace-snow': 'tools',
  'azure-monitor-workshop': 'tools',
  'finops-sre-agent-pack': 'tools',
  'ms-foundry-secure-access': 'security',
};

// Repositories that are not labs and should not be listed.
export const HIDE = new Set(['dmauser', 'dmauser-website', 'dmauser.github.io', 'mauser-demo2', 'money-desk', 'financial-services']);

// Titles for repositories the profile README doesn't name and whose own README has no usable title.
export const TITLES: Record<string, string> = {
  'azure-bastion-entra_auth': 'Azure Bastion with Entra ID Authentication',
  'azure-firewall': 'Azure Firewall',
  'azure-pls-scale': 'Private Link Service at Scale',
  'powerbi-network-security': 'Power BI Network Security Scenarios',
  WebAppTM: 'Web Apps with Azure Traffic Manager',
  LinuxNVA: 'Linux VM as a Network Virtual Appliance',
  'pfsense-azure': 'pfSense Firewall on Azure',
  'azure-loadbalancer': 'Azure Load Balancer',
  'azure-vpn-p2s': 'Azure Point-to-Site VPN',
  'network-desk': 'Network Desk: AI Agents for Cloud Networking',
  'gcp-network-base-lab': 'GCP Networking Base Lab',
  Lab: 'Networking Labs, Content and Sample Scripts',
  'azure-opnsense-labs': 'Labs Using OPNsense on Azure',
  'PS-Network-Capture': 'PowerShell Network Capture',
};

// Descriptions for repositories that have none on GitHub. Others get one made from the name.
// Edited one-liners that replace the GitHub description wherever a lab appears.
export const SUMMARIES: Record<string, string> = {
  'network-desk': '20 AI agents for GitHub Copilot CLI that design, review and document cloud networks on Azure, AWS and Google Cloud.',
  opnazure: 'Deploy OPNsense 26.7 on Azure as a single firewall, an active-active pair, or a pair behind a Gateway Load Balancer.',
  'azure-opnsense-labs': 'Learn Azure networking by doing: hands-on labs with OPNsense, from your first firewall to WireGuard, high availability and BGP.',
  'azure-gateway-lb': 'Put two OPNsense firewalls in front of an app with Azure Gateway Load Balancer, then test failover, IDS/IPS and MTU.',
  'AzureVM-Router': 'A Linux or Windows VM with IP forwarding turned on, ready to act as a router or NVA in your Azure labs.',
  AzDnsSecurityPolicyLab: 'A lab to try Azure DNS Security Policy: block, allow or log the DNS queries your virtual networks make.',
  'azure-vnet-encryption': 'Turn on Azure Virtual Network encryption, then confirm the traffic is encrypted with Traffic Analytics.',
  'ms-foundry-secure-access': 'Three ways to reach Azure AI Foundry with no API keys: private endpoint, network security perimeter and a VNet-injected agent.',
  'azure-aws-interconnect-lab': 'Private VM-to-VM traffic between Azure and AWS in about 30 minutes, with no VPN, BGP or partner router.',
  'finops-sre-agent-pack': 'Turns Azure SRE Agent into a read-only FinOps analyst: 16 skills for cost anomalies, rightsizing, budgets and AI spend.',
};

export const DESCRIPTIONS: Record<string, string> = {
  'azure-expressroute': 'ExpressRoute articles and labs',
  'azure-routeserver': 'Azure Route Server labs',
  'azure-vpn-s2s-nat': 'Site-to-site VPN with NAT rules for overlapping address ranges',
  'azure-nsp-lab': 'Network security perimeter lab',
  'azure-dnsresolver-failover': 'DNS Private Resolver failover patterns',
  'azure-er-vpn-coexistence': 'ExpressRoute and VPN gateway coexistence lab',
  'azure-pls-scale': 'Private Link service at scale lab',
  'azure-frontdoor-pls': 'Azure Front Door to a Private Link service lab',
  'azure-hub-spoke-base-lab': 'Base hub and spoke lab to build other scenarios on',
  'azure-vmware-solution': 'Azure VMware Solution networking labs',
  'azure-vpn-s2s': 'Site-to-site VPN labs',
  'fabric-network-security': 'Network security scenarios with Microsoft Fabric',
  LinuxNVA: 'Linux VM as a network virtual appliance',
  WebAppTM: 'Web apps behind Azure Traffic Manager',
  'pfsense-azure': 'pfSense firewall on Azure',
  'webapp-cdn-sample': 'Web app behind a CDN, sample deployment',
};

// Globe: places are illustrative regions, not where a lab must deploy.
export const PLACES: Record<string, [number, number, string]> = {
  dal: [32.8, -96.8, 'Dallas lab'],
  scus: [29.4, -98.5, 'South Central US'],
  eus: [37.4, -79.8, 'East US'],
  wus2: [47.2, -119.9, 'West US 2'],
  aws: [38.9, -77.4, 'AWS us-east-1'],
  gcp: [41.3, -95.9, 'GCP us-central1'],
  weu: [52.4, 4.9, 'West Europe'],
  sea: [1.3, 103.8, 'Southeast Asia'],
  jpe: [35.7, 139.7, 'Japan East'],
  sao: [-23.5, -46.6, 'São Paulo branch'],
  aue: [-33.9, 151.2, 'Australia East'],
};

export const ROUTES = [
  { id: 'er', t: 'ExpressRoute from on-premises', lab: 'azure-expressroute', d: 'hybrid', legs: [['dal', 'scus']], p: 'Private peering from a datacenter into Azure, with BGP you can watch.' },
  { id: 'vwan', t: 'Virtual WAN global transit', lab: 'azure-virtualwan', d: 'vwan', legs: [['scus', 'weu'], ['weu', 'sea'], ['sea', 'aue'], ['scus', 'eus']], p: 'Hubs in several regions, any-to-any routing, and routing intent through a firewall.' },
  { id: 'aws', t: 'Azure to AWS, privately', lab: 'azure-aws-interconnect-lab', d: 'multi', legs: [['wus2', 'aws']], p: 'VM-to-VM traffic over AWS Interconnect multicloud, built at minimum cost.' },
  { id: 'gcp', t: 'Azure to Google Cloud', lab: 'azure-gcp-interconnect-lab', d: 'multi', legs: [['eus', 'gcp']], p: 'Private connectivity over Google Cross-Cloud Interconnect.' },
  { id: 'pl', t: 'Private Link across regions', lab: 'PrivateLink', d: 'private', legs: [['jpe', 'sea']], p: 'Reach a service in another region through a private endpoint, with DNS that resolves correctly.' },
  { id: 'fw', t: 'Firewall in the path', lab: 'opnazure', d: 'routing', legs: [['scus', 'eus']], p: 'An OPNsense firewall on Azure, single, active-active or behind a Gateway Load Balancer, deployed from one template.' },
  { id: 'vpn', t: 'Branch VPN with NAT', lab: 'azure-vpn-s2s-nat', d: 'hybrid', legs: [['sao', 'scus']], p: 'Site-to-site VPN that survives overlapping address ranges.' },
];
