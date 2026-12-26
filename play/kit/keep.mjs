// The small answers this phone remembers between visits.
const at = name => { const text = localStorage.getItem("lab:" + name); return text === null ? undefined : JSON.parse(text) ?? undefined; };
export const keep = {
  look: at, // Throws when the phone cannot be read, for whoever must not take that for an answer.
  get(name) { try { return at(name); } catch { return undefined; } },
  // Whether the phone took it.
  set(name, value) { try { localStorage.setItem("lab:" + name, JSON.stringify(value)); return true; } catch { return false; /* Private windows forget. */ } },
  // Text behind a mark is nothing to get, and nothing to a page of the version before. Only who asks for it finds it.
  hide(name, text) { try { localStorage.setItem("lab:" + name, "~" + text); return true; } catch { return false; } },
  hidden(name) { try { const text = localStorage.getItem("lab:" + name); return text?.[0] === "~" ? text.slice(1) : undefined; } catch { return undefined; } },
};
