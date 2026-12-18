import { allow, clean, clientIp, db, emailOk, esc, failed, guard, json, layout, sendEmail, sha, turnstile } from '../_shared/util.ts';

const ROLES = ['Visit companion', 'Activity leader', 'Event helper'];

Deno.serve(async (req) => {
  const stop = guard(req); if (stop) return stop;
  try {
    const b = await req.json().catch(() => ({}));
    if (clean(b.website, 50)) return json(req, { ok: true }); // honeypot
    const ip = clientIp(req);
    if (!(await turnstile(clean(b.token, 2048), ip))) return json(req, { error: 'The spam check failed. Please try again.' }, 400);

    const kind = b.kind === 'volunteer' ? 'volunteer' : b.kind === 'contact' ? 'contact' : '';
    const name = clean(b.name, 100), email = clean(b.email, 160);
    if (!kind) return json(req, { error: 'Invalid request.' }, 400);
    if (!name) return json(req, { error: 'Enter your name.' }, 400);
    if (!emailOk(email)) return json(req, { error: 'Enter a valid email address.' }, 400);

    const sb = db();
    const ok = await allow(sb, [['ip:' + await sha(ip), 8], ['em:' + await sha(email.toLowerCase()), 3]]);
    if (!ok) return json(req, { error: 'Too many submissions. Please try again later.' }, 429);

    const notify = Deno.env.get('NOTIFY_EMAIL');
    if (kind === 'volunteer') {
      const phone = clean(b.phone, 30), role = clean(b.role, 40), msg = clean(b.msg, 2000);
      if (!ROLES.includes(role)) return json(req, { error: 'Choose a role.' }, 400);
      if (!msg) return json(req, { error: 'Tell us a little about why you would like to volunteer.' }, 400);
      const { error } = await sb.from('volunteers').insert({ name, email, phone, role, msg });
      if (error) throw new Error('insert failed');
      await sendEmail(email, 'We received your volunteer application',
        layout('Thank you, ' + name, `<p>We received your application to join us as a <strong>${esc(role)}</strong>. A member of our team will be in touch.</p>`));
      if (notify) await sendEmail(notify, 'New volunteer application', layout('New volunteer', `<p><strong>${esc(name)}</strong> (${esc(email)}) applied as ${esc(role)}.</p><p>${esc(msg)}</p>`), email);
    } else {
      const msg = clean(b.msg, 3000);
      if (!msg) return json(req, { error: 'Write a message.' }, 400);
      const { error } = await sb.from('messages').insert({ name, email, msg });
      if (error) throw new Error('insert failed');
      await sendEmail(email, 'We received your message',
        layout('Thank you, ' + name, `<p>We received your message and will reply as soon as we can.</p>`));
      if (notify) await sendEmail(notify, 'New message from the website', layout('New message', `<p><strong>${esc(name)}</strong> (${esc(email)}) wrote:</p><p>${esc(msg)}</p>`), email);
    }
    return json(req, { ok: true });
  } catch (e) { return failed(req, e); }
});
