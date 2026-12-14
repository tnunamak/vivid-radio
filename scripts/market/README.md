# Predict historical favorites from sound

Run from an empty scratch directory, replacing REPO with the checkout path.

```sh
curl -fLO https://os.unil.cloud.switch.ch/fma/fma_metadata.zip
echo 'f0df49ffe5f2a6008d7dc83c6915b31835dfe733  fma_metadata.zip' | sha1sum -c -
unzip fma_metadata.zip fma_metadata/tracks.csv fma_metadata/features.csv
OPENBLAS_NUM_THREADS=2 OMP_NUM_THREADS=2 uv run --python 3.12 --with numpy==2.5.5 --with pandas==3.1.2 --with scikit-learn==1.10.0 REPO/scripts/market/run.py
```

Open Favorites.html offline. The JSON includes every eligible test decision.
The signed margin is a model score difference, not a probability. Positive favors A.

Source: Defferrard, Benzi, Vandergheynst and Bresson, [FMA: A Dataset for Music Analysis](https://github.com/mdeff/fma), ISMIR 2017. Metadata under [CC BY 4.0](https://creativecommons.org/licenses/by/4.0/). This analysis filters and pairs tracks and fits new models. No audio downloads.

The model uses 224 precomputed timbre and spectral statistics. Scale on training tracks only, clip extreme values and fit logistic regression on pair differences without an intercept. Every training album has equal total weight. Exclude multi-artist albums, duplicate feature rows, artist names crossing splits, missing track numbers, clips outside 60–480 seconds, fewer than 100 plays and ties in favorite count. Retain same-album pairs whose play counts differ by at most a factor of 1.25. The estimate averages over pairs within albums, then albums within artists, then artists. Percentile intervals use 3,000 artist resamples of fixed-model test results. The incremental effect is paired within the same resamples.

This is an exploratory historical benchmark. Favorites are sparse, plays can be caused by appeal and playlist placement, and tracks often have different audiences. FMA is not a representative sample of current commercial music. The result cannot be treated as a quality score for generated tracks. Repeat on different data before deploying a selector.
