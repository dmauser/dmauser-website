---
title: OPNsense on Azure just got its biggest update, with Gateway Load Balancer support
description: A new Gateway Load Balancer scenario, a better portal wizard, hands-on labs, and how AI tools and the community helped to get opnazure here.
date: 2026-12-22
draft: false
lab: [opnazure, azure-opnsense-labs, azure-gateway-lb]
tags: [opnsense, firewall, ai]
image: /blog/opnsense-azure-gateway-load-balancer/cover.jpg
imageAlt: Blueprint-style illustration of a public load balancer chained to a Gateway Load Balancer, which sends traffic through two tunnels to a pair of firewalls.
---

## 1. Introduction

In July 2021, someone opened [an issue](https://github.com/dmauser/opnazure/issues/12) on my OPNsense repo with a very fair question: can you make the public IP optional? I said it was not a big effort and that I would add it soon. A few months later I closed the issue because we could not commit the time.

This month it finally shipped, together with a lot more. This post is about that release.

If you don't know the project, [opnazure](https://github.com/dmauser/opnazure) is a template that deploys [OPNsense](https://opnsense.org/), an open-source firewall, on Azure VMs. I started it in April 2019 for a very practical reason. We had restrictions on installing pay-as-you-go third-party **network virtual appliances (NVAs)** in our subscriptions, so I wanted an open-source one that we could deploy without going through a paid Marketplace offer. You click **Deploy to Azure**, answer a few questions, and get a working firewall in your VNet.

Release **2026.12** is the biggest update it ever had. We will go over the new Gateway Load Balancer scenario first, because it is the part I like the most, then the other improvements, a repo of labs to learn by doing, how AI tools helped me get there, and the people who made this project possible.

One thing about scope. OPNsense on Azure is great for labs, for learning and for smaller environments. This is a community project and not a Microsoft product, so please validate it in your own environment before you put anything important behind it.

## 2. Three scenarios, one template

The template now has three scenarios, from the simplest to the most complete:

<figure>
  <img class="only-light" src="/blog/opnsense-azure-gateway-load-balancer/scenarios.svg" alt="The three opnazure scenarios side by side. TwoNics: one OPNsense between a public IP and workloads that need a route table. Active-Active: two OPNsense firewalls between an external and an internal load balancer, workloads need a route table. GatewayLoadBalancer: the app's own public load balancer is chained to a Gateway Load Balancer with two OPNsense firewalls behind it, and the app needs no route table." loading="lazy" />
  <img class="only-dark" src="/blog/opnsense-azure-gateway-load-balancer/scenarios-dark.svg" alt="The three opnazure scenarios side by side. TwoNics: one OPNsense between a public IP and workloads that need a route table. Active-Active: two OPNsense firewalls between an external and an internal load balancer, workloads need a route table. GatewayLoadBalancer: the app's own public load balancer is chained to a Gateway Load Balancer with two OPNsense firewalls behind it, and the app needs no route table." loading="lazy" />
  <figcaption>The first two sit in the path because a route table sends traffic to them. The third one is different.</figcaption>
</figure>

- **TwoNics** – one firewall with a WAN and a LAN NIC. Start here if you are new to OPNsense on Azure.
- **Active-Active** – two firewalls between an external and an internal load balancer, with configuration and session sync.
- **GatewayLoadBalancer** – new. Two firewalls behind an Azure **Gateway Load Balancer (GLB)**, inserted in front of an app that doesn't even know they are there.

## 3. The new scenario: Gateway Load Balancer

### 3.1. Why it is different

Anyone who has put a firewall in front of an app in Azure knows the routine. You create route tables, associate them to every subnet, peer the VNets, and add SNAT so the reply comes back through the same firewall. It works well until someone adds a subnet and forgets the route table. Then traffic goes around the firewall and nobody notices.

With a [Gateway Load Balancer](https://learn.microsoft.com/azure/load-balancer/gateway-overview) you don't touch the routing of the app at all. You take the frontend of its public load balancer and point it to the GLB. This is called **chaining**, and it is one setting. From there, every packet to and from that frontend goes through the firewalls first.

| | Firewall with route tables | Gateway Load Balancer |
|---|---|---|
| **How traffic gets to the firewall** | Route tables on each subnet | One reference on the app's public frontend |
| **VNet peering with the app** | Usually needed | Not needed, not even with overlapping addresses |
| **Client IP seen by the app** | Often the firewall's IP, because of SNAT | The real client IP |
| **Same firewall in both directions** | You have to design for it | Done by the GLB |
| **East-west traffic between VNets** | Yes | No, only public frontends |

### 3.2. Follow one packet

So how does the packet get to the firewall and back without any route? The GLB wraps it in VXLAN. There are two tunnels between the GLB and each firewall, one for each side of the conversation. Let's follow a client opening a web page:

<figure>
  <img class="only-light" src="/blog/opnsense-azure-gateway-load-balancer/packet-walk.svg" alt="Packet walk in seven steps: client to the app's public load balancer, to the Gateway Load Balancer at 10.0.1.4, through the external VXLAN tunnel to vxlan1 (glbext) in OPNsense, through the pf rules on the bridge, out vxlan0 (glbint) in the internal tunnel back to the Gateway Load Balancer, back to the public load balancer and to the app VM." loading="lazy" />
  <img class="only-dark" src="/blog/opnsense-azure-gateway-load-balancer/packet-walk-dark.svg" alt="Packet walk in seven steps: client to the app's public load balancer, to the Gateway Load Balancer at 10.0.1.4, through the external VXLAN tunnel to vxlan1 (glbext) in OPNsense, through the pf rules on the bridge, out vxlan0 (glbint) in the internal tunnel back to the Gateway Load Balancer, back to the public load balancer and to the app VM." loading="lazy" />
  <figcaption>An inbound request, hop by hop. Click the image to zoom in.</figcaption>
</figure>

1. The client connects to the public IP of the app, on its own load balancer.
2. That frontend is chained, so Azure hands the packet to the **GLB** (**10.0.1.4**).
3. The GLB picks one of the two firewalls and sends the packet inside the **External** tunnel (VNI 801). In OPNsense it shows up on **vxlan1**, an interface called **glbext**.
4. OPNsense checks the packet against your firewall rules. Dropped packets end here.
5. If it passes, a bridge moves it to **vxlan0** (**glbint**) and it goes back to the GLB inside the **Internal** tunnel (VNI 800).
6. The GLB returns it to the app's load balancer.
7. The app gets the packet as if nothing happened, with the original client IP.

The reply takes the same path backward, through the same firewall.

You can see it yourself. OPNsense has a packet capture under **Interfaces > Diagnostics > Packet Capture**, and if you capture on both tunnels you will find every packet twice:

<figure>
  <img src="/blog/opnsense-azure-gateway-load-balancer/packet-capture.png" alt="OPNsense packet capture with the same web request listed first on glbext (vxlan1) and then on glbint (vxlan0), with timestamps a few microseconds apart." loading="lazy" />
  <figcaption>The same request on glbext and on glbint, captured in my Gateway Load Balancer lab. The client IP is masked.</figcaption>
</figure>

Look at the first packet of each interface. It enters on glbext at **.616940** and leaves on glbint at **.616958**. That is 18 microseconds inside the firewall.

**Note:** VXLAN adds 50 bytes to each packet, so a full 1500-byte packet no longer fits in a NIC with the default MTU. Microsoft asks for [at least 1550](https://learn.microsoft.com/azure/load-balancer/load-balancer-best-practices#implement-gateway-load-balancer-configuration-best-practices) on the firewalls. The template sets both NICs to 4000 and keeps the tunnels at 1500, and it checks that again at every boot. If you build your own and small requests work but large downloads hang, look at the MTU first.

### 3.3. Do not panic when the app goes down

This is what surprises people the first time. When we tested this scenario, the app answered 3 out of 3 requests. Then we chained it to the GLB, and 5 out of 5 timed out.

Nothing was broken. The firewall was doing its job, because OPNsense blocks everything until you add a rule. If you open **Firewall > Log Files > Live View** you will see it:

<figure>
  <img src="/blog/opnsense-azure-gateway-load-balancer/live-view-blocked.png" alt="OPNsense live view showing TCP connections to port 80 arriving on glbext and blocked by the default deny rule." loading="lazy" />
  <figcaption>Default deny at work. Requests arrive on glbext and stop there.</figcaption>
</figure>

Two rules on the Primary fix that. Pass TCP 80 in on **glbext** for the clients, and pass any in on **glbint** for traffic that starts on the app side. Sync them to the Secondary, and the same test came back 10 out of 10, spread across both firewalls.

To save you the scare, the template deploys a small test app by default, with these two rules already in place. If you prefer to do it yourself and see the block first, set `DeployGLBTestApp=false` and bring your own app.

### 3.4. Try it

In the portal, use the **Deploy to Azure** button in the [repo](https://github.com/dmauser/opnazure) and pick **Gateway Load Balancer**. With the CLI:

```bash
git clone https://github.com/dmauser/opnazure.git && cd opnazure
az group create -n opnsense-rg -l eastus

az deployment group create -g opnsense-rg -f bicep/main.bicep -p bicep/main.parameters.json \
  -p scenarioOption=GatewayLoadBalancer OpnSensePassword='<your password>' \
     ManagementSourceIP=<your public IP>/32
```

It takes about 20 minutes, enough for a coffee. When it is done, get the outputs and open `glbTestAppUrl` in your browser. That page went through one of your firewalls:

```bash
az deployment group show -g opnsense-rg -n main --query properties.outputs
```

To put your own app behind the firewalls, chain the frontend of its load balancer. It can be in another resource group or subscription:

```bash
GLB=$(az deployment group show -g opnsense-rg -n main \
  --query properties.outputs.gatewayLoadBalancerFrontendId.value -o tsv)

az network lb frontend-ip update -g <app rg> --lb-name <app load balancer> -n <frontend> --gateway-lb "$GLB"
```

If the app is in another subscription, add `--subscription <app subscription>` to the second command.

**Note:** The rules that come with the test app only let TCP 80 in. If your app uses another port, like 443, add a rule for it on **glbext** before you chain it, or you will see the same timeouts from section 3.3.

This is the full picture of what gets deployed:

<figure>
  <img src="/blog/opnsense-azure-gateway-load-balancer/gateway-lb-architecture.png" alt="Full architecture of the GatewayLoadBalancer scenario: a test app VNet whose public load balancer is chained to OPNsense-Gateway-LB in the trusted subnet of OPN-VNET, two OPNsense firewalls with untrusted and trusted NICs, and an external load balancer used only for management and outbound access." loading="lazy" />
  <figcaption>The external load balancer on the right is only for management and for the firewalls' own outbound access. App traffic never uses it.</figcaption>
</figure>

**Note:** This diagram is in the repo in draw.io format, [images/gateway-lb.drawio](https://github.com/dmauser/opnazure/blob/master/images/gateway-lb.drawio), so you can reuse it in your own designs.

**Tip:** If you want to go step by step, with exercises on failover, IDS/IPS and MTU, take a look at the [Azure Gateway Load Balancer lab](https://github.com/dmauser/azure-gateway-lb). It deploys its firewalls with this same template.

### 3.5. Should you use it?

**Pros**

- No route tables, no peering and no SNAT on the app side.
- One pair of firewalls can protect many apps, in different VNets and subscriptions.
- Adding or removing the firewalls is one change on the frontend.

**Cons**

- It only covers traffic through a public frontend, a Standard public load balancer or a Standard public IP on a VM. For east-west or on-premises traffic, use **Active-Active**.
- The pair syncs its configuration but not its sessions. If one firewall goes down, expect the connections it was handling to reconnect.
- You pay for the GLB on top of the load balancer you already have. There is a charge per hour, one for each chained frontend per hour, and one for the data processed. See the [Load Balancer pricing page](https://azure.microsoft.com/pricing/details/load-balancer/).

## 4. What else is new

The [changelog](https://github.com/dmauser/opnazure/blob/master/CHANGELOG.md) has the full list. These are the changes you will notice the most:

- **OPNsense 26.7 on FreeBSD 15.1**, the FreeBSD version that this OPNsense series is built on.
- **A new portal wizard.** It explains each scenario and warns you when you are about to do something risky, like leaving the default password or opening management to the whole Internet.
- **Your own root password at deployment.** Before, every firewall started with the default one until you changed it.
- **Management restricted to your IP** with `ManagementSourceIP`. Please use it.
- **Availability zones, Spot VMs, disk type and accelerated networking** are now options.
- **Run Command works.** You can run a command on the firewall from the portal or the CLI without opening SSH:

```bash
az vm run-command invoke -g opnsense-rg -n OPNsense-Primary \
  --command-id RunShellScript --scripts "opnsense-version"
```

- **Real deployment tests.** A weekly workflow is set to deploy every scenario, with a new and with an existing VNet, sign in to each firewall, and delete everything.

### 4.1. When "Succeeded" is not a success

This one deserves its own story. We deployed a firewall on a `Standard_D4s_v6` with accelerated networking. Azure said **Succeeded**. The firewall never came up.

The boot log showed why. The kernel had crashed 13 times in a row, always in the same place. The newer Azure hosts use a network adapter called [MANA](https://learn.microsoft.com/azure/virtual-network/accelerated-networking-mana-overview), and the FreeBSD driver for it has a bug that OPNsense triggers at every boot. The deployment was already finished by then, so Azure had nothing to complain about.

New deployments don't load that driver and work fine on those hosts. I reported the bug to [FreeBSD](https://bugs.freebsd.org/bugzilla/show_bug.cgi?id=302400), and there is also an [issue in the OPNsense repo](https://github.com/opnsense/src/issues/375).

> **Already running an older deployment?** If you deployed on or before December 22, 2026, apply this before you update to OPNsense 26.7.9 or later. If you are already on one of those versions, apply it now. Otherwise the firewall can get into a boot loop when it lands on a MANA host, even with accelerated networking turned off. Run it from the shell and reboot:

```sh
sysrc devmatch_blocklist+=" if_mana"
```

## 5. Learn by doing: the OPNsense labs

A template gives you a firewall. It doesn't teach you why the packet goes left instead of right. For that there is a second repo, [azure-opnsense-labs](https://github.com/dmauser/azure-opnsense-labs), dedicated to learning OPNsense and Azure networking together. It has been around since 2023, and this month I went through all of it to bring it up to date with the new template.

The goal is **learning by doing**. Every lab follows the same path. You deploy, configure, check your work at each step, break it on purpose, and clean up. Breaking it is my favorite part, because you learn more from a missing route than from a perfect diagram.

<figure>
  <img src="/blog/opnsense-azure-gateway-load-balancer/opnsense-101.png" alt="OPNsense 101 lab: an OPNsense firewall with a WAN and a LAN NIC between the Internet and a private Ubuntu VM, with the outbound path numbered 1 to 3 and the inbound path on port 8080 lettered A to C." loading="lazy" />
  <figcaption>OPNsense 101, the starting point. One firewall, one private VM, and every route, rule and NAT entry in between.</figcaption>
</figure>

| Lab | What you will learn | Level | Time |
|---|---|:---:|:---:|
| [OPNsense 101](https://github.com/dmauser/azure-opnsense-labs/tree/main/opnsense-101) | Route tables, firewall rules, NAT and NSGs around a firewall | 100 | ~60 min |
| [WireGuard remote access](https://github.com/dmauser/azure-opnsense-labs/tree/main/wireguard) | OPNsense as a VPN server for remote clients | 200 | ~60 min |
| [Active/Active VPN Gateway with BGP](https://github.com/dmauser/azure-opnsense-labs/tree/main/hs-vpn-aa) | IPsec tunnels and dynamic routing to a branch | 300 | ~90 min |
| [OPNsense pair behind an internal load balancer](https://github.com/dmauser/azure-opnsense-labs/tree/main/branch) | High availability, HA ports and symmetric routing | 300 | ~45 min |
| [Gateway Load Balancer](https://github.com/dmauser/azure-gateway-lb) | Everything in section 3, hands-on | 300 | ~90 min |

If you are new to firewalls in Azure, start with **OPNsense 101**. It costs around 9 cents per hour while it is running, so you can take your time.

This list is going to grow. I have older labs that use OPNsense spread across other repos, covering Virtual WAN, hub and spoke, ExpressRoute and Route Server. I am updating and testing them one at a time, and each one joins this curated list when it is ready. You can follow the progress in the [roadmap](https://github.com/dmauser/azure-opnsense-labs#roadmap).

Is there a scenario you want to explore that is not there? Feel free to [open an issue in azure-opnsense-labs](https://github.com/dmauser/azure-opnsense-labs/issues) with your suggestion. It could be the next lab.

## 6. How AI tools took this repo to the next level

Remember the issue I closed in 2021 because we had no time? That is the real story of many open-source projects. The ideas were there. What was missing was the evenings.

This is what changed. Between December 18 and 22, more than 40 pull requests were merged into this repo, and almost all of them were built with [Claude Code](https://claude.com/claude-code). You can check it, since it is written in the pull requests.

Writing code faster is the smaller part of it. These made the bigger difference for me:

- **It tests on real Azure.** Compiling Bicep proves very little here, because the real problems only show up after the VM boots. So the repo now has a [skill](https://github.com/dmauser/opnazure/blob/master/.claude/skills/test-deployment/SKILL.md), a set of written instructions for the AI, to deploy the template, sign in to the firewalls, check them and clean up.
- **It goes deep on troubleshooting.** The MANA crash was traced from "the WebGUI doesn't open" down to the function in the FreeBSD driver that was failing. I would not have done that on a weeknight.
- **It writes things down.** Every limitation we hit is now in the README, the changelog or the [project notes](https://github.com/dmauser/opnazure/blob/master/CLAUDE.md), so the next change starts from what we already learned.

For me, the biggest change is how quickly an idea becomes something real. An idea that used to wait for a free weekend can now be running in Azure the same day.

### 6.1. You still need the fundamentals

That speed only helps if you understand what you are building. No automated test caught the MANA crash, because the tests used VM sizes without accelerated networking. It took a real deployment on the right size to find it, and someone who knew that "Succeeded" doesn't mean the firewall is up.

The same goes for everything in this post. If you don't know how a route table, SNAT or a health probe works, you can't tell if the answer the AI gives you is right. It will look right either way. So take the time to learn the moving parts. Know what each piece does, follow the packet, and break it on purpose to see what happens. That is exactly why the labs in section 5 exist.

AI brings our ideas to life quicker. Knowing if they are good ideas, and fixing them when they break, is still on us.

## 7. The people behind it

This was never a one-person project, and AI did not start it. Everything new sits on top of work that people did in their free time.

<figure>
  <img class="only-light" src="/blog/opnsense-azure-gateway-load-balancer/timeline.svg" alt="Timeline of opnazure: April 2019 first templates by Daniel Mauser; July 2021 bootstrap script fixes by Jorge Cortes; November 2021 Bicep, Active-Active and CI tests by Victor Santana; October 2022 OPNsense 22.7 and VM agent update by Joaquin de Nova; August 2024 FreeBSD 14.1 and existing VNet fix by Victor Santana; December 2026 release 2026.12." loading="lazy" />
  <img class="only-dark" src="/blog/opnsense-azure-gateway-load-balancer/timeline-dark.svg" alt="Timeline of opnazure: April 2019 first templates by Daniel Mauser; July 2021 bootstrap script fixes by Jorge Cortes; November 2021 Bicep, Active-Active and CI tests by Victor Santana; October 2022 OPNsense 22.7 and VM agent update by Joaquin de Nova; August 2024 FreeBSD 14.1 and existing VNet fix by Victor Santana; December 2026 release 2026.12." loading="lazy" />
  <figcaption>Some of the moments that shaped the project (not to scale).</figcaption>
</figure>

- **[Victor Santana](https://github.com/Welasco)** did an amazing job here. He moved the whole project to Bicep, built the Active-Active scenario and the first automated tests, and kept the versions up to date for years. Without him there would be no pair of firewalls to put behind a Gateway Load Balancer.
- **[Jorge Cortes](https://github.com/jocortems)** fixed the bootstrap script in 2021, when the original download link disappeared and deployments stopped working.
- **[Joaquin de Nova](https://github.com/cjnova)** brought OPNsense 22.7 and got the Azure VM agent working with it.
- **Adam Torkar, Brian Wurzbacher and Brady Sondreal** helped with direct feedback.

Thank you all. And thanks to the [OPNsense](https://opnsense.org/) and [FreeBSD](https://www.freebsd.org/) communities, because none of this exists without them.

## 8. Your idea could be next

A good part of this release came from issues that people opened, some of them years ago:

| You asked | Who | Opened | Now |
|---|---|---|---|
| [Make the public IP optional](https://github.com/dmauser/opnazure/issues/12) | wrobelda | July 2021 | `PublicIPOption`, for the single firewall |
| [Support Azure Spot VMs](https://github.com/dmauser/opnazure/issues/55) | jvanbrecht | April 2024 | `UseSpotInstances` |
| [How to choose the availability zone?](https://github.com/dmauser/opnazure/issues/56) | MrCybertux | April 2024 | `UseAvailabilityZones`, with zone pickers |
| [Update to the latest OPNsense](https://github.com/dmauser/opnazure/issues/80) | Galvy | September 2026 | OPNsense 26.7 |

So if something is missing, doesn't work, or could be better, please [open an issue](https://github.com/dmauser/opnazure/issues). It doesn't need to be a perfect report. Tell me what you tried and what you expected. Pull requests are also welcome, just point them to the `dev` branch.

I promise to be faster than five years this time.

## 9. Conclusion

The intention of this post was to show what is new in opnazure and, above all, how a Gateway Load Balancer lets you put a firewall in front of an app without changing the routing of that app. It is not the answer for everything. For east-west traffic, or when you want one next hop for all your spokes, Active-Active is still the way to go.

Deploy it, open the packet capture and watch the same packet show up twice. It is the best way I know to understand how it works. When you finish, delete the resource group so it doesn't keep charging you:

```bash
az group delete -n opnsense-rg
```

**Where to go next**

- [opnazure on GitHub](https://github.com/dmauser/opnazure) – the template, all parameters and troubleshooting.
- [Azure Gateway Load Balancer lab](https://github.com/dmauser/azure-gateway-lb) – this scenario step by step.
- [Azure + OPNsense labs](https://github.com/dmauser/azure-opnsense-labs) – learn by doing, starting with OPNsense 101.
- [Gateway Load Balancer documentation](https://learn.microsoft.com/azure/load-balancer/gateway-overview) on Microsoft Learn.
- [What language does the Azure Gateway Load Balancer speak?](https://blog.cloudtrooper.net/2021/11/11/what-language-does-the-azure-gateway-load-balancer-speak/) by Jose Moreno, a great read if you want to go deeper into the VXLAN part.
