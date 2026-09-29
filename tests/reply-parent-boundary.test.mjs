import test from 'node:test';
import assert from 'node:assert/strict';
import path from 'node:path';
import { loadTypeScript } from './helpers/load-typescript.mjs';
const state = { parent: null, transactions: 0, calls: [], closed: false, error: null };
const created = { id: 'new-post' };
const user = { id: 'u1', createdAt: new Date(), trustLevelLevel: 0 };
const tx = { post: { findFirst: async (arg) => { assert.equal(arg.where.topicId, 'topic-a'); state.calls.push('last'); return { position: 3 }; }, create: async ({data}) => { state.calls.push(['create', data]); return created; } }, topic: { update: async ({where,data}) => { assert.equal(where.id, 'topic-a'); assert.equal(data.replyCount.increment, 1); state.calls.push('topic-counter'); } }, user: { update: async ({where,data}) => { assert.equal(where.id, 'u1'); assert.equal(data.postsCreatedCount.increment, 1); state.calls.push('user-counter'); } } }; 
const prisma = {
 post: { findUnique: async ({where,select}) => { state.calls.push('parent'); assert.ok(where.id); if(state.error) throw state.error; if(select) assert.equal(select.topicId,true); return state.parent; } },
 topic: { findUniqueOrThrow: async ({where}) => { assert.equal(where.id,'topic-a'); return { id: 'topic-a', state: state.closed ? 'CLOSED' : 'OPEN', category: {}, authorId: 'u1', author: {preferences:{}}, slug:'topic-a' }; } },
 siteSetting: { findMany: async () => [] }, subscription: {findMany: async () => []},
 user: {findUniqueOrThrow: async () => user}, trustLevel: {findMany: async () => []},
 $transaction: async (fn) => { state.transactions++; return fn(tx); }
};
const parse = (v) => v;
const enums = { AuditEntityType: {}, BookmarkTargetType: {}, FlagTargetType: {}, NotificationType: {}, SubscriptionLevel: {}, SubscriptionTargetType: {}, TopicState: { OPEN: 'OPEN' } };
const mod = await loadTypeScript('src/lib/forum-core.ts', { root: path.resolve('.'), stubs: {
  '@/generated/prisma/enums': enums, '@/generated/prisma/client': {}, '@/lib/auth': {}, '@/lib/audit': { writeAuditLog: async () => {} }, '@/lib/bootstrap': { ensureForumBootstrapped: async () => {} }, '@/lib/db': { prisma }, '@/lib/permissions': { canPostInCategory: () => true, canViewCategory: () => true, canModerateCategory: () => false }, '@/lib/markdown': { extractMentions: () => [] }, '@/lib/validators': { createPostSchema: { parse }, createTopicSchema: { parse }, editPostSchema: { parse }, flagSchema: { parse }, notificationPreferenceSchema: { parse } }, '@/lib/utils': { slugify: (x) => x, uniqueSlug: (x) => x },
} });
test('reply rejects a parent post from another topic before transaction', async () => { state.parent = { topicId: 'topic-b' }; state.transactions = 0; await assert.rejects(mod.createReply({ id: 'u1' }, { topicId: 'topic-a', parentPostId: 'post-b', content: 'hello' }), /another topic/); assert.equal(state.transactions, 0); });
test('reply rejects a missing parent before transaction', async () => { state.parent = null; state.transactions = 0; await assert.rejects(mod.createReply({ id: 'u1' }, { topicId: 'topic-a', parentPostId: 'missing', content: 'hello' }), /not found/); assert.equal(state.transactions, 0); });

test('same-topic and top-level replies preserve payload, counters and result', async () => {
 for(const parentPostId of ['parent-a',undefined]) {
  state.parent={topicId:'topic-a',authorId:'u1',author:{preferences:{}}};state.transactions=0;state.calls=[];state.closed=false;state.error=null;
  assert.equal(await mod.createReply(user,{topicId:'topic-a',parentPostId,content:'hello'}),created);
  assert.equal(state.transactions,1);
  const create=state.calls.find(x=>Array.isArray(x));
  assert.deepEqual(JSON.parse(JSON.stringify(create[1])), {topicId:'topic-a',authorId:'u1',...(parentPostId?{parentPostId}:{}),contentMarkdown:'hello',position:4});
  assert.deepEqual(state.calls.filter(x=>x!=='parent').map(x=>Array.isArray(x)?x[0]:x),['last','create','topic-counter','user-counter']);
  assert.equal(state.calls.filter(x=>x==='parent').length,parentPostId?2:0);
 }
});
test('closed topic refuses before parent lookup and transaction',async()=>{
 state.closed=true;state.calls=[];state.transactions=0;
 await assert.rejects(mod.createReply(user,{topicId:'topic-a',parentPostId:'p',content:'hello'}),/not open/);
 assert.equal(state.transactions,0);assert.deepEqual(state.calls,[]);state.closed=false;
});
test('parent lookup failure preserves identity and prevents transaction',async()=>{
 const error=new Error('lookup unavailable');state.error=error;state.transactions=0;
 await assert.rejects(mod.createReply(user,{topicId:'topic-a',parentPostId:'p',content:'hello'}),e=>e===error);
 assert.equal(state.transactions,0);state.error=null;
});
