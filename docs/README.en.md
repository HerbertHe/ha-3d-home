# ha-3d-home

A standalone browser-based 3D home layout editor and Home Assistant control surface.

[中文 README](../README.md) · [Deployment and releases](DEPLOYMENT.md) · [MCP](MCP.md) · [HTTP API](API.md)

## Overview

- A metre-based project model for floors, rooms, walls, openings, furniture, materials and HA entity bindings; rendered in WebGL.
- Immersive full-screen home view, translucent walls, five control modes and floating plan editor tools. Weather and forecasts use real, published-bound Home Assistant entities only.
- The administrator edits a draft at `/editor`, validates it and publishes a snapshot. The family view at `/home` cannot alter the published geometry. Controllers can operate supported published bindings; viewers are read-only.
- Home Assistant integration reads areas and entities, subscribes to state updates, and sends allowlisted actions only for entities bound in the published geometry.
- The authenticated MCP endpoint supports draft modelling, validation, preview and publication review requests, not actual publication or live device control.
- Editing also works offline if no HA connection is configured. State/control requires a connected HA instance.
- One nonroot container, with SQLite data in a persistent volume. HA credentials remain on the server.

## Install a released Docker image

Copy the repository's `compose.yaml` to a private deployment directory and create a private `.env` file. Replace the image namespace with the actual release's Docker Hub namespace; an image is only available after the release workflow succeeds.

~~~dotenv
HA_3D_HOME_IMAGE=your-dockerhub-namespace/ha-3d-home:0.1.0
HA_3D_HOME_BIND=127.0.0.1
HA_3D_HOME_PORT=8099
ADMIN_PASSWORD=
CONTROLLER_PASSWORD=
VIEWER_PASSWORD=
HA_URL=
HA_TOKEN=
MCP_TOKEN=
PUBLIC_BASE_URL=
SECURE_COOKIE=false
~~~

Set a random administrator password of at least 12 characters. For family access, optionally set separate controller (device control) and viewer (read-only) passwords, each at least 12 characters and distinct from each other and the administrator password. If both are unset, only administrators can sign in. Leave MCP_TOKEN empty to disable MCP; leave HA_URL and HA_TOKEN empty for offline operation. Keep the file private (e.g. `chmod 600 .env`).

~~~bash
docker compose pull
docker compose up -d
curl http://127.0.0.1:8099/api/health
~~~

Open `http://127.0.0.1:8099/editor` and sign in. Draw, bind, validate and publish a project. For phone access, bind to a specific trusted LAN interface or use an HTTPS reverse proxy. Generate the QR while the editor is loaded through an address reachable from the phone. It points to `/home` and contains no credentials; visitors still sign in. Optionally set PUBLIC_BASE_URL to the phone-reachable HTTP(S) origin to make QR links independent of the browser origin. Do not expose the raw HTTP port to the public internet.

See [Deployment](DEPLOYMENT.md) for environment variables, storage and release configuration.

## Develop and test

Node.js 24+:

~~~bash
npm ci
npm test
npm run build
# Set ADMIN_PASSWORD securely in the process environment (12+ characters).
export PORT=8099
export DATA_PATH=./data/home.db
npm start
~~~

Use a private test database and omit HA credentials for offline development. The process listens on all interfaces, so restrict access on a bare-metal workstation. Docker image builds, smoke tests and release publication run in GitHub Actions, not on the local workstation.

## License

[GPL-3.0-only](../LICENSE). Visual style reference: JMGLink. See [NOTICE](../NOTICE).
