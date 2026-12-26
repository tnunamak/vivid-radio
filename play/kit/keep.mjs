// The small answers this phone remembers between visits.
const at = name => { const text = localStorage.getItem("lab:" + name); return text === null ? undefined : JSON.parse(text) ?? undefined; };
export const keep = {
  look: at, // Throws when the phone cannot be read, for whoever must not take that for an answer.
  get(name) { try { return at(name); } catch { return undefined; } },
  set(name, value) { try { localStorage.setItem("lab:" + name, JSON.stringify(value)); } catch { /* Private windows forget. */ } },
};
