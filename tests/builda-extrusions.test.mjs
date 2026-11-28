// Copyright 2026 Gian Paolo Franceschini. All rights reserved.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import test from 'node:test';
import { makeBuildaDataSource, readBuildaTile } from '../src/builda-extrusions.mjs';

const fixture = JSON.parse(await readFile(new URL('./fixtures/builda-tile.geojson', import.meta.url), 'utf8'));

test('reads a tile exported by Builda with distinct footprint and height provenance', () => {
  const tile = readBuildaTile(fixture);
  assert.equal(tile.tileId, 'esempio-demo');
  assert.equal(tile.buildings.length, 2);
  const [building] = tile.buildings;
  assert.equal(building.height, 11.8);
  assert.equal(building.heightKind, 'inferred');
  assert.equal(building.heightReference, 'synthetic');
  assert.equal(building.footprintKind, 'inferred');
  assert.equal(building.footprintSource.version, '1');
  assert.match(building.heightSource.programSha256, /^[0-9a-f]{64}$/u);
  assert.deepEqual(building.polygons[0][0][0], [11.34, 44.49]);
  assert.equal(building.polygons[0][0].length, 4);
});

test('retains multipolygon rings, holes and measured height semantics', () => {
  const value = structuredClone(fixture);
  const building = value.features[0];
  const [outer] = building.geometry.coordinates;
  const hole = [[11.34003, 44.49003], [11.34003, 44.49006], [11.34006, 44.49003], [11.34003, 44.49003]];
  building.geometry = { type: 'MultiPolygon', coordinates: [[outer, hole], [value.features[1].geometry.coordinates[0]]] };
  Object.assign(building.properties, {
    height_m: 18,
    height_kind: 'measured',
    height_reference: 'base-to-eaves',
    height_source: { id: 'fixture', version: 'r1', license: 'original fixture' },
  });

  const tile = readBuildaTile(value);
  const [descriptor] = tile.buildings;
  assert.equal(descriptor.polygons.length, 2);
  assert.deepEqual(descriptor.polygons[0][1], hole.slice(0, -1));
  assert.equal(descriptor.height, 18);
  assert.equal(descriptor.heightReference, 'base-to-eaves');
  assert.equal(descriptor.heightSource.id, 'fixture');
});

test('rejects missing provenance, unregistered versions and invalid geometries', () => {
  const value = structuredClone(fixture);
  assert.throws(() => readBuildaTile({ ...value, schema: 'builda.extrusion-tile.v2' }));
  const building = value.features[0];
  building.geometry.coordinates[0][0] = [181, 90];
  assert.throws(() => readBuildaTile(value), /Coordinate WGS84/u);
  building.geometry = fixture.features[0].geometry;
  building.properties.height_source.program_sha256 = 'unknown';
  assert.throws(() => readBuildaTile(value), /Origine o riferimento/u);
  value.features[0] = structuredClone(fixture.features[0]);
  value.features[1].id = value.features[0].id;
  assert.throws(() => readBuildaTile(value), /duplicato/u);
});

test('maps validated descriptors to terrain-relative Cesium extrusions', () => {
  class PolygonHierarchy {
    constructor(positions, holes = []) {
      this.positions = positions;
      this.holes = holes;
    }
  }
  const entities = [];
  const Cesium = {
    CustomDataSource: class { entities = { add: entity => entities.push(entity) }; },
    Cartesian3: { fromDegrees: (lon, lat) => ({ lon, lat }) },
    Color: { CYAN: 'cyan', ORANGE: 'orange' },
    HeightReference: { RELATIVE_TO_GROUND: 'ground' },
    PolygonHierarchy,
  };
  makeBuildaDataSource(Cesium, readBuildaTile(fixture));
  assert.equal(entities.length, 2);
  const { polygon } = entities[0];
  assert.equal(polygon.material, Cesium.Color.ORANGE);
  assert.equal(polygon.height, 0);
  assert.equal(polygon.heightReference, 'ground');
  assert.equal(polygon.extrudedHeight, 11.8);
  assert.equal(polygon.extrudedHeightReference, 'ground');
  assert.deepEqual(polygon.hierarchy.positions[0], { lon: 11.34, lat: 44.49 });
});
