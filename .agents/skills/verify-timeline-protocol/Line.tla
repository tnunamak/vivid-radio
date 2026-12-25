---- MODULE Line ----
\* The line of requests in line.js. "b" requests can never be made, "g" ones only fail while
\* the studio is down, fully or for real songs alone. The station cannot see which is which.
\* A song of the station's own ("free") takes a turn when everybody waiting has failed twice.
\* The only proof that the studio works is a finished song.
EXTENDS Naturals, Sequences, FiniteSets
CONSTANTS Bug, Names
VARIABLE s
Bad == Names \cap {"b1", "b2"}
All == Names \cup {"free"}
Counts == 4      \* a request ends after this many failures that count
MaxFlips == 3
MaxRestarts == 1
Range(q) == {q[i] : i \in 1..Len(q)}
Out(q, r) == SelectSeq(q, LAMBDA x : x # r)
Init == s = [up |-> TRUE, flips |-> 0, restarts |-> 0, order |-> <<"free">>, coming |-> Names,
  end |-> [r \in Names |-> "none"], counts |-> [r \in Names |-> 0],
  fails |-> [r \in All |-> 0],         \* since the last finished song
  proof |-> [r \in All |-> FALSE],     \* a song was finished since this one failed last
  now |-> "nobody"]
Waiting == Range(s.order) \ {"free"}
First(P(_)) == LET q == SelectSeq(s.order, P) IN IF q = <<>> THEN "nobody" ELSE Head(q)
Turn == LET untried == First(LAMBDA r : r # "free" /\ s.fails[r] = 0)
            once == First(LAMBDA r : r # "free" /\ s.fails[r] < 2)
        IN IF Bug = "stays" THEN First(LAMBDA r : r # "free")
           ELSE IF untried # "nobody" THEN untried ELSE IF once # "nobody" THEN once
           ELSE IF Bug = "nofree" THEN First(LAMBDA r : r # "free") ELSE Head(s.order)
Ask(r) == r \in s.coming /\ s' = [s EXCEPT !.coming = @ \ {r}, !.order = Append(@, r)]
Flip == s.flips < MaxFlips /\ s' = [s EXCEPT !.up = ~@, !.flips = @ + 1]
Take == s.now = "nobody" /\ Waiting # {} /\ s' = [s EXCEPT !.now = Turn]
Make == /\ s.now # "nobody" /\ s.up /\ s.now \notin Bad
  /\ s' = [s EXCEPT !.now = "nobody", !.fails = [r \in All |-> 0],
       !.proof = [r \in All |-> s.proof[r] \/ s.fails[r] > 0],
       !.order = IF s.now = "free" THEN @ ELSE Out(@, s.now),
       !.end = [r \in Names |-> IF r = s.now THEN "made" ELSE @[r]]]
Fail == /\ s.now # "nobody" /\ (~s.up \/ s.now \in Bad)
  /\ LET r == s.now
         n == IF r = "free" THEN 0 ELSE s.counts[r] + (IF s.proof[r] \/ Bug = "countall" THEN 1 ELSE 0)
         moved == IF Bug = "stays" THEN s.order ELSE Append(Out(s.order, r), r)
     IN s' = IF r = "free" THEN [s EXCEPT !.now = "nobody", !.order = moved, !.fails[r] = 1]
        ELSE IF n >= Counts THEN [s EXCEPT !.now = "nobody", !.order = Out(@, r), !.end[r] = "told", !.counts[r] = n]
        ELSE [s EXCEPT !.now = "nobody", !.order = moved, !.counts[r] = n, !.proof[r] = FALSE,
               !.fails[r] = IF @ = 2 THEN 2 ELSE @ + 1]
\* The requests are on the disk. Which song was being made, and free play's place, are not.
Restart == /\ s.restarts < MaxRestarts
  /\ s' = [s EXCEPT !.restarts = @ + 1, !.now = "nobody", !.order = <<"free">> \o Out(@, "free"), !.fails["free"] = 0]
Studio == Take \/ Make \/ Fail
Next == Studio \/ Flip \/ Restart \/ \E r \in Names : Ask(r)
Spec == Init /\ [][Next]_s /\ WF_s(Studio)
\* No request disappears: it is still coming, waiting, made or told.
NothingLost == \A r \in Names : s.end[r] = "none" => r \in s.coming \cup Waiting
\* A studio that is down for every song, for however long, ends no request. Only coming back
\* and going away again can count, once each time.
OutageIsNotTheirs == \A r \in Names \ Bad : s.counts[r] <= (s.flips + 1) \div 2 /\ s.end[r] # "told"
\* As long as the studio works in the end, every waiting request is made or told it failed.
Answered == \A r \in Names : (r \in Waiting /\ <>[](s.up)) ~> (s.end[r] # "none")
====
