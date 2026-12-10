---
title: What I measured when DNS Private Resolver loses a target
description: Failover timings from a forwarding ruleset pointed at several DNS servers.
date: 2026-10-24
draft: true
lab: az-dnsruleset-failover
tags: [dns]
---

> Sample post. Replace this text with your own writing, then set `draft: false` to publish it.

A forwarding ruleset can point at more than one DNS server. This post records what happens to query times when one of them stops answering.

## Setup

Use the [ruleset failover lab](/labs/az-dnsruleset-failover/).

## Results

Add your measurements in a table here.

| Scenario | First query | Later queries |
| --- | --- | --- |
| All targets up | | |
| First target down | | |
