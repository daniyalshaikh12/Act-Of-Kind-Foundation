import { db, failed, guard, json, sha } from '../_shared/util.ts';

// Called daily by .github/workflows/cleanup.yml. Deletes screenshots older than the retention
// period but keeps the donation record itself.
Deno.serve(async (req) => {
  const stop = guard(req); if (stop) return stop;
  try {
    const secret = Deno.env.get('CRON_SECRET') ?? '';
    const given = req.headers.get('x-cron-secret') ?? '';
    if (!secret || (await sha(given)) !== (await sha(secret))) return json(req, { error: 'Not allowed.' }, 403);

    const days = Math.max(1, Number(Deno.env.get('PROOF_RETENTION_DAYS')) || 60);
    const cutoff = new Date(Date.now() - days * 86400_000).toISOString();
    const sb = db();
    const { data: rows, error } = await sb.from('donations').select('id,proof_path').not('proof_path', 'is', null).lt('created_at', cutoff).limit(500);
    if (error) throw new Error('query failed');

    let removed = 0;
    if (rows && rows.length) {
      const del = await sb.storage.from('proofs').remove(rows.map((r) => r.proof_path as string));
      if (del.error) throw new Error('storage remove failed');
      const up = await sb.from('donations').update({ proof_path: null, proof_deleted_at: new Date().toISOString() }).in('id', rows.map((r) => r.id));
      if (up.error) throw new Error('update failed');
      removed = rows.length;
    }
    await sb.from('rate_events').delete().lt('created_at', new Date(Date.now() - 86400_000).toISOString());
    return json(req, { ok: true, removed });
  } catch (e) { return failed(req, e); }
});
