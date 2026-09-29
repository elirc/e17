# Practice

Predict each case: no parent id; parent in the same topic; parent in another topic; missing parent; closed topic with a parent. State which database reads occur, whether a transaction opens, and what error or success follows. Then inspect the transaction payload and explain why a parent check cannot be replaced by only a foreign-key existence check.

Design a follow-up integration test that creates two topics and posts, then attempts the cross-topic reply against a real test database. Keep that separate from this dependency-free service test.

Use a ten-point rubric: two points for predicting each parent branch correctly, two for locating the guard after posting rules, two for preserving creation fields and counter increments, two for explaining post-transaction effects, and two for identifying the concurrency limit. For a debugging exercise, deliberately compare the parent topic to user.id instead of topic.id, then run the lab and explain which valid case catches the mistake. Restore the code afterward. For a design exercise, propose how hidden parents should behave, identifying which permission rule and UI expectation must be clarified before implementation.
