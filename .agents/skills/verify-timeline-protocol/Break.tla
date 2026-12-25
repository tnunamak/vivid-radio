---- MODULE Break ----
\* The switch in maintenance.js: two copies of the station on one disk (every deploy has
\* them), two callers, a lease that ends by itself, a crash, and requests that outlive the
\* copy that sent them. Each copy checks the switch, leaves its record, checks again and
\* only then works. "told" holds the callers that were told clear under a live lease.
EXTENDS Naturals, FiniteSets
CONSTANT Bug
VARIABLE s
Copies == {"old", "new"}
Callers == {"A", "B"}
None == "none"
MaxNow == 5
Limit == 1       \* how long the gateway may still work on a request nobody waits for
Live == s.owner # None /\ s.now < s.until
Init == s = [now |-> 0, owner |-> None, until |-> 0,
  pc |-> [c \in Copies |-> "idle"],          \* idle, looked, marked, working, dead
  mark |-> [c \in Copies |-> 0],             \* the record on the disk counts until this time
  orphan |-> [c \in Copies |-> 0],           \* the gateway may work for this copy until then
  told |-> {}]
On(k) == /\ (~Live \/ s.owner = k \/ Bug = "steal") /\ s.now < MaxNow
  /\ \E t \in (s.now+1)..MaxNow : s' = [s EXCEPT !.owner = k, !.until = t,
       !.told = IF Live THEN @ ELSE {}]
Off(k) == /\ Live /\ s.owner = k /\ s' = [s EXCEPT !.owner = None, !.told = {}]
\* A copy takes its record away only when nothing it sent can still be running.
Unmarked(c) == IF s.orphan[c] > s.now /\ Bug # "forget" THEN s.mark[c] ELSE 0
\* While a copy lives and works its heartbeat keeps the record ahead of the clock.
Recorded(c) == s.mark[c] > s.now
Look(c) == /\ s.pc[c] = "idle" /\ ~Live /\ s' = [s EXCEPT !.pc[c] = "looked"]
Mark(c) == /\ s.pc[c] = "looked"
  /\ s' = [s EXCEPT !.pc[c] = "marked", !.mark[c] = IF Bug = "norecord" THEN 0 ELSE s.now + Limit + 1]
\* The switch may turn between the first look and the record. That is why there is a second look.
Work(c) == /\ s.pc[c] = "marked"
  /\ s' = IF Live /\ Bug # "onelook" THEN [s EXCEPT !.pc[c] = "idle", !.mark[c] = Unmarked(c)]
          ELSE [s EXCEPT !.pc[c] = "working"]
Finish(c) == /\ s.pc[c] = "working" /\ s' = [s EXCEPT !.pc[c] = "idle", !.mark[c] = Unmarked(c)]
\* A retune, a timeout or a crash leaves the gateway working with nobody listening.
Abandon(c) == /\ s.pc[c] = "working"
  /\ \E next \in {"idle", "dead"} : s' = [s EXCEPT !.pc[c] = next, !.orphan[c] = s.now + Limit,
       !.mark[c] = IF Bug = "forget" THEN 0 ELSE @]
Restart(c) == /\ s.pc[c] = "dead" /\ s' = [s EXCEPT !.pc[c] = "idle"]
\* A status answer reads only what is on the disk.
Tell(k) == /\ Live /\ s.owner = k /\ \A c \in Copies : ~Recorded(c)
  /\ s' = [s EXCEPT !.told = {k}]
Tick == /\ s.now < MaxNow
  /\ s' = [s EXCEPT !.now = @+1, !.told = IF s.now + 1 < s.until THEN @ ELSE {},
       !.mark = [c \in Copies |-> IF s.pc[c] \in {"marked","working"} /\ s.mark[c] > 0 THEN s.now + 1 + Limit + 1 ELSE s.mark[c]]]
Next == Tick \/ (\E k \in Callers : On(k) \/ Off(k) \/ Tell(k))
  \/ (\E c \in Copies : Look(c) \/ Mark(c) \/ Work(c) \/ Finish(c) \/ Abandon(c) \/ Restart(c))
TypeOK == s.now \in 0..MaxNow /\ s.pc \in [Copies -> {"idle","looked","marked","working","dead"}]
\* Clear means clear, until the lease ends or its holder turns it off.
ClearIsTrue == s.told # {} => \A c \in Copies : s.pc[c] # "working" /\ s.orphan[c] <= s.now
OnlyTheHolderIsTold == s.told \subseteq (IF Live THEN {s.owner} ELSE {})
EndsByItself == s.now >= s.until => ~Live
====
