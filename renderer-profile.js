"use strict";

// Pure, advisory identification of an audio.generate renderer from a live
// gateway models catalog ({ data: [...] }). No network, no caching: every
// call re-reads the catalog it is given, and any bad, missing, or ambiguous
// evidence yields undefined rather than a guess.

const SAFE_FIELD = /^[A-Za-z0-9._:\/-]+$/;

function isRecord(value) {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

function isSafeField(value) {
  return (
    typeof value === "string" &&
    value.length >= 1 &&
    value.length <= 160 &&
    SAFE_FIELD.test(value)
  );
}

// Exactly one catalog entry may carry a given id; duplicates (even identical
// ones, or a plain entry beside a workflow/alias entry) are ambiguous.
function uniqueEntry(entries, id) {
  let found;
  for (const entry of entries) {
    if (!isRecord(entry)) return undefined;
    if (entry.id === id) {
      if (found !== undefined) return undefined;
      found = entry;
    }
  }
  return found;
}

function profile(requested, target) {
  if (!isRecord(target)) return undefined;
  // The target must be a workflow entry, not another alias (no chains),
  // for exactly the audio.generate intent.
  if (target.azizam_workflow !== true || target.azizam_alias === true) {
    return undefined;
  }
  if (target.azizam_intent !== "audio.generate") return undefined;
  const resolved = target.id;
  const workflow = target.azizam_workflow_id;
  const backend = target.azizam_backend;
  const version = target.azizam_manifest_version;
  if (
    !isSafeField(resolved) ||
    !isSafeField(workflow) ||
    !isSafeField(backend) ||
    !isSafeField(version)
  ) {
    return undefined;
  }
  // Fresh object with only these fields: arbitrary extra catalog attributes
  // are never copied through.
  return { requested, resolved, workflow, backend, version };
}

function identifyRenderer(model, catalog) {
  try {
    if (!isSafeField(model)) return undefined;
    if (!isRecord(catalog) || !Array.isArray(catalog.data)) return undefined;
    const entries = catalog.data;

    const entry = uniqueEntry(entries, model);
    if (entry === undefined) return undefined;

    const isWorkflow = entry.azizam_workflow === true;
    const isAlias = entry.azizam_alias === true;
    if (isWorkflow === isAlias) return undefined; // neither, or both: ambiguous

    if (isWorkflow) return profile(model, entry);

    // One hop only, and only through the audio_generate mapping.
    const resolvesTo = entry.azizam_resolves_to;
    if (!isRecord(resolvesTo)) return undefined;
    const targetId = resolvesTo.audio_generate;
    if (!isSafeField(targetId)) return undefined;
    const target = uniqueEntry(entries, targetId);
    if (target === undefined) return undefined;
    return profile(model, target);
  } catch {
    return undefined;
  }
}

module.exports = { identifyRenderer };
