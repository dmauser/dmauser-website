---
title: Routing intent in Virtual WAN, one packet walk at a time
description: How traffic between spokes, branches and ExpressRoute flows once routing intent is on.
date: 2026-11-18
draft: true
lab: azure-virtualwan
tags: [virtual-wan, routing]
---

> Sample post. Replace this text with your own writing, then set `draft: false` to publish it.

Routing intent changes how a Virtual WAN hub sends traffic. This post walks one packet from a spoke to a branch and shows which hop makes each decision.

## The lab

Deploy the [Virtual WAN lab](/labs/azure-virtualwan/) to follow along.

## Spoke to branch

Describe the path here, with the effective routes you saw at each hop.

```bash
az network vhub get-effective-routes --resource-group lab-rg --name hub1 --resource-type ExpressRouteConnection --resource-id <id>
```
