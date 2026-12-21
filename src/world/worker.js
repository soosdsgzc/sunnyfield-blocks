import { splitLayers } from "./visibility.js";
import { generateChunk, interior } from "./terrain.js";
import { meshChunk } from "./mesher.js";
self.onmessage = ({ data: job }) => {
  try {
    const start = performance.now(),
      remesh = job.kind === "remesh";
    const padded = remesh
      ? job.padded
      : generateChunk(
          job.cx,
          job.cz,
          job.seed,
          job.edits,
          job.mapType,
          job.generationVersion,
        );
    const mesh = meshChunk(
      padded,
      job.cx,
      job.cz,
      undefined,
      job.tints || padded.tints,
      job.distant,
    );
    if (job.generationVersion >= 3) splitLayers(mesh, padded);
    const result = {
      ...mesh,
      key: job.key,
      rev: job.rev,
      epoch: job.epoch,
      ms: performance.now() - start,
    };
    const transfers = [];
    if (!remesh) {
      result.data = interior(padded);
      result.padded = padded;
      if (padded.tints) {
        result.tints = padded.tints;
        transfers.push(padded.tints.buffer);
      }
      result.features = padded.features;
      if (job.needSites) result.sites = padded.sites;
      result.entities = padded.entities;
      transfers.push(result.data.buffer, padded.buffer);
    }
    for (const layer of mesh.layers)
      for (const v of Object.values(layer)) transfers.push(v.buffer);
    self.postMessage(result, transfers);
  } catch (error) {
    self.postMessage({
      error: String(error),
      key: job.key,
      epoch: job.epoch,
      rev: job.rev,
    });
  }
};
