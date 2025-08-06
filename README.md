# Distributed Lock Simulator

A browser-based simulation of distributed lock arbitration under network delay.

## Features
- Multi-node lock requests with Lamport-style timestamps
- Fair queue ordering and delayed grant delivery
- Lock owner/waiting status per node
- Event feed and queue visualization for debugging lock behavior

## Run
1. Open `index.html` in a browser.
2. Select a node and issue lock requests/releases.
3. Tick the network or run random/auto traffic.

## Recruiter value
- Demonstrates distributed-systems concepts (logical clocks, contention, fairness)
- Models asynchronous message delivery and state transitions
- Presents system telemetry in an operator-style interface
