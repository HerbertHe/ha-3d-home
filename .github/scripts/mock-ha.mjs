// Test-only synthetic Home Assistant. Never connect this fixture to real HA.
import { startMockHA } from '../../tests/mock-ha.ts';
import { writeFileSync } from 'node:fs';
import assert from 'node:assert/strict';

assert.ok(process.argv[2], 'Provide a private readiness file path');
const fixture = await startMockHA({states:[
  {entity_id:'light.example',state:'off',attributes:{friendly_name:'Synthetic light',access_token:'not-to-be-exposed'}},
  {entity_id:'sensor.unbound_private',state:'private',attributes:{friendly_name:'Private fixture'}}
]});
writeFileSync(process.argv[2], fixture.url, {mode:0o600});
for (const signal of ['SIGINT','SIGTERM']) process.once(signal, async()=>{await fixture.close();process.exit(0)});
