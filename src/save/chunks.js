import { CHUNK } from "../data/constants.js";
export function splitEdits(edits = []) {
  const grouped = new Map();
  for (const edit of edits) {
    const key = `${Math.floor(edit[0] / CHUNK)},${Math.floor(edit[2] / CHUNK)}`;
    if (!grouped.has(key)) grouped.set(key, []);
    grouped.get(key).push(edit);
  }
  return grouped;
}
export function changedChunks(edits, previous = new Map()) {
  const groups = splitEdits(edits),
    signatures = new Map(),
    changes = [];
  for (const [key, values] of groups) {
    const json = JSON.stringify(values);
    signatures.set(key, json);
    if (previous.get(key) !== json) changes.push({ key, values, json });
  }
  return {
    groups,
    signatures,
    changes,
    removed: [...previous.keys()].filter((k) => !groups.has(k)),
  };
}
