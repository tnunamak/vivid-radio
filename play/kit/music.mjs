// Whether music is playing already where this game is shown. The page around a game says so. A game with music of
// its own then leaves that out, and keeps the sounds that answer somebody's hand and tell what happens.
export const musicAlready = () => { try { return parent !== self && parent.music === true; } catch { return false; } }; // Somebody else's page says nothing.
