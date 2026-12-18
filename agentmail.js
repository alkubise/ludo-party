// AgentMail: an email inbox for the lobby agent.
//
// The agent mails from the game's own AgentMail address and answers replies on
// POST /webhooks/agentmail. Deliveries come from Svix, so the signature is
// checked against AGENTMAIL_WEBHOOK_SECRET before the body is read: a forged
// POST can never make the agent send mail. Email is presentation only, like
// chat and gifts - it cannot roll dice, move a token or change a room.
const { AgentMailClient } = require('agentmail');
const { Webhook } = require('svix');

const INBOX_CLIENT_ID = 'ludo-party-inbox-v1'; // idempotent: a retried create cannot make a second inbox
const FROM_NAME = 'Ludo Party';
// Room codes use the server alphabet (no I, O, 0 or 1), so a code is unambiguous in mail.
const CODE_RE = /\b([A-HJ-NP-Z2-9]{5})\b/;
const SEEN_MAX = 500; // delivery is at least once: dedupe on event_id
const AUTO_SENDER = /(^|[.@-])(no-?reply|do-?not-?reply|mailer-daemon|bounce)/i;

const state = { client: null, inbox: null };
const seen = new Set();

function apiKey() { return String(process.env.AGENTMAIL_API_KEY || '').trim(); }
function enabled() { return apiKey() !== ''; }

// Built on first use, so the server still boots with no key: mail is simply off.
function client() {
  if (!state.client) state.client = new AgentMailClient({ apiKey: apiKey() });
  return state.client;
}

// One inbox for the whole server. AGENTMAIL_INBOX_ID pins an existing address;
// otherwise the inbox is created once and reused by every later run.
async function inbox() {
  if (state.inbox) return state.inbox;
  const pinned = String(process.env.AGENTMAIL_INBOX_ID || '').trim();
  if (pinned) return (state.inbox = { inboxId: pinned, email: pinned });
  let box;
  try {
    box = await client().inboxes.create({ clientId: INBOX_CLIENT_ID, displayName: FROM_NAME });
  } catch (err) {
    const list = await client().inboxes.list({ limit: 50 });
    box = (list.inboxes || []).find((i) => i.clientId === INBOX_CLIENT_ID);
    if (!box) throw err;
  }
  state.inbox = { inboxId: box.inboxId, email: box.email || box.inboxId };
  return state.inbox;
}

// The only thing a mail can do: find a room code and answer with the lobby
// status. Counts and phase only - no names, no ids, no way into the game.
function answer(subject, body, look) {
  const hit = (String(subject || '') + ' ' + String(body || '')).toUpperCase().match(CODE_RE);
  if (!hit) {
    return 'مرحباً! أرسل رمز الغرفة (5 أحرف) في ردك وسأرسل لك حالة اللوبي.\n\n' +
      'Hi! Reply with a 5-character room code and I will send the lobby status.';
  }
  const code = hit[1];
  const brief = look(code);
  if (!brief) {
    return 'الغرفة ' + code + ' غير موجودة الآن. أنشئ غرفة جديدة من صفحة اللعب.\n\n' +
      'Room ' + code + ' is not open right now. Create a room from the play screen.';
  }
  if (brief.phase === 'playing') {
    return 'الغرفة ' + code + ': المباراة جارية الآن.\n\nRoom ' + code + ': the match is playing now.';
  }
  if (brief.phase === 'ended') {
    return 'الغرفة ' + code + ': المباراة انتهت. ابدأ مباراة جديدة من صفحة اللعب.\n\n' +
      'Room ' + code + ': the match has ended. Start a new one from the play screen.';
  }
  return 'الغرفة ' + code + ': ' + brief.players + ' من 4 لاعبين، ' + brief.ready + ' جاهزون.\n\n' +
    'Room ' + code + ': ' + brief.players + ' of 4 players, ' + brief.ready + ' ready.';
}

// Verified entry point for the webhook route. Returns a status for Express and
// never throws on a bad signature or a bad payload.
async function handleWebhook(raw, headers, look) {
  const secret = String(process.env.AGENTMAIL_WEBHOOK_SECRET || '').trim();
  if (!secret) return { status: 503, error: 'webhook_secret_missing' };
  let event;
  try {
    event = new Webhook(secret).verify(raw, headers);
  } catch (err) {
    return { status: 400, error: 'invalid_signature' };
  }
  if (!event || typeof event !== 'object') return { status: 400, error: 'invalid_payload' };
  const id = String(event.event_id || '');
  if (!id) return { status: 400, error: 'missing_event_id' };
  if (seen.has(id)) return { status: 204, skipped: 'duplicate' };
  if (seen.size >= SEEN_MAX) seen.clear();
  seen.add(id);
  if (event.event_type !== 'message.received') return { status: 204, skipped: 'other_event' };
  const msg = event.message || {};
  const from = String((Array.isArray(msg.from_) && msg.from_[0]) || msg.from_ || '');
  if (!msg.inbox_id || !msg.message_id || !from) return { status: 204, skipped: 'incomplete' };
  // Never answer bulk mail: that would be an auto-reply loop with a stranger.
  if (AUTO_SENDER.test(from)) return { status: 204, skipped: 'automated_sender' };
  if (!enabled()) return { status: 503, error: 'api_key_missing' };
  await client().inboxes.messages.reply(msg.inbox_id, msg.message_id, {
    text: answer(msg.subject, msg.extracted_text || msg.text, look)
  });
  return { status: 204, replied: true };
}

module.exports = { enabled, inbox, answer, handleWebhook };

// `node agentmail.js` opens (or reuses) the inbox and prints its address, so the
// setup can be checked without starting a game.
if (require.main === module) {
  if (!enabled()) {
    console.error('AGENTMAIL_API_KEY is not set. Set it in the environment (see .env.example).');
    process.exit(1);
  }
  inbox()
    .then((box) => console.log(JSON.stringify({ ok: true, inboxId: box.inboxId, email: box.email })))
    .catch((err) => { console.error(JSON.stringify({ ok: false, error: String((err && err.message) || err).slice(0, 200) })); process.exit(1); });
}