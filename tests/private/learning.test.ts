import assert from "node:assert/strict";
import test from "node:test";
import { newLearningMember } from "../../lib/applied";
import { learningProgress } from "../../lib/learning-progress";

test("only an account established after the archive closed can skip the original history lookup", () => {
  const previous = process.env.APPLIED_JOURNAL_SINCE;
  try {
    const timestamp = Date.now() - 1000;
    const member = { externalId: "current", user: { _creationTime: timestamp + 1 } };
    delete process.env.APPLIED_JOURNAL_SINCE;
    assert.equal(newLearningMember(member), false);
    process.env.APPLIED_JOURNAL_SINCE = String(timestamp);
    assert.equal(newLearningMember(member), true);
    assert.equal(newLearningMember("current"), false);
    assert.equal(newLearningMember({ ...member, user: { _creationTime: timestamp } }), false);
    assert.equal(newLearningMember({ ...member, user: { ...member.user, clerkId: "imported" } }), false);
    assert.equal(newLearningMember({ ...member, user: { _creationTime: timestamp + 86400000 } }), false);
  } finally {
    if (previous === undefined) delete process.env.APPLIED_JOURNAL_SINCE;
    else process.env.APPLIED_JOURNAL_SINCE = previous;
  }
});

test("partial learning history stays distinguishable from a verified empty record", () => {
  const today = Date.UTC(2027, 0, 1);
  assert.equal(learningProgress({ events: [], historyPending: true }, "UTC", today).historyPending, true);
  assert.equal(learningProgress({ events: [] }, "UTC", today).historyPending, undefined);
  assert.throws(() => learningProgress({ historyPending: true }, "UTC", today));
});
