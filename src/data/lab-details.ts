// Extra content for labs that deserve more than their README.
// Add an entry keyed by repository name. Every field is optional.

export type Step = { title: string; text: string; commands?: { label: string; code: string }[]; warn?: string };
export type LabDetail = {
  title?: string;
  summary?: string;
  kind?: string; // e.g. "Bicep template"
  deployUrl?: string; // Deploy to Azure portal link
  diagram?: 'opnazure';
  steps?: Step[];
  facts?: [string, string][];
  history?: { when: string; items: string[] }[];
  pills?: string[];
};

export const DETAILS: Record<string, LabDetail> = {
  opnazure: {
    title: 'OPNsense firewall on Azure',
    summary:
      'Deploys a FreeBSD VM and installs OPNsense silently, as a single firewall with two NICs or as an active-active pair behind Azure load balancers.',
    kind: 'Bicep template',
    deployUrl:
      'https://portal.azure.com/#create/Microsoft.Template/uri/https%3A%2F%2Fraw.githubusercontent.com%2Fdmauser%2Fopnazure%2Fmaster%2FARM%2Fmain.json%3F/uiFormDefinitionUri/https%3A%2F%2Fraw.githubusercontent.com%2Fdmauser%2Fopnazure%2Fmaster%2Fbicep%2FuiFormDefinition.json',
    diagram: 'opnazure',
    pills: ['OPNsense 26.1', 'FreeBSD 14.1'],
    steps: [
      {
        title: 'Accept the FreeBSD image terms',
        text: 'Needed once per subscription, for the image from publisher thefreebsdfoundation.',
        commands: [
          { label: 'Azure CLI', code: 'az vm image terms accept --urn thefreebsdfoundation:freebsd-14_1:14_1-release-amd64-gen2-zfs:14.1.0 -o none' },
          { label: 'PowerShell', code: "Get-AzMarketplaceTerms -Publisher 'thefreebsdfoundation' -Product 'freebsd-14_1' -Name '14_1-release-amd64-gen2-zfs' -OfferType 'latest' | Set-AzMarketplaceTerms -Accept" },
        ],
      },
      { title: 'Run the deployment wizard', text: 'Select Deploy to Azure above, choose active-active or two NICs, and use a new or existing VNet. The suggested address space is 10.0.0.0/16.' },
      {
        title: 'Sign in and change the default password',
        text: 'Browse to https://PublicIP. For active-active, the primary is on port 50443 and the secondary on 50444.',
        warn: 'Change the default password on both firewalls and in the high availability settings before you do anything else.',
      },
    ],
    facts: [
      ['VNet', '10.0.0.0/16'],
      ['Untrusted subnet', '10.0.0.0/24'],
      ['Trusted subnet', '10.0.1.0/24'],
      ['NSG', 'OPN-NSG'],
    ],
    history: [
      { when: 'March 2026', items: ['OPNsense 26.1 is the default version', 'Azure Linux Agent 2.15.0.1', 'Fixed selecting an existing VNet in the wizard', 'WAN and LAN interfaces added to the dashboard'] },
      { when: 'March 2025', items: ['OPNsense 25.1 is the default version', 'Azure Linux Agent 2.12.0.4'] },
      { when: 'August 2024', items: ['FreeBSD 14.1', 'Fixed deploying into an existing VNet'] },
      { when: 'July 2024', items: ['Serial Console support', 'FRR plugin installed by default'] },
    ],
  },
};
