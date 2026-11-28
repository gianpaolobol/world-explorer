// Copyright 2026 Gian Paolo Franceschini. All rights reserved.

export const TILE_SCHEMA = 'builda.extrusion-tile.v1';
export const MAX_TILE_BYTES = 8 * 1024 * 1024;
const MAX_BUILDINGS = 2048;
const MAX_POSITIONS = 65_536;
const SYNTHETIC_FEATURE_SCHEMA = 'synthetic-building-heights-v1';
const PROVENANCE_KINDS = new Set(['measured', 'derived', 'inferred']);

function object(value, keys) {
  if (!value || typeof value !== 'object' || Array.isArray(value) ||
      Object.keys(value).length !== keys.length || keys.some(key => !Object.hasOwn(value, key))) {
    throw new Error('Campi del tile Builda non riconosciuti.');
  }
  return value;
}

function label(value) {
  if (typeof value !== 'string' || value.length > 256 || !value.trim()) {
    throw new Error('Identificativo o fonte Builda non valida.');
  }
  return value;
}

function source(value) {
  const { id, version, license } = object(value, ['id', 'version', 'license']);
  return { id: label(id), version: label(version), license: label(license) };
}

function polygonRings(geometry, budget) {
  const { type, coordinates } = object(geometry, ['type', 'coordinates']);
  if (type !== 'Polygon' && type !== 'MultiPolygon') {
    throw new Error('Il tile Builda deve contenere poligoni WGS84.');
  }
  const polygons = type === 'Polygon' ? [coordinates] : coordinates;
  if (!Array.isArray(polygons) || polygons.length === 0) {
    throw new Error('Elenco di poligoni Builda vuoto o non valido.');
  }
  return polygons.map(polygon => {
    if (!Array.isArray(polygon) || polygon.length === 0) throw new Error('Poligono Builda vuoto.');
    return polygon.map(ring => {
      if (!Array.isArray(ring) || ring.length < 4 || ring.length > budget.remaining) {
        throw new Error('Anello non valido o limite di posizioni superato.');
      }
      budget.remaining -= ring.length;
      const points = ring.map(point => {
        if (!Array.isArray(point) || point.length !== 2 ||
            !Number.isFinite(point[0]) || Math.abs(point[0]) > 180 ||
            !Number.isFinite(point[1]) || Math.abs(point[1]) > 90) {
          throw new Error('Coordinate WGS84 Builda non valide.');
        }
        return [point[0], point[1]];
      });
      const first = points[0];
      const last = points.pop();
      if (first[0] !== last[0] || first[1] !== last[1] ||
          new Set(points.map(point => point.join(','))).size < 3) {
        throw new Error('Anello Builda aperto o degenere.');
      }
      return points;
    });
  });
}

function heightProvenance(kind, reference, value) {
  if (kind === 'measured' && ['base-to-eaves', 'base-to-roof'].includes(reference)) {
    return source(value);
  }
  if (kind === 'inferred' && reference === 'synthetic') {
    const { program_sha256: sha, feature_schema: schema } = object(value, ['program_sha256', 'feature_schema']);
    if (typeof sha === 'string' && /^[0-9a-f]{64}$/u.test(sha) && schema === SYNTHETIC_FEATURE_SCHEMA) {
      return { programSha256: sha, featureSchema: schema };
    }
  }
  throw new Error('Origine o riferimento di altezza Builda non valido.');
}

export function readBuildaTile(value) {
  const { type, schema, tile_id: tileId, features } = object(value, ['type', 'schema', 'tile_id', 'features']);
  if (type !== 'FeatureCollection' || schema !== TILE_SCHEMA ||
      !Array.isArray(features) || features.length > MAX_BUILDINGS) {
    throw new Error('Atteso un file Builda v1 con al massimo 2.048 edifici.');
  }
  label(tileId);
  const identifiers = new Set();
  const budget = { remaining: MAX_POSITIONS };
  const buildings = features.map(feature => {
    const { type, id, geometry, properties } = object(feature, ['type', 'id', 'geometry', 'properties']);
    if (type !== 'Feature' || identifiers.has(label(id))) throw new Error('Edificio Builda duplicato o non valido.');
    identifiers.add(id);
    const {
      footprint_kind: footprintKind, footprint_source: footprintSource, height_m: height,
      height_kind: heightKind, height_reference: heightReference, height_source: heightSource,
    } = object(properties, [
      'footprint_kind', 'footprint_source', 'height_m', 'height_kind', 'height_reference', 'height_source',
    ]);
    if (!PROVENANCE_KINDS.has(footprintKind) || !Number.isFinite(height) || height <= 0 || height > 2000) {
      throw new Error('Provenienza o altezza dell’edificio Builda non valida.');
    }
    return {
      id, polygons: polygonRings(geometry, budget), height, heightKind, heightReference, footprintKind,
      footprintSource: source(footprintSource), heightSource: heightProvenance(heightKind, heightReference, heightSource),
    };
  });
  return { tileId, buildings };
}

export function makeBuildaDataSource(Cesium, tile) {
  const layer = new Cesium.CustomDataSource('Builda');
  const position = ([lon, lat]) => Cesium.Cartesian3.fromDegrees(lon, lat);
  const reference = Cesium.HeightReference.RELATIVE_TO_GROUND;
  for (const building of tile.buildings) {
    for (const [outer, ...holes] of building.polygons) {
      const inferred = building.heightKind === 'inferred';
      layer.entities.add({
        name: inferred ? 'Altezza sintetica Builda' : 'Altezza misurata Builda',
        polygon: {
          hierarchy: new Cesium.PolygonHierarchy(
            outer.map(position),
            holes.map(ring => new Cesium.PolygonHierarchy(ring.map(position))),
          ),
          height: 0,
          heightReference: reference,
          extrudedHeight: building.height,
          extrudedHeightReference: reference,
          material: inferred ? Cesium.Color.ORANGE : Cesium.Color.CYAN,
        },
      });
    }
  }
  return layer;
}
