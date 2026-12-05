import test from 'node:test';
import assert from 'node:assert/strict';
import {
  buildClientState,
  closeCurrentLotInternal,
  computeLeaderboard,
  computeTeamBalance,
  createSeededDatabase,
  placeBidInternal,
  startLotInternal,
  undoLastSaleInternal,
  voidBidInternal,
} from '../src/lib/local-store';

test('Seeded DB has 40 techs, 4 envelopes, and 12 demo teams with 10,000 DC each', () => {
  const db = createSeededDatabase(true);
  const techs = db.lots.filter((l) => l.type === 'tech');
  const envs = db.lots.filter((l) => l.type === 'envelope');
  assert.equal(techs.length, 40);
  assert.equal(envs.length, 4);
  assert.equal(db.envelope_secrets.length, 4);
  assert.equal(db.teams.length, 12);
  for (const team of db.teams) {
    assert.equal(computeTeamBalance(db, team.id), 10000);
  }
});

test('12 simultaneous bids on one lot: only valid highest bid wins, no negative balance, no double sale', () => {
  const db = createSeededDatabase(true);
  const lot = db.lots.find((l) => l.type === 'tech')!;
  startLotInternal(db, lot.id, 'test');

  // All 12 teams bid 600 simultaneously; only the first succeeds, others rejected as outbid
  const results = db.teams.map((t, idx) =>
    placeBidInternal(db, {
      team_id: t.id,
      lot_id: lot.id,
      amount: 600,
      idempotency_key: `race-${idx}`,
    })
  );

  const accepted = results.filter((r) => r.ok);
  const rejected = results.filter((r) => !r.ok);
  assert.equal(accepted.length, 1);
  assert.equal(rejected.length, 11);
  assert.equal(db.auction_state.current_bid, 600);
  assert.equal(db.auction_state.leading_team_id, db.teams[0].id);

  // Close lot (SOLD)
  const closeRes = closeCurrentLotInternal(db, 'test', false);
  assert.equal(closeRes.ok, true);
  if (closeRes.ok) {
    assert.equal(closeRes.outcome, 'sold');
    assert.equal(closeRes.price, 600);
  }
  assert.equal(computeTeamBalance(db, db.teams[0].id), 9400);

  // Late bid after close must be rejected
  const lateBid = placeBidInternal(db, {
    team_id: db.teams[1].id,
    lot_id: lot.id,
    amount: 700,
  });
  assert.equal(lateBid.ok, false);
});

test('Anti-sniping extends timer when bid arrives in final 10 seconds', () => {
  const db = createSeededDatabase(true);
  const lot = db.lots.find((l) => l.type === 'tech')!;
  startLotInternal(db, lot.id, 'test');

  // Set timer to 4 seconds from now
  const fourSecLater = new Date(Date.now() + 4000).toISOString();
  db.auction_state.timer_ends_at = fourSecLater;

  const res = placeBidInternal(db, {
    team_id: db.teams[0].id,
    lot_id: lot.id,
    amount: 500,
  });
  assert.equal(res.ok, true);
  const newRemainingMs = new Date(db.auction_state.timer_ends_at!).getTime() - Date.now();
  assert.ok(newRemainingMs >= 8500, `Expected >= 8500ms, got ${newRemainingMs}`);
});

test('Undo last sale refunds exact amount via ledger and restores lot to queued', () => {
  const db = createSeededDatabase(true);
  const lot = db.lots.find((l) => l.type === 'tech')!;
  const team = db.teams[2];
  startLotInternal(db, lot.id, 'test');

  placeBidInternal(db, { team_id: team.id, lot_id: lot.id, amount: 1200 });
  closeCurrentLotInternal(db, 'test', false);
  assert.equal(computeTeamBalance(db, team.id), 8800);
  assert.equal(lot.status, 'sold');

  const undo = undoLastSaleInternal(db, 'admin');
  assert.equal(undo.ok, true);
  assert.equal(computeTeamBalance(db, team.id), 10000);
  assert.equal(lot.status, 'queued');
  assert.equal(lot.sold_to_team, null);
});

test('Voiding highest bid restores previous leading bid', () => {
  const db = createSeededDatabase(true);
  const lot = db.lots.find((l) => l.type === 'tech')!;
  startLotInternal(db, lot.id, 'test');

  const b1 = placeBidInternal(db, { team_id: db.teams[0].id, lot_id: lot.id, amount: 500 });
  const b2 = placeBidInternal(db, { team_id: db.teams[1].id, lot_id: lot.id, amount: 700 });
  assert.equal(b1.ok && b2.ok, true);

  if (b2.ok) {
    const voidRes = voidBidInternal(db, b2.bid_id, 'Mistake', 'admin');
    assert.equal(voidRes.ok, true);
  }
  assert.equal(db.auction_state.current_bid, 500);
  assert.equal(db.auction_state.leading_team_id, db.teams[0].id);
});

test('Envelope secret is never leaked to unauthorized clients before or after sale', () => {
  const db = createSeededDatabase(true);
  const envLot = db.lots.find((l) => l.type === 'envelope')!;
  startLotInternal(db, envLot.id, 'test');

  // Before sale: public, winner-to-be, and other teams see 0 secrets
  const pubBefore = buildClientState(db, { role: 'public' });
  const team0Before = buildClientState(db, { role: 'team', teamId: db.teams[0].id });
  assert.equal(pubBefore.envelope_secrets.length, 0);
  assert.equal(team0Before.envelope_secrets.length, 0);

  // Team 0 wins envelope
  placeBidInternal(db, { team_id: db.teams[0].id, lot_id: envLot.id, amount: 500 });
  closeCurrentLotInternal(db, 'test', false);

  // Winner sees secret; other team & public screen do NOT (winner_only mode)
  const pubAfter = buildClientState(db, { role: 'public' });
  const winnerAfter = buildClientState(db, { role: 'team', teamId: db.teams[0].id });
  const otherAfter = buildClientState(db, { role: 'team', teamId: db.teams[1].id });
  assert.equal(pubAfter.envelope_secrets.length, 0);
  assert.equal(otherAfter.envelope_secrets.length, 0);
  assert.equal(winnerAfter.envelope_secrets.length, 1);
  assert.equal(winnerAfter.envelope_secrets[0].lot_id, envLot.id);
});

test('Leaderboard tie-break uses Effective Tech Usage then Functionality', () => {
  const db = createSeededDatabase(true);
  const tA = db.teams[0];
  const tB = db.teams[1];
  const jId = db.judges[0].id;

  // Both total 80, but tB has higher tech_usage (35 vs 30)
  db.scores.push(
    {
      id: 's1',
      judge_id: jId,
      team_id: tA.id,
      innovation: 22,
      functionality: 20,
      tech_usage: 30,
      presentation: 8,
      comment: '',
      updated_at: new Date().toISOString(),
      locked: false,
    },
    {
      id: 's2',
      judge_id: jId,
      team_id: tB.id,
      innovation: 17,
      functionality: 20,
      tech_usage: 35,
      presentation: 8,
      comment: '',
      updated_at: new Date().toISOString(),
      locked: false,
    }
  );

  const lb = computeLeaderboard(db);
  assert.equal(lb[0].team_id, tB.id);
  assert.equal(lb[1].team_id, tA.id);
});
