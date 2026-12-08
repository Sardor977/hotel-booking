# ADR-001: Modular monolith

## Decision
Keep one deployable Node.js application and divide it into Rooms, Reservations, Notifications and Payments modules with public contracts and private internals.

## Reasons
The project is small and built by one team. Module boundaries make business ownership visible without adding network failures and deployment work between modules. `main.js` is the composition root.

## Consequences
The modules share a process and release. Architecture checks should later guard imports. Separate services can be considered only when ownership, scale or independent release needs justify the extra cost.
