---
title: OPNsense behind Gateway Load Balancer, in HA
description: Transparent inspection without touching your route tables.
date: 2026-05-10
draft: true
lab: azure-gateway-lb
tags: [firewall, opnsense]
---

> Sample post. Replace this text with your own writing, then set `draft: false` to publish it.

Gateway Load Balancer inserts a pair of firewalls into the path of a public load balancer without user-defined routes. This post covers how the chaining works and how to test failover.

Start from the [Gateway Load Balancer lab](/labs/azure-gateway-lb/) or the single-firewall [OPNsense template](/labs/opnazure/).
