---
title: Azure Multicloud Interconnect with AWS and Google Cloud, hands-on
description: How the new provider-managed links between Azure, AWS and Google Cloud work, what changes from a traditional build, and two labs to try it yourself.
date: 2026-12-10
updated: 2026-12-11
draft: false
lab: [azure-aws-interconnect-lab, azure-gcp-interconnect-lab]
tags: [multicloud, expressroute, aws, gcp]
image: /blog/azure-multicloud-interconnect/cover-blueprint.jpg
imageAlt: Blueprint-style illustration of three clouds, with the one on the right joined to the other two by an amber private link and a green private link.
---

## 1. Introduction

Private connectivity between clouds has been a common ask from customers for a long time. Until now, the usual options were a site-to-site VPN over the Internet, or a cloud exchange partner such as Megaport or Equinix with a virtual router in the middle. Both work, but both leave you owning the hardest part: the BGP sessions, VLAN tags, MD5 keys and `169.254.x.x` peering addresses on each side.

[Azure Multicloud Interconnect](https://learn.microsoft.com/azure/multicloud-interconnect/overview) changes that. It is generally available with AWS and in public preview with Google Cloud. It is a new ExpressRoute circuit tier, **MultiCloud**, that pairs directly with a link on the other cloud provider's side:

- **AWS Interconnect – multicloud** on the AWS side ([AWS documentation](https://docs.aws.amazon.com/interconnect/latest/userguide/what-is-interconnect.html)).
- **Partner Cross-Cloud Interconnect** on the Google Cloud side ([Google Cloud documentation](https://docs.cloud.google.com/network-connectivity/docs/interconnect/concepts/partner-cci-for-csp-overview)).

Microsoft and the other provider own everything in between. You only attach your own networks to each end.

To understand how this works in practice, I built two labs, one for each pairing:

- [Azure ⇄ AWS Multicloud Interconnect lab](/labs/azure-aws-interconnect-lab/) ([GitHub](https://github.com/dmauser/azure-aws-interconnect-lab))
- [Azure ⇄ Google Cloud Multicloud Interconnect lab](/labs/azure-gcp-interconnect-lab/) ([GitHub](https://github.com/dmauser/azure-gcp-interconnect-lab))

Each lab deploys two small Linux VMs, one in each cloud, that talk to each other over **private IPs only**, with no VPN and no BGP to configure. Terraform builds both landing zones, plus a small latency probe on Azure Container Instances (ACI), and the scripts verify and measure the path end to end.

This article is organized as follows: how the building blocks fit together compared with a traditional build, how each side attaches (AWS and Google Cloud), the design constraints the labs ran into, what the path costs in milliseconds and dollars, and finally appendices on validation and troubleshooting. It is important to mention that both labs were built while the service was in preview, and the Google Cloud pairing still is, so some behaviors and limits described here may have changed. Please validate them against the official documentation before you plan a production design.

**Update (December 11, 2026):** Both labs were refreshed after general availability with AWS (the Google Cloud pairing is still in preview), and this article follows them:

- **500 Mbps free tier.** The AWS lab now builds the pair at 500 Mbps by default, free for up to 90 days (section 6.2).
- **A fourth proof of the four paths.** The circuit route table at the Microsoft edges is now visible in the portal and in `scripts/04-routes` (section 2.3).
- **Redrawn diagrams.** The interconnect is now drawn as two edge locations with two MACsec links each (sections 4 and 5).
- **An interconnect dashboard.** Both labs deploy a free Azure Monitor workbook with circuit and connection metrics (Appendix A).
- **New resource group names** (`rg-mcilab-aws` and `rg-mcilab-gcp`), so both labs can share a subscription, and a newer default API version (section 7).

## 2. How it works: traditional build versus Multicloud Interconnect

### 2.1. Before: a traditional cross-cloud build

In a traditional private build between Azure and AWS or Google Cloud, you order capacity from a partner, deploy a virtual router, and then configure each hop yourself:

- An ExpressRoute circuit with private peering: VLAN ID, `/30` peering subnets, peer ASN and optionally an MD5 key.
- On AWS, a Direct Connect virtual interface with its own VLAN, BGP peer IPs and key. On Google Cloud, a VLAN attachment and a Cloud Router.
- The partner's virtual router stitching the two sides together, with its own BGP sessions.

Every one of those values must match on both ends, and every one of them is a place where a typo breaks the path.

### 2.2. After: Multicloud Interconnect

With Multicloud Interconnect, the providers own the underlay. The two sides are paired with an **activation key**, and the BGP sessions between the clouds exist but are run by Microsoft and the other provider, not by you.

| | Traditional build | Multicloud Interconnect |
|---|---|---|
| **Underlay** | Partner port + virtual router | Owned by Microsoft and AWS/Google |
| **BGP between the clouds** | You configure it | Run by the providers (AS 12076 ⇄ the other side) |
| **VLAN, MD5, 169.254.x.x** | You configure them | Nothing to configure |
| **Pairing** | Service keys / partner portal | Activation key generated on one side, redeemed on the other |
| **Azure attach point** | ExpressRoute gateway + connection | ExpressRoute gateway + connection (unchanged) |
| **AWS attach point** | Direct Connect VIF | Direct Connect gateway |
| **Google Cloud attach point** | VLAN attachment + Cloud Router | Transport + VPC Network Peering (or Network Connectivity Center) |

**Note:** Every instinct carried over from a traditional ExpressRoute, Direct Connect or Cloud Interconnect build is wrong here. If you find yourself looking for a BGP peer IP or a VLAN field, you are on the wrong screen.

One side generates the activation key and the other redeems it, so you can start from either cloud (see the [overview](https://learn.microsoft.com/azure/multicloud-interconnect/overview)). The labs pair Azure-first:

1. You create the Azure circuit with SKU `MultiCloud_MeteredData` and the other cloud's account (AWS account ID or Google Cloud project ID) as `partnerAccountId`.
2. Azure mints an **activationKey** on the circuit, scoped to that partner account.
3. AWS (an Interconnect – multicloud connection) or Google Cloud (a Partner Cross-Cloud Interconnect transport) redeems the key.
4. The providers wire the cross-connect. In the labs this took **about 15 minutes**, during which the circuit reports `serviceProviderProvisioningState = Provisioning` and refuses the ExpressRoute connection.
5. Once the circuit is `Provisioned`, you connect your ExpressRoute gateway to it like any other circuit.

**Note:** Treat the activation key as a credential. Whoever redeems it pairs your circuit with their account. If it leaks, delete the circuit and create a new one. Watch where it shows up, too: on AWS, `aws cloudcontrol get-resource` on the interconnect returns the activation key in plain text, while `aws interconnect list-connections` does not.

### 2.3. Under the hood: four links, encrypted with MACsec

Two properties of the underlay are not visible in any field you configure, but they are important to understand: the link between the clouds is **encrypted with MACsec**, and it is made of **four physical paths**.

#### a) MACsec encryption

The [Azure Multicloud Interconnect FAQ](https://learn.microsoft.com/azure/multicloud-interconnect/faq) answers this directly under *Is traffic encrypted?*: MAC Security (MACsec) is enabled by default on the physical links between Azure and the cloud service provider. The [overview](https://learn.microsoft.com/azure/multicloud-interconnect/overview) says the same. AWS documents the same from its side: [all connections between AWS and the partner devices are encrypted by default](https://docs.aws.amazon.com/interconnect/latest/userguide/what-is-interconnect.html) with IEEE 802.1AE MACsec, and the devices only transmit customer traffic while the encryption session is active.

What that means in practice:

- **There is nothing to configure.** Compare that with MACsec on ExpressRoute Direct, where you create the CAK/CKN keys and store them in Azure Key Vault yourself. Here there are no keys for you to create or store: Azure and the other provider manage the physical links.
- **You cannot see it from your side.** No field on the circuit, the gateway, the DXGW or the transport shows the MACsec session, so the labs cannot validate it directly. The proof is the providers' documentation.
- **MACsec protects the link between the providers, hop by hop at layer 2.** It is not end-to-end encryption between your VMs, and the FAQ is explicit that you remain responsible for workload-level encryption. If your requirement is encryption from workload to workload, keep using TLS in the application or IPsec over the interconnect.

#### b) Four paths with ECMP

Microsoft describes a single interconnect as backed by redundant infrastructure across physically separate locations, and the architecture diagram in the same article shows **four links** to four Microsoft Enterprise Edge (MSEE) routers. AWS is explicit: multicloud connections use a **four-connection model with Equal-Cost Multi-Path (ECMP)** load balancing, across at least two physically distinct facilities. The lab diagrams in sections 4 and 5 draw it the same way: two edge locations, each with two MACsec links.

You do not configure any of those four paths, but you can prove they are there. The output below is from a live deployment of the [AWS lab](https://github.com/dmauser/azure-aws-interconnect-lab/blob/main/docs/sample-routes.txt), captured with `scripts/04-routes.ps1`. Each piece of evidence is one layer deeper.

**Note:** The commands use the labs' current resource group names, `rg-mcilab-aws` (and `rg-mcilab-gcp` for Google Cloud). The AWS captures below were taken when the default was still `rg-mcilab-azure`; the output is the same.

**Proof 1 – four BGP sessions.** The ExpressRoute gateway has four BGP peers, all in Microsoft's AS 12076, each one connected and receiving one route:

```powershell
az network vnet-gateway list-bgp-peer-status -g rg-mcilab-aws -n ergw-mcilab -o table
```

```text
neighbor     asn state     connectedDuration routesReceived messagesSent messagesReceived
--------     --- -----     ----------------- -------------- ------------ ----------------
10.100.0.4 12076 Connected 02:01:52.3612164               1          283              263
10.100.0.5 12076 Connected 02:01:52.4237181               1          280              261
10.100.0.6 12076 Connected 02:01:45.9236075               1          281              261
10.100.0.7 12076 Connected 02:01:51.6112032               1          282              261
```

**Proof 2 – the remote prefix is learned four times.** The AWS VPC prefix `10.200.0.0/16` arrives once per session, each with the same AS path (`12076-64512`: Microsoft, then the DXGW) and the same weight, so all four are equal-cost candidates:

```powershell
az network vnet-gateway list-learned-routes -g rg-mcilab-aws -n ergw-mcilab -o table
```

```text
network       origin  asPath      sourcePeer  nextHop    weight
-------       ------  ------      ----------  -------    ------
10.100.0.0/24 Network             10.100.0.12             32768
10.100.1.0/24 Network             10.100.0.12             32768
10.200.0.0/16 EBgp    12076-64512 10.100.0.4  10.100.0.4  32769
10.200.0.0/16 EBgp    12076-64512 10.100.0.5  10.100.0.5  32769
10.200.0.0/16 EBgp    12076-64512 10.100.0.7  10.100.0.7  32769
10.200.0.0/16 EBgp    12076-64512 10.100.0.6  10.100.0.6  32769
```

**Proof 3 – the data plane uses all four (ECMP).** This is the most important one, because it shows what the VM actually does with the traffic, not only what the gateway knows. The effective routes on the VM's NIC list **four next-hop IPs** for the AWS prefix in a single route entry:

```powershell
az network nic show-effective-route-table -g rg-mcilab-aws -n nic-mcilab-vm -o table
```

```text
source                state  addressPrefix  nextHopType           nextHopIp
------                -----  -------------  -----------           ---------
Default               Active 10.100.1.0/24  VnetLocal
VirtualNetworkGateway Active 10.200.0.0/16  VirtualNetworkGateway 10.25.55.200,10.25.55.208,10.7.42.120,10.7.42.128
Default               Active 10.100.0.0/24  VNetGlobalPeering
```

(Default system routes trimmed.) Traffic from the VM to `10.200.0.0/16` is spread across those four next hops, one per path to AWS. Those next hops are not the ExpressRoute gateway; as far as I can tell from the output, they point past it to the Microsoft edge (MSEE) side of the circuit. The gateway learns the routes over BGP and programs them into the VNet, but as the [FAQ](https://learn.microsoft.com/azure/multicloud-interconnect/faq) puts it, the gateway isn't in the outbound path for traffic that originates in Azure. The VM sends straight to the edge. Notice the addresses come in two pairs (`10.25.55.x` and `10.7.42.x`), which is consistent with the two physically separate locations described above.

**Proof 4 – the circuit route table at the Microsoft edges.** Since general availability, I see a **Routes** blade on the MultiCloud circuit in the Azure portal. It shows the routes held by the Microsoft edge routers, between the two clouds. Microsoft Learn doesn't document the blade yet, so treat this as what I observed in the labs:

<figure>
  <img src="/blog/azure-multicloud-interconnect/circuit-routes-portal.png" alt="The Routes blade of the MultiCloud circuit erc-mcilab-aws in the Azure portal: 10.200.0.0/16 with next hop 169.254.255.5, and the two Azure prefixes with next hop 10.100.0.13." loading="lazy" />
  <figcaption>The circuit's Routes blade in the AWS lab. Each refresh answers from one Microsoft edge, so it shows one link at a time.</figcaption>
</figure>

There is no `az` command for it yet: `az network express-route list-route-tables` needs a private peering, which a MultiCloud circuit does not have, so it fails with `ExpressRouteBgpPeeringNotFound`. The portal calls a circuit-level action instead, also not documented yet, and `scripts/04-routes` (section Azure 5/5) does the same:

```text
POST {circuitId}/routeTable?api-version=2026-05-01    body: {}
-> 202 + Location header; poll Location until 200 {"value":[{"network","nextHop"}]}
```

Each call answers from one Microsoft edge chosen by the platform, so the script samples six times and merges the results. This is a live capture from the [Google Cloud lab](https://github.com/dmauser/azure-gcp-interconnect-lab/blob/main/docs/sample-routes.txt):

```text
network       nextHop
-------       -------
10.100.0.0/24 10.100.0.12
10.100.0.0/24 10.100.0.13
10.100.1.0/24 10.100.0.12
10.100.1.0/24 10.100.0.13
10.200.0.0/16 169.254.188.37
10.200.0.0/16 169.254.220.213
10.200.0.0/16 169.254.230.161
10.200.0.0/16 169.254.70.201
```

The remote prefix has **four different next hops**, one per link, in the link-local range the providers use for the underlay. The Azure prefixes point back at the two ExpressRoute gateway instances in the `GatewaySubnet` (`10.100.0.12` and `.13`), which is where traffic coming into Azure lands. Like the BGP sessions, this table is exposed by the platform, not configured by you.

The Google Cloud lab shows the same picture for the first three proofs too: four peers in AS 12076, `10.200.0.0/16` learned four times with `asPath 12076-16550`, and four next hops on the NIC. Its full dump is in [docs/sample-routes.txt](https://github.com/dmauser/azure-gcp-interconnect-lab/blob/main/docs/sample-routes.txt).

**Note:** If you see **fewer than four** of anything above, one or more paths are down. Traffic keeps flowing over the remaining paths, but you have lost redundancy and throughput headroom. Check `list-bgp-peer-status` first: a short `connectedDuration` on one peer means that session recently re-established. In the circuit route table, a link missing from a single run can just be sampling; run it again before you worry.

## 3. Azure side: the same in both labs

The Azure side is the familiar part: an ExpressRoute gateway in a hub VNet, a connection to the MultiCloud circuit, and a spoke VNet (in East US 2, section 3.1 explains why) peered to the hub with `allow_gateway_transit` and `use_remote_gateways`. ExpressRoute advertises the spoke prefix to the other cloud automatically.

Two Azure behaviors are worth knowing before you start:

- **The link is four parallel paths.** The gateway learns the remote prefix **four times**, once per BGP peer `10.100.0.4` – `10.100.0.7`, and the VM's NIC load-balances across four next hops. Section 2.3 shows the commands and output.
- **MTU is 1400.** ExpressRoute caps the payload there and will not fragment, so both labs clamp the VMs to 1400.

### 3.1. Why the VM is in East US 2 when the gateway is in East US

If you look at the diagrams, you may wonder why the ExpressRoute gateway sits in **East US** while the test VM sits in **East US 2**, in a separate spoke VNet. This is not a design recommendation, and it is not something Multicloud Interconnect requires of you. The short answer: two constraints collided in my subscription, and the hub/spoke split was the only layout that satisfied both.

#### a) The gateway must be in East US: the labs use a Local circuit

This is the constraint that shaped both labs. Both labs use a **Local** MultiCloud circuit, the only SKU the 500 Mbps free tier offers, and a Local circuit attaches only to the Azure region(s) associated with its peering location; for `useast` that is **East US**. A gateway in any other region is rejected:

```
InvalidParameter: your circuit in useast cannot be connected to East US 2 on a Local
circuit. [...] Please upgrade the circuit to Standard SKU or Premium SKU.
```

With a Local circuit, the gateway must live in the peering location's region. At general availability, [availability and limits](https://learn.microsoft.com/azure/multicloud-interconnect/availability-limits) lists both **Local and Premium** for Multicloud Interconnect, and a Premium circuit reaches gateways in any Azure region. Premium is billed, though, is not available on the free tier, and isn't self-service yet: the limits page says you enable it with a support ticket, so for a lab like this one the Local rule still decides where the gateway goes.

#### b) The VM could not be in East US: no VM capacity

When I built the labs, my subscription could not deploy **any** VM size in East US. Every VM SKU was restricted at `Location` scope. That is a **capacity** restriction, not a quota, so a quota increase request does not clear it. Gateways are not VMs, so the ExpressRoute gateway deployed in East US without any issue. Only the VM had to move.

**Note:** This restriction is specific to my subscription at that time. Yours may not have it. Check before you deploy:

```powershell
az vm list-skus -l eastus --size Standard_B1s --all -o table
```

If the size shows no `Location` restriction, set `azure_location = "eastus"` and the labs collapse into a single VNet, with the VM next to the gateway.

#### c) The result: a hub in East US and a spoke in East US 2

| | Region | What it holds |
|---|---|---|
| **Hub VNet** | East US (forced by the circuit) | ExpressRoute gateway, plus the latency probe |
| **Spoke VNet** | East US 2 (forced by VM capacity) | The test VM |

The spoke learns the other cloud's routes from the hub's gateway, through VNet peering with gateway transit. Functionally it works exactly the same. The side effect is latency: every packet from the VM first travels from East US 2 to the circuit's edge at the `useast` peering location before it enters the interconnect. **Measured from the VM alone, the interconnect would look slower than it really is**, because the numbers would include that extra regional hop.

#### d) How I still got a proper latency measurement

To separate the interconnect's latency from the regional hop, I needed something that could send probes **from East US, right beside the gateway**. Running that probe in East US turned into its own hunt:

| Option in East US | Result |
|---|---|
| Another VM | **Not possible.** Same `Location` capacity restriction. |
| Azure Container Apps | **Failed** with `AKSCapacityHeavyUsage`. Container Apps runs on AKS-managed compute, so it hits the same capacity wall. |
| Azure App Service | **Failed** with a quota of 0 for P0v3, B1 and S1. This one is a quota, not capacity, so a quota request could clear it. |
| **Azure Container Instances (ACI)**, VNet-injected | **Worked.** |

So the labs run a small ACI container group (0.5 vCPU, 0.5 GB) in a delegated subnet of the **East US hub**, next to the gateway. It probes the remote VM's private IP continuously. The VM in East US 2 runs the same probe, so there are two measurements of the same path:

- **East US hub (ACI):** the interconnect's real latency, as close to the circuit as anything in the lab can get.
- **East US 2 spoke (VM):** what a workload in this layout experiences, including the regional hop.

The difference between the two is the cost of the region split, not of the interconnect. An ACI container group injected into a VNet only gets a private IP, so it cannot host a web page. The results dashboard therefore runs on the East US 2 VM, which already has a public IP, and the probe sends its samples there over the peering.

Section 6.1 shows the numbers: the region split accounts for **about half** of what the VM measures to AWS, and **roughly 40%** to Google Cloud.

## 4. Scenario 1: Azure ⇄ AWS

<figure>
  <img class="only-light" src="/blog/azure-multicloud-interconnect/az-aws-interconnect.svg" alt="Azure to AWS over Multicloud Interconnect: Azure spoke VNet peered to a hub with an ExpressRoute gateway, connected to the MultiCloud circuit, paired with AWS Interconnect – multicloud over four MACsec links in two edge locations, landing on a Direct Connect gateway, a virtual private gateway and the AWS VPC." loading="lazy" />
  <img class="only-dark" src="/blog/azure-multicloud-interconnect/az-aws-interconnect-dark.svg" alt="Azure to AWS over Multicloud Interconnect: Azure spoke VNet peered to a hub with an ExpressRoute gateway, connected to the MultiCloud circuit, paired with AWS Interconnect – multicloud over four MACsec links in two edge locations, landing on a Direct Connect gateway, a virtual private gateway and the AWS VPC." loading="lazy" />
  <figcaption>Azure ⇄ AWS lab topology. The middle panel shows the four links across two edge locations. The dashed teal lines are the latency probe; they observe the path, they never carry it.</figcaption>
</figure>

**Note:** This diagram is available in draw.io format in the lab repo, [docs/az-aws-interconnect.drawio](https://github.com/dmauser/azure-aws-interconnect-lab/blob/main/docs/az-aws-interconnect.drawio), with the official Azure and AWS icon sets. You can also [open it directly in diagrams.net](https://app.diagrams.net/?url=https%3A%2F%2Fraw.githubusercontent.com%2Fdmauser%2Fazure-aws-interconnect-lab%2Fmain%2Fdocs%2Faz-aws-interconnect.drawio) and reuse it for your own designs.

On the AWS side, the interconnect **always** lands on a **Direct Connect gateway (DXGW)**. `aws interconnect list-connections` reports it as `attachPoint.directConnectGateway`. From there, the lab associates the DXGW with a **virtual private gateway (VGW)** on the VPC and enables route propagation on the VPC route table.

Here is the path a packet takes from the Azure VM (`10.100.1.4`) to the AWS VM (`10.200.1.x`):

1. The Azure VM in the East US 2 spoke sends the packet. Its effective routes point `10.200.0.0/16` at four next hops on the Microsoft edge (MSEE) side of the circuit, not at the gateway. The hub's ExpressRoute gateway learned those routes over the connection `conn-mcilab-to-aws` and shared them with the spoke through VNet peering with gateway transit.
2. The packet goes straight to one of those next hops on the MultiCloud circuit. The gateway is not in this outbound path; it exchanges the routes and handles traffic coming into Azure.
3. The providers carry it across the managed underlay (four links, ECMP, MACsec-encrypted, see section 2.3) to AWS Interconnect – multicloud.
4. The interconnect delivers it to the **Direct Connect gateway**.
5. The DXGW hands it to the **virtual private gateway** associated with the VPC.
6. The VPC route table, which learned `10.100.1.0/24` by propagation from the VGW, delivers it to the AWS VM.

The return path is the mirror image. On the Azure gateway, the AWS prefix shows `asPath 12076-64512`: Microsoft's ASN, then the Amazon-side ASN of the DXGW.

**Bandwidth:** the lab requests **500 Mbps** by default, the free tier since general availability, which is supported for up to 90 days (see section 6.2). The latency results in this article were captured earlier, on a 1 Gbps preview interconnect; the lab has since been built end to end at 500 Mbps. Bandwidth does not change the path or the BGP behavior shown here.

**Why a VGW and not a Transit Gateway?** A DXGW→VGW association is free; a Transit Gateway attachment is about $36/month plus per-GB charges. The trade-off is that a VGW cannot fan out to multiple VPCs. For one VPC in a lab, the VGW is the cheaper choice. For a production design with many VPCs, a Transit Gateway is the usual answer.

## 5. Scenario 2: Azure ⇄ Google Cloud

<figure>
  <img class="only-light" src="/blog/azure-multicloud-interconnect/az-gcp-interconnect.svg" alt="Azure to Google Cloud over Multicloud Interconnect: Azure spoke VNet peered to a hub with an ExpressRoute gateway, connected to the MultiCloud circuit, paired by activation key with a Partner Cross-Cloud Interconnect transport over four MACsec links in two edge locations, landing in a Google-managed peering network that is VPC-peered to the lab VPC." loading="lazy" />
  <img class="only-dark" src="/blog/azure-multicloud-interconnect/az-gcp-interconnect-dark.svg" alt="Azure to Google Cloud over Multicloud Interconnect: Azure spoke VNet peered to a hub with an ExpressRoute gateway, connected to the MultiCloud circuit, paired by activation key with a Partner Cross-Cloud Interconnect transport over four MACsec links in two edge locations, landing in a Google-managed peering network that is VPC-peered to the lab VPC." loading="lazy" />
  <figcaption>Azure ⇄ Google Cloud lab topology, with the same two edges and four links in the middle.</figcaption>
</figure>

**Note:** This diagram is also available in draw.io format, [docs/az-gcp-interconnect.drawio](https://github.com/dmauser/azure-gcp-interconnect-lab/blob/main/docs/az-gcp-interconnect.drawio), or you can [open it directly in diagrams.net](https://app.diagrams.net/?url=https%3A%2F%2Fraw.githubusercontent.com%2Fdmauser%2Fazure-gcp-interconnect-lab%2Fmain%2Fdocs%2Faz-gcp-interconnect.drawio).

The Google Cloud side is not a Dedicated or Partner Interconnect with a Cloud Router. The attach point is a **transport** (`gcloud network-connectivity transports`) that lands in a **Google-managed peering network**. In the lab, the only thing you build is a **VPC Network Peering** from your VPC to that network, and that peering is where the most common mistake happens. Google also supports attaching the transport through [Network Connectivity Center (NCC)](https://docs.cloud.google.com/network-connectivity/docs/interconnect/concepts/partner-cci-for-csp-overview).

**Note:** The VPC peering is **not** created for you, and it must have **custom route import and export** enabled. With `importCustomRoutes = False`, the peering shows `ACTIVE` but Google Cloud never learns the Azure prefixes, so the path is up on paper and useless in practice.

Here is the path from the Azure VM (`10.100.1.4`) to the Google Cloud VM (`10.200.1.2` in `us-east4`):

1. The Azure VM sends the packet. Its effective routes, learned by the hub's ExpressRoute gateway over `conn-mcilab-to-gcp` and shared through VNet peering with gateway transit, point `10.200.0.0/16` at four next hops on the Microsoft edge side of the circuit.
2. The packet goes straight to one of them on the MultiCloud circuit, not through the gateway.
3. The providers carry it across the managed underlay to the Partner Cross-Cloud Interconnect transport. The BGP between AS 12076 and AS 16550 is theirs, not yours.
4. The transport delivers it into the Google-managed peering network.
5. The VPC peering `peer-mcilab-transport` passes it into the lab VPC, where `10.100.1.0/24` was imported as a `DYNAMIC_PEERING_ROUTE`.
6. The VPC delivers it to the Google Cloud VM.

There are two differences from the AWS scenario worth calling out:

- **Azure learns the transport's summary, not the subnet.** The transport's `advertisedRoutes` is `10.200.0.0/16`, so that is what the Azure gateway learns (four times, `asPath 12076-16550`), not the `/24` VM subnet.
- **MTU is set on the VPC.** On Google Cloud, the lab sets the **VPC** MTU to 1400 so DHCP hands it to the VM, instead of clamping inside the guest.

In preview, the Google Cloud side offers **1 Gbps only** (`BPS_1G` on the `azure-eastus` profile), with no charge during the preview.

### 5.1. AWS and Google Cloud side by side

| | Azure ⇄ AWS | Azure ⇄ Google Cloud |
|---|---|---|
| Remote attach point | Direct Connect gateway → VGW | Transport → Google-managed peering network → VPC peering |
| What you build on the remote side | DXGW association, VGW, route propagation | VPC peering with custom route import/export |
| AS path seen on Azure | `12076-64512` | `12076-16550` |
| Prefix Azure learns | `10.200.0.0/16` (VPC CIDR) | `10.200.0.0/16` (transport's advertised summary) |
| How the remote side learns Azure | VGW route propagation (`EnableVgwRoutePropagation`) | Imported peering route (`DYNAMIC_PEERING_ROUTE`) |
| MTU 1400 applied | In both guests | Azure guest + GCP VPC MTU |
| Remote region in the lab | `us-east-1` | `us-east4` |

## 6. What it costs: latency and dollars

### 6.1. Latency

Both labs include a latency probe with two vantage points that measure the **same** target, the remote VM's private IP, with ICMP and a TCP connect to port 22 (the TCP number is the one that matters, since it is a full handshake through the same path an application would use):

- **East US hub:** the ACI prober sitting beside the ExpressRoute gateway. This is as close to the circuit as anything in the lab can get, and **it is the number to use for the interconnect itself**.
- **East US 2 spoke:** the lab VM, one VNet peering hop further out. This is what a workload in this layout actually experiences, including the regional hop.

The difference between the two is the cost of the forced region split from section 3.1, not the interconnect. Section 3.1 explains why the probe runs in ACI and the VM in East US 2.

| Pairing | Vantage point | ICMP p50 | TCP/22 p50 |
|---|---|---|---|
| Azure ⇄ AWS `us-east-1` | East US hub | 3.15 ms | **3.94 ms** |
| Azure ⇄ AWS `us-east-1` | East US 2 spoke | 7.76 ms | 8.06 ms |
| Azure ⇄ Google Cloud `us-east4` | East US hub | 3.54 ms | **5.7 ms** |
| Azure ⇄ Google Cloud `us-east4` | East US 2 spoke | 7.85 ms | 9.6 ms |

The AWS figures come from a one-hour window (720 samples per vantage point, 0% loss); the Google Cloud figures from a 5-minute window on the live run, 0% loss. The Google Cloud dashboard below covers a wider 15-minute window, so its numbers differ slightly (hub 5.56 ms, spoke 9.57 ms, +4.01 ms), but the picture is the same. On AWS, the region split accounts for **4.12 ms, about half** of the spoke's TCP round-trip time. On Google Cloud, it accounts for **about 3.9 ms, roughly 40%**. On a subscription that can deploy VMs in the gateway's region, collapsing to a single VNet should recover most of that.

<figure>
  <img src="/blog/azure-multicloud-interconnect/aws-latency-dashboard.png" alt="Azure to AWS latency dashboard: region-split cost of +4.12 ms at p50 TCP, hub 3.94 ms versus spoke 8.06 ms, with the measured path and a median RTT chart over one hour." loading="lazy" />
  <figcaption>Azure ⇄ AWS latency dashboard over one hour: hub 3.94 ms vs spoke 8.06 ms at TCP p50.</figcaption>
</figure>

<figure>
  <img src="/blog/azure-multicloud-interconnect/gcp-latency-dashboard.png" alt="Azure to Google Cloud latency dashboard: region-split cost of +4.01 ms at p50 TCP, hub 5.56 ms versus spoke 9.57 ms, with the measured path and a median RTT chart over 15 minutes." loading="lazy" />
  <figcaption>Azure ⇄ Google Cloud latency dashboard over 15 minutes: hub 5.56 ms vs spoke 9.57 ms at TCP p50.</figcaption>
</figure>

Read the p50, not the tails. Both labs run on burstable instances, so p99 and max pick up scheduling noise that has nothing to do with the interconnect. ICMP runs below TCP because the kernel answers it, while TCP waits for `sshd` to accept the connection.

**Tip:** Discard the first samples after bring-up. The probe starts before the ExpressRoute connection exists, so an early window shows loss that is really the path not being built yet. On the Google Cloud lab, a one-hour window right after the second apply showed **91% loss**; a 5-minute window showed **0%**.

**Note:** ExpressRoute FastPath does not help with the region-split hop here. It requires a larger gateway SKU than `Standard`, and FastPath over VNet peering requires ExpressRoute Direct, not a provider circuit.

### 6.2. Cost

The AWS lab runs at **about $177/month**, and **about 85% of that is the ExpressRoute gateway** (`Standard`, ~$140/month). `Standard` is already the cheapest ExpressRoute-capable SKU, and it bills hourly from the moment it exists, so tear the lab down when you are done. The always-on ACI probe adds about $16/month; you can turn it off with `enable_latency_probe = false`.

The Azure side of the Google Cloud lab uses the same SKUs, so it lands in the same range. Those figures leave out the interconnect itself, and that part has changed since I validated the labs:

- **Azure ⇄ AWS (generally available):** when I validated the AWS lab, the interconnect was in preview with a fixed speed of **1 Gbps** and no charge. That preview pricing ended at general availability. Now **500 Mbps is a free tier on both clouds**, meant for trying the service: on Azure, a USD 0 Local circuit with no egress meter, **supported for up to 90 days**; on AWS, one free local interconnect per AWS Region per cloud provider. The AWS lab has been updated to request **500 Mbps** by default. Every other speed, including 1 Gbps, is billed on both sides: for the Azure charges, see the [Azure Multicloud Interconnect pricing page](https://azure.microsoft.com/pricing/details/multicloud-interconnect/).
- **Azure ⇄ Google Cloud (public preview):** still **1 Gbps** only, and that 1 Gbps is **free while the pairing is in preview**. This is the difference with AWS: on the generally available AWS pairing, 1 Gbps is charged. Expect Google Cloud to follow the AWS model, with charges from the pricing page, once it reaches general availability.

A few free-tier details worth knowing before you deploy:

- **It is supported for up to 90 days.** Per the footnote on the [Azure pricing page](https://azure.microsoft.com/pricing/details/multicloud-interconnect/), the 500 Mbps free tier is for Local connectivity only, is limited to one connection per subscription, has **no SLA**, and is supported for up to 90 days. It is a way to try the service and run labs like these, not a production option.
- **Only the first one is free.** On Azure, one free-tier connection per subscription. On AWS, one free 500 Mbps interconnect per cloud provider per AWS Region; a second one is billed on the AWS side.
- **A free interconnect cannot be upgraded in place.** Moving to 1 Gbps means rebuilding the pair.
- **The lab protects you from surprises.** Any speed other than 500 Mbps fails at `terraform plan` unless you also set `allow_billed_interconnect_bandwidth = true`.

Also check the [AWS Interconnect – multicloud](https://aws.amazon.com/interconnect/multicloud/pricing/) and [Google Cloud Interconnect](https://cloud.google.com/network-connectivity/interconnect/pricing) pricing for the other provider's side.

**Tip:** Pricing for a new service changes quickly. I always recommend checking the [Azure Multicloud Interconnect pricing page](https://azure.microsoft.com/pricing/details/multicloud-interconnect/) for the most up-to-date tiers and rates before you deploy.

## 7. Bring your own pair, or let Terraform build it

Both labs support two modes through `interconnect_mode`:

- **Solution 1 – `existing` (default):** you already have a MultiCloud circuit paired with an AWS interconnect or a Google Cloud transport. Terraform only attaches to them and never creates or destroys them. `scripts/00-configure` discovers the circuit, the DXGW or transport, and writes `terraform.tfvars` for you.

  **Pros:**
  - Nothing new is provisioned on the interconnect itself.
  - About 30 minutes end to end, almost all of it the gateway build.

  **Cons:**
  - Someone has to create and pair the circuit first.
  - During the preview, a circuit took exactly **one** gateway connection, and in my Google Cloud lab, still in preview, the circuit accepted only one. At general availability, [availability and limits](https://learn.microsoft.com/azure/multicloud-interconnect/availability-limits) lists **up to 10** gateway connections per interconnect, and each connection supports at most **250 prefixes**; above that, the connection goes down.

- **Solution 2 – `create`:** Terraform builds the pair itself, Azure-first, as described in section 2.2.

  **Pros:**
  - Start from an empty subscription and account/project.
  - `terraform destroy` removes both sides again.

  **Cons:**
  - **It takes two applies.** The first apply stops on purpose while the providers pair the circuit (~15 minutes). Wait, then apply again.
  - **Teardown can take two destroys.** Deleting the remote side makes Azure deprovision the circuit asynchronously, and an immediate circuit delete fails with *operation already in progress*.
  - Only the 500 Mbps free tier is free, for up to 90 days and only for the first interconnect (one per Azure subscription, one per AWS Region). The configure script makes you confirm `create` explicitly.

**Note 1:** `azurerm` cannot create the circuit; its validator rejects the `MultiCloud` tier. The labs create it with `azapi`. On the AWS side, the interconnect is only exposed through Cloud Control, so the lab uses `awscc`.

**Note 2:** Keep the circuit API version at `2025-09-01` or later. On older API versions the `activationKey` property is simply not returned, and the pairing fails with nothing obvious to point at. Both labs now default to `2026-05-01`, which also exposes the circuit route table from section 2.3.

**Note 3:** Both labs used to deploy into `rg-mcilab-azure`. They now default to `rg-mcilab-aws` and `rg-mcilab-gcp`, so you can run them side by side in one subscription. If you have an older deployment, set `azure_resource_group_name = "rg-mcilab-azure"` in `terraform.tfvars` to keep managing it.

To deploy either lab:

```powershell
pwsh scripts/00-configure.ps1     # tooling, sign-in, discovery, writes terraform.tfvars
cd terraform; terraform init; terraform plan -out=tfplan; terraform apply tfplan
pwsh scripts/02-verify.ps1        # proves the private path end to end
pwsh scripts/05-latency.ps1       # measures what that path costs in milliseconds
pwsh scripts/99-destroy.ps1       # when you are done - most of the cost is hourly
```

Each script has a bash twin under `scripts/`.

## 8. Conclusion

The intention of this article was to show how Azure Multicloud Interconnect works with AWS and Google Cloud, and what changes compared with a traditional cross-cloud build. The biggest change is what you no longer configure: no BGP, VLANs, MD5 keys or partner routers. What remains is the familiar part on each side, an ExpressRoute gateway on Azure and a DXGW/VGW or a VPC peering on the other cloud, plus a few new rules, such as the Local-circuit region constraint, the connection limits (one in the preview labs, up to 10 at general availability) and the 250-prefix limit per connection.

It is important to note that the labs were built during the preview and are minimum-cost designs, not production architectures. For a production design you will likely want a Transit Gateway on AWS, multiple VPCs or VNets, and a gateway SKU sized for your throughput. The labs give you a working baseline to learn from and measure against.

Both labs are on GitHub, including the lessons learned along the way:

- [azure-aws-interconnect-lab](https://github.com/dmauser/azure-aws-interconnect-lab) ([lessons learned](https://github.com/dmauser/azure-aws-interconnect-lab/blob/main/docs/lessons-learned.md))
- [azure-gcp-interconnect-lab](https://github.com/dmauser/azure-gcp-interconnect-lab) ([lessons learned](https://github.com/dmauser/azure-gcp-interconnect-lab/blob/main/docs/lessons-learned.md))
- [Azure Multicloud Interconnect availability and limits](https://learn.microsoft.com/azure/multicloud-interconnect/availability-limits)
- [Azure Multicloud Interconnect pricing](https://azure.microsoft.com/pricing/details/multicloud-interconnect/)

## 9. Appendix A – Validating the path

`scripts/02-verify.ps1` checks the control plane and the data plane in order. A healthy Azure ⇄ AWS run looks like this:

```
[ok] Azure is learning 10.200.0.0/16 from AWS.
[ok] AWS route table has 10.100.1.0/24 (origin: EnableVgwRoutePropagation).
[ok] at least one association is in state "associated".
64 bytes from 10.200.1.219: icmp_seq=1 ttl=125 time=7.31 ms
All checks passed - the private cross-cloud path is up.
```

And Azure ⇄ Google Cloud:

```
[ok] Azure is learning a prefix inside 10.200.0.0/16 from GCP.
[ok] transport is ACTIVE.
[ok] peering is ACTIVE.
[ok] GCP imports 10.100.1.0/24 over the peering.
All checks passed - the private cross-cloud path is up.
```

You can check the Azure side directly from the gateway:

```powershell
az network vnet-gateway list-learned-routes  -g rg-mcilab-aws -n ergw-mcilab -o table
az network vnet-gateway list-bgp-peer-status -g rg-mcilab-aws -n ergw-mcilab -o table
```

Two facts distinguish a **working** interconnect from a merely **provisioned** one:

- On Azure, the remote prefix with `origin EBgp`, learned four times:

  ```text
  network       origin  asPath      sourcePeer  nextHop    weight
  10.200.0.0/16 EBgp    12076-64512 10.100.0.4  10.100.0.4  32769
  ```

- On the remote side, the Azure spoke prefix installed: `EnableVgwRoutePropagation` in the AWS VPC route table, or `DYNAMIC_PEERING_ROUTE` with `imported True` on the Google Cloud peering.

**Note:** ExpressRoute advertises the **individual VNet prefixes** (`10.100.1.0/24`), not the `10.100.0.0/16` supernet. The supernet only exists in the labs so the remote firewall can allow all of Azure in one rule.

For the full picture, `scripts/04-routes.ps1` dumps every routing table on both sides (read-only), now including the circuit route table at the Microsoft edges. Add `-IncludeGuest` to include the kernel routes and MTU on both VMs.

To watch the interconnect over time, both labs deploy an **Azure Monitor workbook** when `enable_observability = true` (the default). It is free and reads data the lab already collects. Open it with:

```powershell
terraform -chdir=terraform output -raw dashboard_url
```

| Section | Source | What to look for |
|---|---|---|
| **Data plane** | Connection Monitor | Status, RTT, failed checks and traceroute path to the remote VM |
| **Control plane** | ExpressRoute gateway metrics | Routes learned from each BGP peer; a drop to zero is the signature of a broken interconnect |
| **Interconnect** | Circuit and connection metrics | Multicloud bits in/out and **QoS drops**: non-zero means traffic hit the circuit bandwidth (500 Mbps on the AWS free tier, 1 Gbps on the Google Cloud preview) |
| **Traffic** | Traffic Analytics | Top flows to the other cloud, only when flow logs and Traffic Analytics are on |

**Tip:** Empty data-plane charts almost always mean the Azure VM is deallocated, since Connection Monitor probes from it and the lab shuts it down every night. The workbook is Azure-only; on AWS, the equivalent is the Interconnect CloudWatch metrics, such as `ConnectionBps*` and `ConnectionUtilization*` ([AWS documentation](https://docs.aws.amazon.com/interconnect/latest/userguide/monitoring-using-cloudwatch.html)).

To confirm the 1400 MTU end to end, send a do-not-fragment ping of 1372 bytes of payload (1400 minus 28 bytes of headers) from a Linux VM:

```bash
ping -M do -s 1372 10.200.1.2
```

## 10. Appendix B – Troubleshooting

1. **The ExpressRoute connection is refused.**

    a) Is the circuit `Provisioned`? In `create` mode it stays `Provisioning` for about 15 minutes after pairing:

    ```powershell
    az network express-route show -n <circuit> -g <rg> --query serviceProviderProvisioningState -o tsv
    ```

    b) Is the gateway in the circuit's peering-location region (East US for `useast`)? Any other region fails with `InvalidParameter`.

    c) Has the circuit reached its gateway connection limit? It was one in the preview, including in my Google Cloud lab, and Learn lists up to 10 at general availability.

    d) Does the connection advertise more than 250 prefixes? Above that limit the connection goes down. Summarize your Azure address space.

2. **Azure learns fewer than four routes for the remote prefix.** Check `list-bgp-peer-status`. Traffic still flows on the remaining links, but the redundancy is gone.

3. **Only one direction works.**

    a) The remote side cannot reach the Azure spoke? Check the gateway's **advertised** routes first. If `10.100.1.0/24` is missing, gateway transit on the hub/spoke peering is not set up, and no amount of AWS or Google Cloud debugging will reveal that.

    b) Azure cannot reach Google Cloud? Check the VPC peering flags. **Yes**, `importCustomRoutes` and `exportCustomRoutes` are both `True`: the peering is fine, keep looking. **No**: the peering is `ACTIVE` but carries nothing. Enable both.

    c) Azure cannot reach AWS? Check that route propagation is enabled on the VPC route table and that the DXGW association is in state `associated`.

4. **Small pings work but larger transfers hang.** That is MTU. Confirm both VMs (or the Google Cloud VPC) use 1400 and run the DF ping from Appendix A.

5. **The latency probe shows heavy loss right after deployment.** Use a short window (`pwsh scripts/05-latency.ps1 -Window 5m`). The early samples are timeouts on a path that was not built yet.

6. **Pings fail or charts are empty after a night off.** The Azure VM has a nightly auto-shutdown. `scripts/02-verify` now checks the power state of the VMs first and says so, instead of reporting a broken path.

7. **The 500 Mbps free-tier redeem fails on AWS** with *Unable to create free trial connection. Your account's billing information could not be verified.* In the AWS lab this was transient: re-running only the interconnect resource a few minutes later, with the same activation key, worked. Also, Azure's service provider list still shows only `1Gbps` for AWS, but the Azure-first circuit at 500 Mbps works.

8. **Terraform fails with "could not find default credentials" (Google Cloud).** The Google provider uses Application Default Credentials, which are separate from `gcloud auth login`. Run `gcloud auth application-default login`, or `scripts/gcp-login.ps1`.

## 11. References and further reading

**Microsoft announcements**

- [Introducing Azure Multicloud Interconnect for AWS](https://azure.microsoft.com/en-us/blog/introducing-azure-multicloud-interconnect-for-aws/) – Azure blog
- [Simpler, private connectivity between Azure and AWS with Azure Multicloud Interconnect](https://techcommunity.microsoft.com/blog/azurenetworkingblog/simpler-private-connectivity-between-azure-and-aws-with-azure-multicloud-interco/4550556) – Azure Networking blog
- [Connecting clouds and the last mile with Azure](https://techcommunity.microsoft.com/blog/azurenetworkingblog/connecting-clouds-and-the-last-mile-with-azure/4573283) – Azure Networking blog

**Microsoft Learn**

- [What is Azure Multicloud Interconnect?](https://learn.microsoft.com/azure/multicloud-interconnect/overview) – overview, architecture, MACsec and redundancy
- [Azure Multicloud Interconnect FAQ](https://learn.microsoft.com/azure/multicloud-interconnect/faq) – encryption (MACsec), resiliency, BGP and activation keys
- [Azure Multicloud Interconnect availability and limits](https://learn.microsoft.com/azure/multicloud-interconnect/availability-limits) – regions, peering locations, bandwidth and limits
- [Azure Multicloud Interconnect pricing](https://azure.microsoft.com/pricing/details/multicloud-interconnect/) – bandwidth tiers, including the 500 Mbps free tier and its limits (Local only, no SLA, up to 90 days)

**Other providers**

- [What is AWS Interconnect?](https://docs.aws.amazon.com/interconnect/latest/userguide/what-is-interconnect.html) – AWS documentation, including MACsec and the four-connection ECMP model
- [Partner Cross-Cloud Interconnect for managed cloud partners](https://docs.cloud.google.com/network-connectivity/docs/interconnect/concepts/partner-cci-for-csp-overview) – Google Cloud documentation

**The labs**

- [azure-aws-interconnect-lab](https://github.com/dmauser/azure-aws-interconnect-lab) and its [control-plane walkthrough](https://github.com/dmauser/azure-aws-interconnect-lab/blob/main/docs/control-plane.md)
- [azure-gcp-interconnect-lab](https://github.com/dmauser/azure-gcp-interconnect-lab) and its [control-plane walkthrough](https://github.com/dmauser/azure-gcp-interconnect-lab/blob/main/docs/control-plane.md)
