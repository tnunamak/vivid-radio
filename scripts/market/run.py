"""Predict differences in observed FMA favorites, using only within-release comparisons."""

import json
from pathlib import Path
import numpy as np
import pandas as pd
from sklearn.linear_model import LogisticRegression
from sklearn.preprocessing import StandardScaler


def load(root):
    df = pd.read_csv(root / "tracks.csv", header=[0, 1], index_col=0, low_memory=False)
    t = df.track[
        ["favorites", "listens", "number", "duration", "genre_top", "title"]
    ].copy()
    t["artist"] = df.artist.id
    t["name"] = df.artist["name"]
    t["album"] = df.album.id
    t["split"] = df.set.split
    x = pd.read_csv(
        root / "features.csv", header=[0, 1, 2], index_col=0, dtype="float32"
    )
    x.columns = ["/".join(c) for c in x.columns]
    return t, x.loc[:, ~x.columns.str.startswith(("chroma", "tonnetz"))]


def pairs(t, x):
    assert x.index.is_unique and t.index.is_unique and set(x.index) == set(t.index)
    assert t.groupby("artist").split.nunique().max() == 1
    # Exclude compilations, duplicate descriptors and exact artist names spanning splits.
    keep = (
        (t.album > 0)
        & (t.artist > 0)
        & (t.groupby("album").artist.transform("nunique") == 1)
    )
    keep &= t.groupby(t.name.str.strip().str.casefold()).split.transform("nunique") == 1
    keep &= (t.listens >= 100) & t.duration.between(60, 480) & (t.number > 0)
    keep &= ~x.duplicated(keep=False).reindex(t.index) & np.isfinite(
        x.reindex(t.index)
    ).all(axis=1)
    rows = []
    for _, g in t[keep].groupby("album"):
        ids = g.index.to_numpy()
        a, b = np.triu_indices(len(ids), 1)
        rows.extend(zip(ids[a], ids[b]))
    a, b = np.asarray(rows).T
    l = t.loc[a]
    r = t.loc[b]
    ratio = l.listens.to_numpy() / r.listens.to_numpy()
    gap = l.favorites.to_numpy() - r.favorites.to_numpy()
    ok = (ratio >= 0.8) & (ratio <= 1.25) & (gap != 0)
    return pd.DataFrame(
        dict(
            a=a,
            b=b,
            ratio=ratio,
            gap=gap,
            album=l.album.to_numpy(),
            artist=l.artist.to_numpy(),
            split=l.split.to_numpy(),
            genre=l.genre_top.fillna("Unclassified").to_numpy(),
        )
    )[ok].reset_index(drop=True)


def run(t, x):
    p = pairs(t, x)
    train = p.split.eq("training").to_numpy()
    ids = np.unique(p.loc[train, ["a", "b"]])
    assert not set(ids) & set(np.unique(p.loc[~train, ["a", "b"]]))
    y = np.sign(p.gap.to_numpy())
    weight = 1 / p.groupby("album").a.transform("size").to_numpy()

    def differences(src):
        scaler = StandardScaler().fit(src.loc[ids])

        def encode(v):
            return np.clip(scaler.transform(v), -5, 5)

        return encode(src.loc[p.a]) - encode(src.loc[p.b]), encode

    audio, _ = differences(x)
    meta, _ = differences(np.log(t[["listens", "duration", "number"]].clip(lower=1)))

    def fit(v):
        return LogisticRegression(alpha=10, fit_intercept=False, max_iter=500).fit(
            v[train], y[train], sample_weight=weight[train]
        )

    model = fit(audio)
    both = np.column_stack((meta, audio))
    preds = {
        "audio": model.decision_function(audio),
        "morePlays": p.ratio.to_numpy() - 1,
        "earlier": -meta[:, 2],
        "metadata": fit(meta).decision_function(meta),
        "combined": fit(both).decision_function(both),
    }

    def summary(mask):
        q = p[mask].copy()
        if not len(q):
            return None
        for name, v in preds.items():
            q[name] = 0.5 + 0.5 * np.sign(v[mask]) * y[mask]
        # Collapse all overlapping comparisons first, then resample independent artists.
        artists = (
            q.groupby(["artist", "album"])[list(preds)].mean().groupby("artist").mean()
        )
        artists["added"] = artists.combined - artists.metadata
        rng = np.random.default_rng(17)
        samples = rng.integers(0, len(artists), size=(3000, len(artists)))
        means = artists.to_numpy()[samples].mean(axis=1)
        return dict(
            pairs=len(q),
            albums=q.album.nunique(),
            artists=len(artists),
            metrics={
                name: [
                    round(float(v), 4)
                    for v in [
                        artists[name].mean(),
                        *np.quantile(means[:, i], [0.025, 0.975]),
                    ]
                ]
                for i, name in enumerate(artists)
            },
        )

    hold = p.split.eq("test").to_numpy()
    result = {
        "source": "FMA, Defferrard et al., ISMIR 2017, https://github.com/mdeff/fma",
        "catalog": len(t),
        "features": x.shape[1],
        "trainingArtists": p[train].artist.nunique(),
        "trainingAlbums": p[train].album.nunique(),
        "trainingPairs": int(train.sum()),
        "validation": summary(p.split.eq("validation").to_numpy()),
        "test": summary(hold),
        "closeExposure": summary(
            hold & (np.abs(np.log(p.ratio.to_numpy())) <= np.log(1.1))
        ),
        "strongerGap": summary(hold & (p.gap.abs().to_numpy() >= 3)),
    }
    bygenre = {}
    for genre, g in p[hold].groupby("genre"):
        if g.artist.nunique() >= 30:
            bygenre[genre] = summary(hold & p.genre.eq(genre).to_numpy())
    result["genres"] = bygenre
    # Real out-of-sample decisions. No names or metadata enter the audio model.
    records = []
    for i, row in p[hold].iterrows():

        def track(k):
            z = t.loc[k]
            return dict(
                id=int(k),
                title=str(z.title),
                plays=int(z.listens),
                favorites=int(z.favorites),
                position=int(z.number),
            )

        records.append(
            dict(
                artist=str(t.loc[row.a, "name"]),
                album=int(row.album),
                genre=row.genre,
                a=track(row.a),
                b=track(row.b),
                margin=round(float(preds["audio"][i]), 5),
            )
        )
    result["examples"] = records
    return result


if __name__ == "__main__":
    result = run(*load(Path("fma_metadata")))
    Path("result.json").write_text(
        json.dumps(result, ensure_ascii=False, allow_nan=False)
    )
    template = Path(__file__).with_name("demo.html").read_text()
    data = json.dumps(result, ensure_ascii=False, allow_nan=False).replace(
        "<", r"\u003c"
    )
    Path("Favorites.html").write_text(template.replace("/*DATA*/", data))
