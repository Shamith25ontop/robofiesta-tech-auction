import fs from 'fs';
import path from 'path';
import { createSeededDatabase } from '../src/lib/local-store';
import { isSupabaseConfigured, getSupabaseAdmin } from '../src/lib/supabase';
import { DEFAULT_SETTINGS, DEMO_TEAMS, SEED_ENVELOPES, SEED_TECHNOLOGIES } from '../src/lib/catalog';
import { hashPin } from '../src/lib/auth';

async function main() {
  const withDemoTeams = process.argv.includes('--demo') || !isSupabaseConfigured();

  if (isSupabaseConfigured()) {
    console.log('Seeding Supabase...');
    const supabase = getSupabaseAdmin();

    await supabase.from('settings').upsert({ id: 1, data: DEFAULT_SETTINGS });

    const { count: lotCount } = await supabase.from('lots').select('*', { count: 'exact', head: true });
    if (!lotCount || lotCount === 0) {
      let pos = 1;
      const envMap = new Map(SEED_ENVELOPES.map((e) => [e.queue_position, e]));
      for (const tech of SEED_TECHNOLOGIES) {
        while (envMap.has(pos)) {
          const env = envMap.get(pos)!;
          const { data: lot } = await supabase
            .from('lots')
            .insert({
              type: 'envelope',
              name: env.name,
              category: 'Mystery Envelope',
              description: 'Sealed envelope. Contents revealed only after purchase.',
              base_price: env.base_price,
              queue_position: pos,
              status: 'queued',
            })
            .select()
            .single();
          if (lot) {
            await supabase.from('envelope_secrets').insert({
              lot_id: lot.id,
              kind: env.kind,
              effect_title: env.effect_title,
              effect_text: env.effect_text,
            });
          }
          envMap.delete(pos);
          pos++;
        }
        await supabase.from('lots').insert({
          type: 'tech',
          name: tech.name,
          category: tech.category,
          description: tech.description,
          base_price: tech.base_price,
          queue_position: pos++,
          status: 'queued',
        });
      }
      console.log(`Inserted ${SEED_TECHNOLOGIES.length} technologies and ${SEED_ENVELOPES.length} envelopes.`);
    }

    if (withDemoTeams) {
      for (const dt of DEMO_TEAMS) {
        const { data: existing } = await supabase.from('teams').select('id').eq('code', dt.code).maybeSingle();
        if (!existing) {
          const { data: team } = await supabase
            .from('teams')
            .insert({
              name: dt.name,
              code: dt.code,
              pin_hash: hashPin(dt.pin),
              leader_name: dt.leader_name,
              members: dt.members,
              quiz_score: dt.quiz_score,
            })
            .select()
            .single();
          if (team) {
            await supabase.from('ledger').insert({
              team_id: team.id,
              delta: DEFAULT_SETTINGS.starting_balance,
              reason: 'initial',
              note: 'Initial starting Demi Cash',
              created_by: 'seed',
            });
          }
        }
      }
      console.log(`Seeded ${DEMO_TEAMS.length} demo teams.`);
    }
    console.log('Supabase seed complete!');
    return;
  }

  // Local mode seed
  const dbPath = path.join(process.cwd(), '.local-db.json');
  const db = createSeededDatabase(withDemoTeams);
  fs.writeFileSync(dbPath, JSON.stringify(db, null, 2), 'utf8');
  console.log(`Local DB seeded at ${dbPath} (${db.lots.length} lots, ${db.teams.length} teams, ${db.judges.length} judges).`);
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
