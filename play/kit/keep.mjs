// The small answers this phone remembers between visits. disk is where they lie, a localStorage.
export function keepIn(disk) {
  const at = name => { const text = disk().getItem("lab:" + name); return text === null ? undefined : JSON.parse(text) ?? undefined; };
  return {
    look: at, // Throws when the phone cannot be read, for whoever must not take that for an answer.
    get(name) { try { return at(name); } catch { return undefined; } },
    // Whether the phone took it.
    set(name, value) { try { disk().setItem("lab:" + name, JSON.stringify(value)); return true; } catch { return false; /* Private windows forget. */ } },
    // Text behind a mark is nothing to get, and nothing to a page of the version before. Only who asks for it finds it.
    hide(name, text) { try { disk().setItem("lab:" + name, "~" + text); return true; } catch { return false; } },
    hidden(name) { try { const text = disk().getItem("lab:" + name); return text?.[0] === "~" ? text.slice(1) : undefined; } catch { return undefined; } },
    // The last thing to try on a full phone: the marks of what may be told (shelf.mjs) give way to what
    // somebody has won or put aside. Every number is still seen, and only not told. Whether it made room.
    yield() { try { if (disk().getItem("lab:told") === null) return false; disk().removeItem("lab:told"); return true; } catch { return false; } },
  };
}
export const keep = keepIn(() => localStorage);
