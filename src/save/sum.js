// Detect accidental corruption, including a valid-looking edit with a changed ID.
export function checksum(value) {
  const json = JSON.stringify(value);
  let hash = 2166136261;
  for (let i = 0; i < json.length; i++)
    hash = Math.imul(hash ^ json.charCodeAt(i), 16777619);
  return hash >>> 0;
}
