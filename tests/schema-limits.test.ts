import { test } from 'node:test';
import assert from 'node:assert/strict';
import { emptyProject, ProjectSchema, RoomSchema } from '../shared/project.ts';

test('model schema rejects constrained collections above their documented limits', () => {
  const project = emptyProject();
  const floor = project.floors[0];
  // Just over the documented limits; no huge resource-exhaustion fixture.
  project.floors = Array.from({ length: 31 }, (_, i) => ({ ...floor, id: 'limit_floor_' + i, level: i }));
  assert.equal(ProjectSchema.safeParse(project).success, false);
  project.floors = [floor];
  floor.rooms = Array.from({ length: 201 }, (_, i) => ({
    id: 'limit_room_' + i, name: 'Synthetic test room', polygon: [[0, 0], [2, 0], [2, 2]],
  }));
  assert.equal(ProjectSchema.safeParse(project).success, false);
  const room = { id: 'limit_polygon', name: 'Synthetic polygon', polygon: Array.from({ length: 501 }, () => [0, 0]) };
  assert.equal(RoomSchema.safeParse(room).success, false);
});
