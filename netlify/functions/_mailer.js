// Envoi d'e-mails via Brevo (API transactionnelle). Clés en SECRET Worker, jamais dans le code :
//   wrangler secret put BREVO_API_KEY   (clé API Brevo v3)
//   wrangler secret put BREVO_SENDER    (adresse expéditrice vérifiée dans Brevo)
const env = () => globalThis.__MOU_ENV || process.env;

async function sendCode(to, code, purpose) {
  const key = env().BREVO_API_KEY, sender = env().BREVO_SENDER;
  if (!key || !sender) throw new Error('E-mail non configuré (BREVO_API_KEY / BREVO_SENDER).');
  const subject = purpose === 'reset' ? 'Réinitialise ton mot de passe HASH' : 'Ton code de vérification HASH';
  const html = '<div style="font-family:Arial,Helvetica,sans-serif;background:#0b0b0d;color:#f3ead4;padding:28px;border-radius:14px">'
    + '<h2 style="color:#e2ca91;margin:0 0 10px;letter-spacing:.12em">HASH</h2>'
    + '<p style="margin:0 0 8px">Voici ton code de vérification :</p>'
    + '<p style="font-size:34px;font-weight:800;letter-spacing:10px;color:#e2ca91;margin:6px 0 14px">' + code + '</p>'
    + '<p style="color:#9a927f;font-size:13px;margin:0">Valable 10 minutes. Si tu n’es pas à l’origine de cette demande, ignore cet e-mail.</p></div>';
  const r = await fetch('https://api.brevo.com/v3/smtp/email', {
    method: 'POST',
    headers: { 'api-key': key, 'Content-Type': 'application/json', Accept: 'application/json' },
    body: JSON.stringify({ sender: { email: sender, name: 'HASH' }, to: [{ email: to }], subject, htmlContent: html })
  });
  if (!r.ok) { const t = await r.text().catch(() => ''); throw new Error('Envoi e-mail échoué (' + r.status + ') ' + t.slice(0, 140)); }
  return true;
}
module.exports = { sendCode };
