# Concepts

A reply edge has two identities: child topic and parent post. A foreign key proves the parent exists, not that it is a member of the requested topic. Without the extra check, a reply in topic A can point at a post in topic B, confusing threading and notifications. The repair treats missing and cross-topic parents as validation failures before mutation. It preserves the existing open-topic and posting-rule checks.

The check is not an authorization change and does not claim transaction isolation. It is a domain integrity guard.

Consider three layers of validation. The input schema checks the shape and length of strings. The parent lookup establishes existence and topic membership. Posting rules check whether this user may contribute in the category. These checks answer different questions and should not replace each other. The new lookup occurs before the transaction, so it is not an atomic guarantee against a concurrent deletion or reassignment. The correction also does not introduce a policy for deleted, hidden or staff-only parents. Those fields exist on Post, but changing their semantics requires a separately defined visibility rule and corresponding tests.
