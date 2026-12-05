import test from 'node:test';
import assert from 'node:assert/strict';
import { spawn } from 'node:child_process';

const BASE = 'http://127.0.0.1:3199';

async function waitForServer(timeoutMs = 20000) {
  const start = Date.now();
  while (Date.now() - start < timeoutMs) {
    try {
      const res = await fetch(`${BASE}/api/state`);
      if (res.ok) return;
    } catch {
      // retry
    }
    await new Promise((r) => setTimeout(r, 400));
  }
  throw new Error('Server did not start in time');
}

function extractCookie(res: Response): string {
  const raw = res.headers.get('set-cookie') || '';
  return raw.split(';')[0];
}

test('Full End-to-End API & Page Verification across all roles', async () => {
  const proc = spawn('npx', ['next', 'start', '-p', '3199'], {
    stdio: 'ignore',
    shell: true,
  });

  try {
    await waitForServer();

    // 1. Public pages return 200 and show ROBOFIESTA & Tech Auction
    for (const path of ['/', '/login', '/screen', '/results']) {
      const r = await fetch(`${BASE}${path}`);
      assert.equal(r.status, 200, `Expected 200 for ${path}`);
      if (path === '/') {
        const html = await r.text();
        assert.ok(html.includes('ROBOFIESTA'));
        assert.ok(html.includes('Tech Auction'));
      }
    }

    // 2. Team Login (T01 / 1101) & Bad PIN rejected
    const badLogin = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'team', code: 'T01', pin: '0000' }),
    });
    assert.equal(badLogin.status, 401);

    const teamLogin = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'team', code: 'T01', pin: '1101' }),
    });
    assert.equal(teamLogin.status, 200);
    const teamCookie = extractCookie(teamLogin);
    assert.ok(teamCookie.includes('rf_ta_team='));

    // 3. Admin Login & Phase Jump + Broadcast
    const adminLogin = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'admin', password: process.env.ADMIN_PASSWORD || 'robofiesta-admin-2026' }),
    });
    assert.equal(adminLogin.status, 200);
    const adminCookie = extractCookie(adminLogin);

    const phaseRes = await fetch(`${BASE}/api/admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'set_phase', phase: 'auction' }),
    });
    assert.equal(phaseRes.status, 200);

    // 4. Host Login, Start Next Lot & Add Lot NOW (live immediately)
    const hostLogin = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'host', password: process.env.HOST_PASSWORD || 'robofiesta-host-2026' }),
    });
    assert.equal(hostLogin.status, 200);
    const hostCookie = extractCookie(hostLogin);

    const startNext = await fetch(`${BASE}/api/host`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: hostCookie },
      body: JSON.stringify({ action: 'start_next_lot' }),
    });
    assert.equal(startNext.status, 200);

    const addNow = await fetch(`${BASE}/api/host`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: hostCookie },
      body: JSON.stringify({
        action: 'add_lot_now',
        name: 'FastAPI-LiveTest',
        category: 'Backend',
        base_price: 500,
        placement: 'now',
      }),
    });
    assert.equal(addNow.status, 200);
    const addNowJson = await addNow.json();
    const liveLotId = addNowJson.lot.id;

    // 5. Team places bid + idempotency + Host SOLD + Undo Last Sale
    const bidKey = `e2e-bid-${Date.now()}`;
    const bidRes = await fetch(`${BASE}/api/bid`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: teamCookie },
      body: JSON.stringify({ lot_id: liveLotId, amount: 700, idempotency_key: bidKey }),
    });
    assert.equal(bidRes.status, 200);

    // Duplicate idempotency key returns ok: true, duplicate: true
    const dupRes = await fetch(`${BASE}/api/bid`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: teamCookie },
      body: JSON.stringify({ lot_id: liveLotId, amount: 700, idempotency_key: bidKey }),
    });
    const dupJson = await dupRes.json();
    assert.equal(dupJson.duplicate, true);

    const soldRes = await fetch(`${BASE}/api/host`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: hostCookie },
      body: JSON.stringify({ action: 'sold' }),
    });
    assert.equal(soldRes.status, 200);

    const undoRes = await fetch(`${BASE}/api/host`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: hostCookie },
      body: JSON.stringify({ action: 'undo_last_sale' }),
    });
    assert.equal(undoRes.status, 200);

    // 6. Round 3 Build & Team Submission + Lock
    await fetch(`${BASE}/api/admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'set_phase', phase: 'build' }),
    });

    const subRes = await fetch(`${BASE}/api/team/submission`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: teamCookie },
      body: JSON.stringify({
        repo_url: 'https://github.com/example/mvp',
        demo_url: 'https://demo.example.com',
        description: 'Our MVP',
        tech_notes: { Python: 'Backend API' },
      }),
    });
    assert.equal(subRes.status, 200);

    await fetch(`${BASE}/api/admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'lock_submission', all: true, locked: true }),
    });

    const lockedSubRes = await fetch(`${BASE}/api/team/submission`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: teamCookie },
      body: JSON.stringify({ description: 'Should fail' }),
    });
    assert.equal(lockedSubRes.status, 400);

    // 7. Judge Login, Score Submission & Results Publish
    const judgeLogin = await fetch(`${BASE}/api/auth/login`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({ role: 'judge', code: 'J01', pin: '9001' }),
    });
    assert.equal(judgeLogin.status, 200);
    const judgeCookie = extractCookie(judgeLogin);

    const judgeDataRes = await fetch(`${BASE}/api/judge`, {
      headers: { Cookie: judgeCookie },
    });
    const judgeData = await judgeDataRes.json();
    const t01 = judgeData.teams.find((t: { code: string }) => t.code === 'T01');

    const scoreRes = await fetch(`${BASE}/api/judge`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: judgeCookie },
      body: JSON.stringify({
        team_id: t01.id,
        innovation: 22,
        functionality: 21,
        tech_usage: 36,
        presentation: 9,
        comment: 'Great execution',
      }),
    });
    assert.equal(scoreRes.status, 200);

    await fetch(`${BASE}/api/admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'publish_results', published: true, revealed_rank_count: 12 }),
    });

    const resultsRes = await fetch(`${BASE}/api/results`);
    const resultsJson = await resultsRes.json();
    assert.equal(resultsJson.published, true);
    assert.equal(resultsJson.leaderboard[0].team_code, 'T01');
    assert.equal(resultsJson.leaderboard[0].total_score, 88);

    // 8. Clean Reset back to fresh seeded state
    const resetRes = await fetch(`${BASE}/api/admin`, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Cookie: adminCookie },
      body: JSON.stringify({ action: 'reset_event', confirm: 'RESET', with_demo_teams: true }),
    });
    assert.equal(resetRes.status, 200);
  } finally {
    proc.kill();
  }
});
