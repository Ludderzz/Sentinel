# SENTINEL

> **Sub-millisecond behavioral anomaly detection on high-frequency network streams via quantized micro-transformers.**

[![License: MIT](https://img.shields.io/badge/License-MIT-blue.svg)](LICENSE)
[![Runtime: ONNX](https://img.shields.io/badge/Inference-ONNX%20Runtime-00C4B4.svg)](https://onnxruntime.ai/)
[![Transport: PacketEvents](https://img.shields.io/badge/Packets-PacketEvents-F59E0B.svg)](https://github.com/retrooper/packetevents)
[![Status: Prototype](https://img.shields.io/badge/Status-Active%20Prototype-8B5CF6.svg)]()

---

## Overview

**This is for our website this is info on the project!**

**Sentinel** is an asynchronous, server/proxy-side behavioral biometrics engine designed to spot subtle, human-mimicking automation ("closet" or "ghost" cheats) from raw network packet telemetry without requiring client-side mods or paid external LLM APIs.

Traditional rule-based engines rely on static math thresholds (reach caps, CPS limits, or rigid heuristic checks) that modern humanized scripts bypass through controlled timing jitter, smooth aim curves, and low-variance offsets. **Sentinel** serializes combat packet streams into compact structural tokens and scores behavioral sequences using a locally trained, INT8-quantized micro-transformer exported to **ONNX Runtime** for zero-API-cost, low-latency inference.

While prototyped on **Minecraft 1.8.9 / Velocity** packet streams as a high-frequency PvP telemetry testbed, the core stream-to-token and inference architecture is built to generalize to high-frequency event streams, bot/anomaly detection, and edge security research.

---

## Architecture

```text
  [Client: Vanilla / Lunar / etc.]
                 │
                 ▼  (Raw Network Packets)
  ┌──────────────────────────────────────────┐
  │  Proxy / Server Listener (PacketEvents)  │
  │  • Ring-buffered per player (zero lag)   │
  │  • Tokenizes combat / movement windows   │
  │  • Streams live OR replays real logs     │
  └────────────────────┬─────────────────────┘
                       │  Async Queue / WebSocket
                       ▼
  ┌──────────────────────────────────────────┐
  │  Inference Worker (Python + ONNX INT8)   │
  │  • Micro-transformer sequence classifier │
  │  • Outputs calibrated suspicion score    │
  │  • Emits feature / entropy diagnostics   │
  └────────────────────┬─────────────────────┘
                       │
                       ▼
  ┌──────────────────────────────────────────┐
  │  Live Telemetry & Alert Dashboard        │
  │  • Real-time token stream & suspicion UI │
  │  • Legit vs. Ghost session comparison    │
  └──────────────────────────────────────────┘