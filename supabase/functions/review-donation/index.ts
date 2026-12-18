import { db, esc, failed, guard, json, layout, money, sendEmail, siteInfo, uuidOk } from '../_shared/util.ts';

Deno.serve(async (req) => {
  const stop = guard(req); if (stop) return stop;
  try {
    const sb = db();
    const jwt = (req.headers.get('authorization') ?? '').replace(/^Bearer /i, '');
    const { data: u } = await sb.auth.getUser(jwt);
    if (u?.user?.app_metadata?.role !== 'admin') return json(req, { error: 'Not allowed.' }, 403);

    const b = await req.json().catch(() => ({}));
    if (!uuidOk(b.id) || !['approved', 'rejected', 'pending'].includes(b.status)) return json(req, { error: 'Invalid request.' }, 400);
    const { data: d } = await sb.from('donations').select('*').eq('id', b.id).single();
    if (!d) return json(req, { error: 'Donation not found.' }, 404);

    const { error } = await sb.from('donations').update({ status: b.status, reviewed_at: new Date().toISOString() }).eq('id', b.id);
    if (error) throw new Error('update failed');

    let emailed = false;
    if (d.status !== b.status && (b.status === 'approved' || b.status === 'rejected')) {
      const { currency, contact } = await siteInfo(sb);
      const amt = esc(money(d.amount, currency));
      const help = contact ? `<p>You can reach us at ${esc(contact)}.</p>` : '';
      emailed = b.status === 'approved'
        ? await sendEmail(d.email, 'Your donation has been verified',
            layout('Your donation is verified', `<p>Dear ${esc(d.name)}, we have verified your donation of <strong>${amt}</strong> (reference ${esc(d.ref)}).</p><p>Thank you for supporting Act of Kind Foundation.</p>`))
        : await sendEmail(d.email, 'We could not verify your donation',
            layout('We could not verify your donation', `<p>Dear ${esc(d.name)}, we were not able to verify your donation of <strong>${amt}</strong> (reference ${esc(d.ref)}). This can happen if the transfer has not arrived yet or the details did not match our bank record.</p><p>Please reply to this email or contact us with your transaction details.</p>${help}`));
    }
    return json(req, { ok: true, emailed });
  } catch (e) { return failed(req, e); }
});
