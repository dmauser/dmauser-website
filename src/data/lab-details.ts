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
      'Deploys a FreeBSD VM and installs OPNsense silently, as a single firewall, an active-active pair, or a pair behind an Azure Gateway Load Balancer.',
    kind: 'Bicep template',
    deployUrl:
      'https://portal.azure.com/#create/Microsoft.Template/uri/https%3A%2F%2Fraw.githubusercontent.com%2Fdmauser%2Fopnazure%2Fmaster%2FARM%2Fmain.json%3F/uiFormDefinitionUri/https%3A%2F%2Fraw.githubusercontent.com%2Fdmauser%2Fopnazure%2Fmaster%2Fbicep%2FuiFormDefinition.json',
    diagram: 'opnazure',
    pills: ['OPNsense 26.7', 'FreeBSD 15.1'],
    steps: [
      {
        title: 'Check the FreeBSD image terms',
        text: 'The deployment accepts them for you if you can deploy at subscription scope. If you only have access to a resource group, set AcceptFreeBSDTerms to false and ask someone with subscription access to run this once.',
        commands: [
          { label: 'Azure CLI', code: 'az vm image terms accept --urn freebsd:freebsd-15_1:15_1-release-amd64-gen2-zfs:15.1.0 -o none' },
          { label: 'PowerShell', code: "Get-AzMarketplaceTerms -Publisher 'freebsd' -Product 'freebsd-15_1' -Name '15_1-release-amd64-gen2-zfs' -OfferType 'latest' | Set-AzMarketplaceTerms -Accept" },
        ],
      },
      { title: 'Run the deployment wizard', text: 'Select Deploy to Azure above, pick Two NICs, Active-Active or Gateway Load Balancer, and use a new or existing VNet. Set your own root password and restrict management to your public IP.' },
      {
        title: 'Sign in to the firewall',
        text: 'Browse to https://PublicIP and sign in as root. With two firewalls, the Primary is on port 50443 and the Secondary on 50444.',
        warn: 'If you did not set a password in the wizard, the firewalls use the default one. Change it on every firewall, and in the high availability settings of the pair, before you do anything else.',
      },
    ],
    facts: [
      ['VNet', '10.0.0.0/16'],
      ['Untrusted subnet', '10.0.0.0/24'],
      ['Trusted subnet', '10.0.1.0/24'],
      ['Scenarios', '3'],
    ],
    history: [
      { when: 'December 2026', items: ['New Gateway Load Balancer scenario', 'OPNsense 26.7 on FreeBSD 15.1', 'Redesigned portal wizard, with your own root password at deployment', 'Availability zones, Spot VMs and Azure Run Command'] },
      { when: 'March 2026', items: ['OPNsense 26.1 is the default version', 'Azure Linux Agent 2.15.0.1', 'Fixed selecting an existing VNet in the wizard', 'WAN and LAN interfaces added to the dashboard'] },
      { when: 'March 2025', items: ['OPNsense 25.1 is the default version', 'Azure Linux Agent 2.12.0.4'] },
      { when: 'August 2024', items: ['FreeBSD 14.1', 'Fixed deploying into an existing VNet'] },
      { when: 'July 2024', items: ['Serial Console support', 'FRR plugin installed by default'] },
    ],
  },
};
