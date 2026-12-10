// Everything you are likely to edit by hand lives here.

export const SITE = {
  name: 'Daniel Mauser',
  handle: 'dmauser',
  role: 'Cloud Solution Engineer at Microsoft',
  place: 'Dallas, TX',
  description:
    'Azure networking labs you can deploy: Private Link, Virtual WAN, ExpressRoute, DNS, firewalls and multicloud. By Daniel Mauser, Cloud Solution Engineer at Microsoft.',
  github: 'https://github.com/dmauser',
  linkedin: '', // add your LinkedIn URL to show the link
};

export type Domain = { id: string; name: string; color: string; deep: string };

// color: bright, for dots and globe arcs on the night background
// deep: for coloured panels with white text (all at least 6:1 contrast with white)
export const DOMAINS: Domain[] = [
  { id: 'private', name: 'Private access', color: '#ff2e7e', deep: '#a8124c' },
  { id: 'routing', name: 'Routing and Virtual WAN', color: '#2b8fd6', deep: '#1a5a99' },
  { id: 'hybrid', name: 'Hybrid connectivity', color: '#f29b1d', deep: '#8a4500' },
  { id: 'dns', name: 'DNS', color: '#19a974', deep: '#0b6644' },
  { id: 'nva', name: 'Firewalls and NVAs', color: '#8a5cf6', deep: '#5530c2' },
  { id: 'multi', name: 'Multicloud', color: '#e5484d', deep: '#ad2328' },
  { id: 'ai', name: 'AI and tooling', color: '#0fb5ae', deep: '#086b66' },
  { id: 'more', name: 'More labs', color: '#93a6c3', deep: '#34476a' },
];
export const domain = (id: string) => DOMAINS.find((d) => d.id === id) ?? DOMAINS[DOMAINS.length - 1];

// Pin a repository to a topic. Anything not listed is sorted by keywords (see lib/github.ts).
export const DOMAIN_OF: Record<string, string> = {
  PrivateLink: 'private',
  opnazure: 'nva',
  Lab: 'ai',
  'azure-virtualwan': 'routing',
  'azure-dns-private-resolver': 'dns',
  'azure-gateway-lb': 'nva',
  'AzureVM-Router': 'routing',
  'azure-vnet-encryption': 'private',
  'azure-expressroute': 'hybrid',
  'network-desk': 'ai',
  'azure-routeserver': 'routing',
  'azure-virtualwan-nexthop': 'routing',
  'azure-vpn-s2s-nat': 'hybrid',
  'azure-hub-spoke': 'routing',
  'gcp-network-base-lab': 'multi',
  'azure-opnsense-labs': 'nva',
  'ms-foundry-secure-access': 'ai',
  'azure-er-scalablegw': 'hybrid',
  'azure-nsp-lab': 'private',
  'az-dnsruleset-failover': 'dns',
  'azure-dnsresolver-failover': 'dns',
  'azure-gcp-interconnect-lab': 'multi',
  'azure-aws-interconnect-lab': 'multi',
  'finops-sre-agent-pack': 'ai',
};

// Repositories that are not labs and should not be listed.
export const HIDE = new Set(['dmauser', 'dmauser-website', 'dmauser.github.io', 'mauser-demo2', 'money-desk']);

// Descriptions for repositories that have none on GitHub. Others get one made from the name.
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
  { id: 'vwan', t: 'Virtual WAN global transit', lab: 'azure-virtualwan', d: 'routing', legs: [['scus', 'weu'], ['weu', 'sea'], ['sea', 'aue'], ['scus', 'eus']], p: 'Hubs in several regions, any-to-any routing, and routing intent through a firewall.' },
  { id: 'aws', t: 'Azure to AWS, privately', lab: 'azure-aws-interconnect-lab', d: 'multi', legs: [['wus2', 'aws']], p: 'VM-to-VM traffic over AWS Interconnect multicloud, built at minimum cost.' },
  { id: 'gcp', t: 'Azure to Google Cloud', lab: 'azure-gcp-interconnect-lab', d: 'multi', legs: [['eus', 'gcp']], p: 'Private connectivity over Google Cross-Cloud Interconnect.' },
  { id: 'pl', t: 'Private Link across regions', lab: 'PrivateLink', d: 'private', legs: [['jpe', 'sea']], p: 'Reach a service in another region through a private endpoint, with DNS that resolves correctly.' },
  { id: 'fw', t: 'Firewall in the path', lab: 'opnazure', d: 'nva', legs: [['scus', 'eus']], p: 'An OPNsense firewall on Azure, single or active-active, deployed from one template.' },
  { id: 'vpn', t: 'Branch VPN with NAT', lab: 'azure-vpn-s2s-nat', d: 'hybrid', legs: [['sao', 'scus']], p: 'Site-to-site VPN that survives overlapping address ranges.' },
];
