# Trace lab

Trace a request for topic A with parent P. Topic lookup returns A, rules pass, parent lookup returns P. If P.topicId is B, the trace ends before transaction. If P.topicId is A, transaction reads last position, creates child, updates topic and user, then later notification and audit calls run. Trace a missing parent similarly and mark the absent row as the first divergence.

The original draft covered only early exits; the accepted suite also exercises valid transaction payloads and counters.

The expanded lab now includes the successful transaction trace. Fill in a worksheet before running it:

| Input | Guard result | Transaction | Parent reads |
|---|---|---|---|
| No parent | Skipped | Create and counters | Zero |
| Same topic | Accepted | Create and counters | Two including notification preparation |
| Foreign topic | Error | Never entered | One |
| Missing parent | Error | Never entered | One |
| Closed topic | Earlier error | Never entered | Zero |

Separate the query-error trace from an absent row: the former preserves an operational error while the latter raises a deliberate domain error. List which layers would translate those errors for a browser. The focused test does not execute that translation.
