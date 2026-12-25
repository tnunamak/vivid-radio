---- MODULE Line ----
\* The requests that wait for a song (server.js: nextTuning, refused) and the question whether
\* the service is away (maintenance.js: failed, closed). "bad" requests are always refused,
\* "good" ones only while the service is down. The station cannot see which is which.
\* While nobody waits it makes songs of its own, so an empty line is not modelled.
EXTENDS Naturals, Sequences, FiniteSets
CONSTANT Bug
VARIABLE s
Names == {"g1", "b1", "b2"}
Bad == {"b1", "b2"}
Tries == 4       \* a request is given up after this many failures while the service answered
MaxFlips == 3
Range(q) == {q[i] : i \in 1..Len(q)}
Init == s = [up |-> TRUE, flips |-> 0, line |-> <<>>, coming |-> Names,
  end |-> [r \in Names |-> "none"], tries |-> [r \in Names |-> 0],
  pc |-> "free", now |-> "", away |-> FALSE, chance |-> FALSE]
\* A listener asks. New requests go to the end.
Ask(r) == /\ r \in s.coming
  /\ s' = [s EXCEPT !.coming = @ \ {r}, !.line = Append(@, r)]
Flip == /\ s.flips < MaxFlips /\ s' = [s EXCEPT !.up = ~@, !.flips = @ + 1]
\* While the service is thought away, the small question goes first. If it fails, one song may
\* try as well, and nothing is counted against it.
Again == /\ s.pc = "free" /\ s.away /\ Bug # "request"
  /\ s' = [s EXCEPT !.away = ~s.up, !.chance = ~s.up]
Take == /\ s.pc = "free" /\ s.line # <<>> /\ (~s.away \/ s.chance \/ Bug = "request")
  /\ s' = [s EXCEPT !.pc = "making", !.now = Head(s.line)]
Out(q, r) == SelectSeq(q, LAMBDA x : x # r)
Make == /\ s.pc = "making" /\ s.up /\ s.now \notin Bad
  /\ s' = [s EXCEPT !.pc = "free", !.line = Out(@, s.now), !.end[s.now] = "made", !.away = FALSE, !.chance = FALSE]
Fail == /\ s.pc = "making" /\ (~s.up \/ s.now \in Bad)
  /\ s' = [s EXCEPT !.pc = "looking"]
\* After a failure the small question decides whose fault it was. The service may have
\* come back or gone in between, so one wrong count is possible each time it changes.
Look == /\ s.pc = "looking"
  /\ LET r == s.now
         n == s.tries[r] + 1
         counted == IF Bug = "request" THEN FALSE ELSE IF Bug = "nolook" THEN TRUE ELSE s.up /\ ~s.away
     IN s' = IF ~counted THEN [s EXCEPT !.pc = "free", !.away = TRUE, !.chance = FALSE]
        ELSE IF n = Tries /\ Bug # "nocount"
          THEN [s EXCEPT !.pc = "free", !.tries[r] = n, !.line = Out(@, r), !.end[r] = "told"]
        ELSE [s EXCEPT !.pc = "free", !.tries[r] = IF Bug = "nocount" THEN 0 ELSE n,
          !.line = IF n % 2 = 0 THEN Append(Out(@, r), r) ELSE @]
Studio == Again \/ Take \/ Make \/ Fail \/ Look
Next == Studio \/ Flip \/ \E r \in Names : Ask(r)
Spec == Init /\ [][Next]_s /\ WF_s(Studio)
TypeOK == s.pc \in {"free","making","looking"} /\ Len(s.line) <= Cardinality(Names)
\* No request disappears: it is still coming, waiting, made or told.
NothingLost == \A r \in Names : s.end[r] = "none" => r \in s.coming \cup Range(s.line)
\* An outage does not count against a request. Only a change in the middle of a failure can.
OutageIsNotTheirs == \A r \in Names \ Bad : s.tries[r] <= (s.flips + 1) \div 2 /\ s.end[r] # "told"
\* As long as the service works in the end, every waiting request is made or told it failed.
Answered == \A r \in Names : (r \in Range(s.line) /\ <>[](s.up)) ~> (s.end[r] # "none")
====
