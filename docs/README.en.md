# ha-3d-home

A standalone browser-based 3D home layout editor and Home Assistant control surface.

[中文 README](../README.md) · [Deployment and releases](DEPLOYMENT.md) · [MCP](MCP.md) · [HTTP API](API.md)

## Overview

- A metre-based project model for floors, rooms, walls, openings, furniture, materials and HA entity bindings; rendered in WebGL.
- Immersive full-screen home view, translucent walls, five control modes and floating plan editor tools. Weather and forecasts use real, published-bound Home Assistant entities only.
- The administrator edits a draft at `/editor`, validates it and publishes a snapshot. The family view at `/home` cannot alter the published geometry. Anonymous visitors can operate supported published bindings, without any access to drafts or the entity catalog. Editing and publishing require a Home Assistant administrator authenticated through HA’s own OAuth login.
- Home Assistant integration reads areas and entities, subscribes to state updates, and sends allowlisted actions only for entities bound in the published geometry.
- The authenticated MCP endpoint supports draft modelling, validation, preview and publication review requests, not actual publication or live device control.
- Without Home Assistant, editor login and live control are unavailable; an independently authenticated MCP client can still model a draft offline.
- One nonroot container, with SQLite data in a persistent volume. HA credentials remain on the server.

## Device models and household dashboard

- 15 original procedural 3D device types including TVs, curtains, blinds, lights, climate units, fans, speakers, sensors and robot vacuums. Models support placement, rotation and scaling; several models may share an entity (e.g. several lights controlled by one switch). Visual overrides never grant additional control permission.
- Explicitly choose weather, environment, scenes and shortcuts in the editor's household dashboard. A single available weather provider can be added to the draft with one click, then saved and published. The public home shows actual current conditions, daily highs/lows and hourly temperature when the HA provider supplies these; missing data stays missing.
- Capability-aware controls include light RGB/brightness/temperature, cover travel and tilt, climate setpoint and mode, fans, media sources and volume, humidifiers and vacuums. Sensitive access devices remain read-only.
- Transparent/low walls, floor selection, modes, quality and view reset; the home menu links to the HA-admin-authenticated editor. Existing project coordinates and publication boundaries are preserved.

## Feature comparison checklist

This checklist compares the documented behaviors of the [public JMGLink README](https://github.com/freedomTT/JMGLink-ha-3d-home) with an independent implementation, not a claim of exact equivalence.

| Reference behavior / requirement | Current implementation |
| --- | --- |
| Draw floors, walls, rooms and openings; place furniture and devices | 2D editor and 3D preview, dimensions, rotation and scale. Consistent geometry for door swing, openings and wall joins. |
| Bind/control HA entities; several models for a single switch; colored lights | 15 procedural device styles and explicit model selection; no invented device positions. Multiple models may share an entity. Capability-aware light RGB/brightness/temperature, cover travel/tilt, climate, fans, TV and other controls; access/security devices remain read-only. |
| Weather forecasts, custom data cards, scenes | Explicit dashboard and room selection of weather, environment, shortcut and scene entities; default weather, current and daily/hourly forecasts. Confirmed scene actions. Binding names supported; arbitrary formulas and card plugins are not implemented. |
| Home view, floor switching, standalone Docker | Persistent standalone deployment, household control view, floor/mode selection, transparent/low walls, rotation, view reset and quality. |
| Mobile access, publishing, editor permissions | QR contains the household URL only. Drafts and publication are separate. HA admin authorization required to edit; anyone on the trusted LAN can control the published allowed bindings. MCP may assist draft modeling but cannot publish or operate devices directly. |
| HAOS add-on Ingress, branded rendering presets and experimental voice assistant | Different scope: standalone Docker, original visual styling, no branded assets or cartoon/cream preset cloning; voice assistant not included. |

Functions depend on real HA capabilities and explicitly published data; nonexistent weather metrics and scenes are not fabricated. Updates do not automatically bind entities or change existing publication permissions.

## Screenshots

Actual application rendering using synthetic floor plans and mock HA entities, not real household data.

### Home control panel

![Home control panel example](screenshots/home-desktop.webp)

### Original device model gallery

![Fifteen procedural device styles](screenshots/device-gallery.webp)

### Floor plan editor

![2D floor plan editor example](screenshots/editor-2d.webp)

### Mobile control panel

<img src="screenshots/mobile.webp" width="280" alt="Mobile control panel example">

## Install a released Docker image

Copy the repository's `compose.yaml` to a private deployment directory and create a private `.env` file. The intended Docker Hub image is `herberthe0229/ha-3d-home:0.1.0`; an image is only available after the release workflow succeeds.

~~~dotenv
HA_3D_HOME_IMAGE=herberthe0229/ha-3d-home:0.1.0
HA_3D_HOME_BIND=127.0.0.1
HA_3D_HOME_PORT=8099
HA_URL=
HA_PUBLIC_URL=
HA_TOKEN=
MCP_TOKEN=
PUBLIC_BASE_URL=http://127.0.0.1:8099
SECURE_COOKIE=false
~~~

Configure HA_URL with the container-reachable HA origin and HA_TOKEN with a server-only HA long-lived access token. If browsers reach the same HA through a different address, configure HA_PUBLIC_URL. PUBLIC_BASE_URL must be the exact browser-reachable HTTP(S) panel origin, used for the OAuth callback and QR. Leave MCP_TOKEN empty to disable MCP. Keep the file private (e.g. `chmod 600 .env`).

~~~bash
docker compose pull
docker compose up -d
curl http://127.0.0.1:8099/api/health
~~~

Open `/editor` at PUBLIC_BASE_URL and sign in using Home Assistant; only an HA administrator can edit and publish. Draw, bind, validate and publish a project. For phone access, bind to a specific trusted LAN interface or use an internal HTTPS reverse proxy; update PUBLIC_BASE_URL to the phone-reachable origin. The QR points to `/home`, contains no credentials and does not require login.

**Anyone who can reach the panel can see the published layout and control its supported bound entities.** Use only a trusted private network and avoid publishing sensitive controls. Never port-forward this service, expose it on the public Internet or create an unprotected public tunnel.

See [Deployment](DEPLOYMENT.md) for environment variables, storage and release configuration.

## Develop and test

Node.js 24+:

~~~bash
npm ci
npm test
npm run build
# Configure HA_URL, optional HA_PUBLIC_URL and PUBLIC_BASE_URL; set HA_TOKEN securely.
export PORT=8099
export DATA_PATH=./data/home.db
npm start
~~~

Use a private test database and mock HA for tests. The bare-metal process binds to loopback by default; the Docker service binds inside the container but Compose publishes to host loopback by default. Docker image builds, smoke tests and release publication run in GitHub Actions, not on the local workstation.

## License

[GPL-3.0-only](../LICENSE). Visual style reference: JMGLink. See [NOTICE](../NOTICE).
