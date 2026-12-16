"""Index playlist identities. Never infer recording attributes from a title."""
import json
from pathlib import Path

DATA = Path(__file__).resolve().parent.parent / "data"


def build(taste):
    songs, seen = [], set()
    for playlist in [*taste["playlists"], {"title": "Liked Songs", "songs": taste["likedSongs"]}]:
        for song in playlist["songs"]:
            title, artist = song["title"], song["artist"]
            identity = title.casefold(), artist.casefold()
            if identity in seen:
                continue
            seen.add(identity)
            # Listener-confirmed. Never restore the old generated tag list.
            tags = ["vocals"] if identity == ("fairy godmother", "thủy") else []
            songs.append(dict(title=title, artist=artist, source=playlist["title"], tags=tags))
    buckets = {}
    for i, song in enumerate(songs):
        for tag in song["tags"]:
            buckets.setdefault(tag, []).append(i)
    return {"songs": songs, "buckets": buckets}


if __name__ == "__main__":
    index = build(json.loads((DATA / "taste.json").read_text()))
    (DATA / "style-index.json").write_text(json.dumps(index, indent=1, ensure_ascii=False) + "\n")
