#!/bin/bash
# Resume only missing votes. A failed control never causes a new ballot.
set -eu
umask 077
root=runtime/writer
python="$root/env/bin/python"
review=scripts/writer/workshop_review.py
exec 9>"$root/review.lock"
flock -n 9 || exit 1
while systemctl --user is-active --quiet jam-workshop-readers; do sleep 20; done
failed=0
for study in workshop-01 selected-01 workshop-02 topline-01; do
    dest="$root/$study"
    if [[ $study == topline-01 && ! -d "$dest/review" ]]; then
        while systemctl --user is-active --quiet jam-topline-resume; do sleep 30; done
        "$python" -B "$review" "$root/workshop-02" --against "$dest"
    fi
    for n in 1 2; do
        "$python" -B scripts/writer/local_reader.py "$root" "$dest/review" "$n" || failed=1
    done
    echo "$study"
    "$python" -B "$review" "$dest" "$dest/review/votes1.json" "$dest/review/votes2.json" || failed=1
done
exit "$failed"
