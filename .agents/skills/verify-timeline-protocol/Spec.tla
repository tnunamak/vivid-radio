---- MODULE Spec ----
EXTENDS Naturals, Sequences, FiniteSets
CONSTANTS Scenario, Bug
VARIABLE s
Tracks == {"A", "B", "C", "D"}
Workers == {"1", "2"}
Empty == "none"
Phases == {"idle", "render", "published", "backoff"}
Target == 2
HistoryLimit == 1
MaxNow == 4
PresenceWindow == 2
Age(id) == CASE id = "A" -> 1 [] id = "B" -> 2 [] id = "C" -> 3 [] OTHER -> 4
Duration(id) == IF id = "B" THEN 2 ELSE 1
SeqSet(xs) == {xs[i] : i \in 1..Len(xs)}
Take(xs,n) == SubSeq(xs,1,n)
Drop(xs,n) == SubSeq(xs,n+1,Len(xs))
Rendering == {w \in Workers : s.phase[w] = "render"}
Reserved == {w \in Workers : s.phase[w] \in {"render","published"}}
Listening == s.now < s.presentUntil
Refs(cur,q,h) == (IF cur = Empty THEN {} ELSE {cur}) \cup SeqSet(q) \cup SeqSet(h)
Protected(s0) == Refs(s0.cur,s0.q,s0.h)
NewestMeta(ms) == CHOOSE id \in ms : \A x \in ms : Age(x) <= Age(id)
StaleMedia == [now |-> 0, presentUntil |-> 0, cur |-> Empty, start |-> 0,
  q |-> <<>>, h |-> <<>>, disk |-> {"A"}, meta |-> {"A","B"}, gen |-> FALSE,
  phase |-> [w \in Workers |-> "idle"], recovery |-> FALSE, clockOK |-> TRUE]
Seed(q, cur, h, p) == [now |-> 0, presentUntil |-> IF p THEN PresenceWindow ELSE 0, cur |-> cur, start |-> 0,
  q |-> q, h |-> h, disk |-> {"A","B","C"}, meta |-> {"A","B","C"}, gen |-> FALSE,
  phase |-> [w \in Workers |-> "idle"], recovery |-> FALSE, clockOK |-> TRUE]
Init ==
  IF Scenario = "refill" THEN s \in {StaleMedia, [StaleMedia EXCEPT !.cur="D"]}
  ELSE s \in {Seed(<<"B">>,"A",<<"B">>,TRUE),
              Seed(<<"B">>,"A",<<"A">>,TRUE),
              Seed(<<"B","C">>,"A",<<"C">>,TRUE),
              Seed(<<>>,"A",<<>>,TRUE),
              Seed(<<>>,Empty,<<>>,FALSE)}
Tick == /\ s.now < MaxNow /\ s' = [s EXCEPT !.now = @+1]
ShouldSwitch == Len(s.q)>0 /\ (s.cur=Empty \/ s.now-s.start>=Duration(s.cur))
Advance(kind) ==
  /\ kind # "timer" \/ Listening \/ Bug = "idle"
  /\ kind # "boot" \/ \A w \in Workers : s.phase[w]="idle"
  /\ LET change == ShouldSwitch
         expired == s.cur # Empty /\ s.now-s.start >= Duration(s.cur)
         cur == IF change THEN Head(s.q) ELSE s.cur
         q == IF change THEN Tail(s.q) ELSE s.q
         allHist == IF change /\ s.cur # Empty THEN <<s.cur>> \o s.h ELSE s.h
         hist == IF change /\ Len(allHist)>HistoryLimit THEN Take(allHist,HistoryLimit) ELSE allHist
         old == IF change /\ Len(allHist)>HistoryLimit THEN SeqSet(Drop(allHist,HistoryLimit)) ELSE {}
         deletable == IF Bug = "trim" THEN old ELSE old \ Protected([s EXCEPT !.cur=cur, !.q=q, !.h=hist])
         start == IF change THEN s.now ELSE IF expired /\ Len(s.q)=0
                  THEN s.now-(s.now-s.start)%Duration(s.cur) ELSE s.start
     IN s'=[s EXCEPT !.cur=cur, !.q=q, !.h=hist, !.disk=@ \ deletable, !.meta=@ \ deletable,
             !.start=start, !.presentUntil=IF kind="request" THEN s.now+PresenceWindow ELSE @,
             !.clockOK=@ /\ (kind # "timer" \/ Listening \/ (cur=s.cur /\ start=s.start /\ q=s.q))]
Recover ==
  /\ s.cur=Empty \/ s.cur \notin s.disk
  /\ LET eligible == IF Bug="repair-refill" THEN s.meta \cap s.disk ELSE s.meta
         best == IF eligible={} THEN Empty ELSE NewestMeta(eligible)
         chosen == IF Len(s.q)=0 /\ best \in s.disk THEN best ELSE Empty
     IN s'=[s EXCEPT !.cur=chosen,
             !.start=IF chosen=Empty THEN @ ELSE s.now, !.recovery=TRUE]
Start(w) ==
  /\ s.phase[w]="idle" /\ ~s.gen /\ Listening
  /\ Len(s.q) + (IF Bug="reservation" THEN 0 ELSE Cardinality(Reserved)) < Target
  /\ s'=[s EXCEPT !.phase[w]="render", !.gen=TRUE]
SkipBusy(w) ==
  /\ s.phase[w]="idle" /\ s.gen
  /\ s'=[s EXCEPT !.gen=FALSE]
Publish(w,id) ==
  /\ s.phase[w]="render" /\ id \in Tracks \ s.meta
  /\ s'=[s EXCEPT !.phase[w]="published", !.q=Append(@,id), !.disk=@ \cup {id}, !.meta=@ \cup {id}]
Release(w) ==
  /\ s.phase[w]="published"
  /\ s'=[s EXCEPT !.phase[w]="idle", !.gen=FALSE]
RejectRender(w) ==
  /\ s.phase[w]="render"
  /\ s'=[s EXCEPT !.phase[w]="backoff"]
EndBackoff(w) ==
  /\ s.phase[w]="backoff"
  /\ s'=[s EXCEPT !.phase[w]="idle", !.gen=FALSE]
Next == IF Scenario="refill" THEN (IF ~s.recovery THEN Recover ELSE UNCHANGED s)
        ELSE Tick \/ (\E kind \in {"timer","request","boot"} : Advance(kind))
          \/ Recover \/ (\E w \in Workers : Start(w) \/ SkipBusy(w) \/ Release(w) \/ RejectRender(w) \/ EndBackoff(w)
                         \/ (\E id \in Tracks : Publish(w,id)))
TypeOK == /\ s.now \in 0..MaxNow /\ s.start \in 0..s.now
          /\ s.presentUntil \in 0..(MaxNow+PresenceWindow) /\ s.cur \in Tracks \cup {Empty}
          /\ SeqSet(s.q) \subseteq Tracks /\ SeqSet(s.h) \subseteq Tracks
          /\ s.disk \subseteq s.meta /\ s.meta \subseteq Tracks
          /\ s.gen \in BOOLEAN /\ s.phase \in [Workers -> Phases]
          /\ s.recovery \in BOOLEAN /\ s.clockOK \in BOOLEAN
TankBound == Len(s.q) + Cardinality(Rendering) <= Target
TrimKeepsReferencedMedia == Protected(s) \subseteq s.disk /\ Len(s.h)<=HistoryLimit
IdleTimerDoesNotMove == s.clockOK
RecoverNewestPlayable == ~s.recovery \/ s.cur="A"
====