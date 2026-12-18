import { allow, clean, clientIp, db, emailOk, esc, failed, guard, json, layout, money, sendEmail, sha, siteInfo, sniff, turnstile } from '../_shared/util.ts';

Deno.serve(async (req) => {
  const stop = guard(req); if (stop) return stop;
  try {
    const fd = await req.formData();
    if (clean(fd.get('website'), 50)) return json(req, { ok: true }); // honeypot
    const ip = clientIp(req);
    if (!(await turnstile(clean(fd.get('token'), 2048), ip))) return json(req, { error: 'The spam check failed. Please try again.' }, 400);

    const name = clean(fd.get('name'), 100), email = clean(fd.get('email'), 160), ref = clean(fd.get('ref'), 100);
    const amount = Math.round(Number(fd.get('amount')) * 100) / 100;
    if (!name) return json(req, { error: 'Enter your name.' }, 400);
    if (!emailOk(email)) return json(req, { error: 'Enter a valid email address.' }, 400);
    if (!Number.isFinite(amount) || amount <= 0 || amount >= 1e9) return json(req, { error: 'Enter the amount you sent.' }, 400);
    if (!ref) return json(req, { error: 'Enter the transaction reference.' }, 400);
    const file = fd.get('proof');
    if (!(file instanceof File) || file.size === 0 || file.size > 1.5 * 1024 * 1024) return json(req, { error: 'Upload a screenshot under 1.5 MB.' }, 400);
    const bytes = new Uint8Array(await file.arrayBuffer());
    const ext = sniff(bytes);
    if (!ext) return json(req, { error: 'The screenshot must be a JPG, PNG or WebP image.' }, 400);

    const sb = db();
    if (!(await allow(sb, [['ip:' + await sha(ip), 6], ['em:' + await sha(email.toLowerCase()), 3]]))) {
      return json(req, { error: 'Too many submissions. Please try again later.' }, 429);
    }
    const path = `${crypto.randomUUID()}.${ext}`;
    const up = await sb.storage.from('proofs').upload(path, bytes, { contentType: `image/${ext === 'jpg' ? 'jpeg' : ext}`, upsert: false });
    if (up.error) throw new Error('upload failed');
    const ins = await sb.from('donations').insert({ name, email, amount, ref, proof_path: path });
    if (ins.error) { await sb.storage.from('proofs').remove([path]); throw new Error('insert failed'); }

    const { currency } = await siteInfo(sb);
    const amt = esc(money(amount, currency));
    await sendEmail(email, 'Thank you for your donation',
      layout('Thank you, ' + name, `<p>We received your proof of transfer for <strong>${amt}</strong> (reference <strong>${esc(ref)}</strong>).</p><p>Our team will check it against our bank record. You will get another email as soon as your donation is verified.</p>`));
    const notify = Deno.env.get('NOTIFY_EMAIL');
    if (notify) await sendEmail(notify, 'New donation proof to review',
      layout('New donation to review', `<p><strong>${esc(name)}</strong> sent <strong>${amt}</strong> (ref ${esc(ref)}). Open the admin panel to verify it.</p>`), email);
    return json(req, { ok: true });
  } catch (e) { return failed(req, e); }
});
