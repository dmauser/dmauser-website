// Topics a post can be tagged with, in the order they are listed on /blog/topics/.
// Use the id in a post's front matter: `tags: [multicloud, aws]`. The build fails on an unknown id,
// so add a new topic here first. Only topics with at least one published post get a page.
export type Topic = { id: string; label: string; about: string };

export const TOPICS: Topic[] = [
  { id: 'multicloud', label: 'Multicloud', about: 'Connecting and running workloads across Azure, AWS and Google Cloud.' },
  { id: 'aws', label: 'AWS', about: 'Posts that involve Amazon Web Services.' },
  { id: 'gcp', label: 'Google Cloud', about: 'Posts that involve Google Cloud.' },
  { id: 'expressroute', label: 'ExpressRoute', about: 'Private connectivity into Azure with ExpressRoute.' },
  { id: 'vpn', label: 'VPN', about: 'Site-to-site and point-to-site VPN.' },
  { id: 'virtual-wan', label: 'Virtual WAN', about: 'Azure Virtual WAN hubs, routing intent and secured hubs.' },
  { id: 'routing', label: 'Routing', about: 'Route tables, BGP, Route Server and how traffic finds its way.' },
  { id: 'dns', label: 'DNS', about: 'Private DNS zones, DNS Private Resolver and name resolution in hybrid networks.' },
  { id: 'private-link', label: 'Private Link', about: 'Private endpoints and private access to platform services.' },
  { id: 'firewall', label: 'Firewalls', about: 'Azure Firewall and third-party network virtual appliances.' },
  { id: 'opnsense', label: 'OPNsense', about: 'Running the OPNsense firewall on Azure.' },
  { id: 'security', label: 'Security', about: 'Network security, segmentation and zero trust.' },
  { id: 'ai', label: 'AI and agents', about: 'AI services, agents for operations, and securing access to them.' },
  { id: 'finops', label: 'Cost and FinOps', about: 'What things cost and how to keep it under control.' },
  { id: 'terraform', label: 'Terraform and IaC', about: 'Building infrastructure as code.' },
];

export const TOPIC_IDS = TOPICS.map((t) => t.id) as [string, ...string[]];
export const topic = (id: string) => TOPICS.find((t) => t.id === id)!;
