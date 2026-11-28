// Copyright 2026 Gian Paolo Franceschini. All rights reserved.
import { makeBuildaDataSource, MAX_TILE_BYTES, readBuildaTile } from './builda-extrusions.mjs';

export function enableBuildaPreview({ Cesium, viewer, beforeFocus }) {
  const panel = document.getElementById('buildaPreview');
  const input = document.getElementById('buildaFile');
  const focus = document.getElementById('buildaFocus');
  const clear = document.getElementById('buildaClear');
  const status = document.getElementById('buildaStatus');
  const sources = document.getElementById('buildaSources');
  let layer;

  function remove() {
    if (layer) viewer.dataSources.remove(layer, true);
    layer = undefined;
    focus.disabled = true;
    clear.disabled = true;
    sources.replaceChildren();
    viewer.scene.requestRender();
  }

  panel.hidden = false;
  clear.onclick = () => {
    remove();
    status.textContent = 'Tessera rimossa.';
  };

  input.onchange = async () => {
    const file = input.files[0];
    if (!file) return;
    input.disabled = true;
    clear.disabled = true;
    focus.disabled = true;
    panel.setAttribute('aria-busy', 'true');
    try {
      if (file.size > MAX_TILE_BYTES) throw new Error('Il file Builda supera 8 MiB.');
      let decoded;
      try {
        decoded = JSON.parse(await file.text());
      } catch {
        throw new Error('Il file Builda non contiene JSON valido.');
      }
      const tile = readBuildaTile(decoded);
      if (!tile.buildings.length) throw new Error('La tessera Builda non contiene edifici.');
      const nextLayer = makeBuildaDataSource(Cesium, tile);
      const citations = new Set();
      const addSource = ({ id, version, license }) => citations.add(id + ' · ' + version + ' · ' + license);
      let inferred = 0;
      for (const building of tile.buildings) {
        addSource(building.footprintSource);
        if (building.heightKind === 'measured') addSource(building.heightSource);
        else inferred++;
      }
      const lines = [...citations].map(citation => {
        const item = document.createElement('li');
        item.textContent = citation;
        return item;
      });
      await viewer.dataSources.add(nextLayer);
      remove();
      layer = nextLayer;
      sources.replaceChildren(...lines);
      status.textContent = tile.tileId + ' · ' + tile.buildings.length + ' edifici · ' +
        inferred + ' altezze sintetiche.';
      viewer.scene.requestRender();
    } catch (error) {
      status.textContent = error instanceof Error ? error.message : 'Impossibile aprire la tessera Builda.';
    } finally {
      input.value = '';
      input.disabled = false;
      clear.disabled = !layer;
      focus.disabled = !layer;
      panel.removeAttribute('aria-busy');
    }
  };

  focus.onclick = async () => {
    if (!layer) return;
    const target = layer;
    focus.disabled = true;
    try {
      beforeFocus();
      const reached = await viewer.flyTo(target);
      if (!reached && layer === target && !input.disabled) {
        status.textContent = 'Inquadratura della tessera annullata.';
      }
    } catch {
      if (layer === target && !input.disabled) status.textContent = 'Inquadratura della tessera non disponibile.';
    } finally {
      if (layer === target && !input.disabled) focus.disabled = false;
    }
  };
}
