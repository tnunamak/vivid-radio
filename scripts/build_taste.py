#!/usr/bin/env python3
"""Build data/taste.json from the vana YouTube export.

Reads ~/.vana/results/youtube.json (collected by the vana connect
YouTube connector) and writes a compact taste profile used by the
radio station: playlists with their songs, liked songs, and
subscription channels.

Usage: python3 scripts/build_taste.py [path-to-youtube.json]
"""
import json
import sys
from pathlib import Path

DEFAULT_SRC = Path.home() / ".vana" / "results" / "youtube.json"
OUT = Path(__file__).resolve().parent.parent / "data" / "taste.json"


def clean_title(t: str) -> str:
    """Strip youtube noise from titles: (Official Video) [4K], etc."""
    t = t.strip()
    for noise in ("(Official Video)", "(Official Audio)", "(Official Music Video)",
                  "(Lyrics)", "(Lyric Video)", "(HQ)", "[4K]", "[HQ]", "[Official Video]"):
        t = t.replace(noise, "")
    return " ".join(t.split())


def main():
    src = Path(sys.argv[1]) if len(sys.argv) > 1 else DEFAULT_SRC
    d = json.loads(src.read_text())

    # Playlists: metadata list + per-playlist items (same order).
    meta = d.get("youtube.playlists", {}).get("playlists", [])
    items = d.get("youtube.playlistItems", {}).get("playlists", [])
    playlists = []
    for i, m in enumerate(meta):
        songs = []
        if i < len(items) and isinstance(items[i], dict):
            for v in items[i].get("items", []):
                title = clean_title(v.get("videoTitle", ""))
                artist = v.get("channelTitle", "")
                if title:
                    songs.append({"title": title, "artist": artist})
        playlists.append({
            "title": m.get("title"),
            "url": m.get("url"),
            "videoCount": m.get("videoCount"),
            "songs": songs,
        })

    liked = [
        {"title": clean_title(v.get("videoTitle", "")), "artist": v.get("channelTitle", "")}
        for v in d.get("youtube.likes", {}).get("likedVideos", [])
        if v.get("videoTitle")
    ]

    subs = [
        s.get("channelTitle")
        for s in d.get("youtube.subscriptions", {}).get("subscriptions", [])
        if s.get("channelTitle")
    ]

    out = {
        "generatedAt": d.get("timestamp"),
        "source": str(src),
        "profile": d.get("youtube.profile", {}),
        "playlists": playlists,
        "likedSongs": liked,
        "subscriptions": subs,
    }
    OUT.write_text(json.dumps(out, indent=1, ensure_ascii=False) + "\n")
    n = sum(len(p["songs"]) for p in playlists)
    print(f"wrote {OUT}: {len(playlists)} playlists, {n} playlist songs, {len(liked)} liked, {len(subs)} subs")


if __name__ == "__main__":
    main()