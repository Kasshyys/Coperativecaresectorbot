/**
 * ============================================================
 *  Corporative Care Sector — WhatsApp Chatbot
 *  Production-Ready Bot using whatsapp-web.js
 * ============================================================
 *
 *  Features:
 *  - Auto-reply on greeting messages
 *  - Structured bilingual menu (Hindi + English)
 *  - Sub-option navigation for each service
 *  - Step-by-step booking flow with state tracking
 *  - Invalid input handling & "Back to Menu" anytime
 *  - Session persistence with LocalAuth
 *  - Express health-check endpoint
 *  - Clean logging with timestamps
 *
 *  Setup:
 *    npm install
 *    node index.js
 * ============================================================
 */

const { Client, LocalAuth } = require('whatsapp-web.js');
const qrcode = require('qrcode-terminal');
const express = require('express');

// ─── Express Health-Check Server ────────────────────────────
const app = express();
const PORT = process.env.PORT || 3000;

app.get('/', (req, res) => {
  res.json({
    status: 'running',
    service: 'Corporative Care Sector Bot',
    uptime: process.uptime(),
    timestamp: new Date().toISOString(),
  });
});

app.get('/health', (req, res) => {
  res.json({ status: 'healthy' });
});

app.listen(PORT, () => {
  log(`🌐 Health-check server running on port ${PORT}`);
});

// ─── Logging Utility ────────────────────────────────────────
function log(msg) {
  const ts = new Date().toLocaleString('en-IN', { timeZone: 'Asia/Kolkata' });
  console.log(`[${ts}] ${msg}`);
}

// ─── WhatsApp Client Initialization ─────────────────────────
const client = new Client({
  authStrategy: new LocalAuth({ clientId: 'corporative-care-bot' }),
  puppeteer: {
    headless: true,
    args: [
      '--no-sandbox',
      '--disable-setuid-sandbox',
      '--disable-dev-shm-usage',
      '--disable-gpu',
    ],
  },
});

// ─── QR Code Event ──────────────────────────────────────────
client.on('qr', (qr) => {
  log('📱 Scan this QR code to connect:');
  qrcode.generate(qr, { small: true });
});

// ─── Ready Event ────────────────────────────────────────────
client.on('ready', () => {
  log('✅ WhatsApp Bot is READY and connected!');
  log(`📞 Logged in as: ${client.info.pushname}`);
});

// ─── Auth Events ────────────────────────────────────────────
client.on('authenticated', () => log('🔐 Authenticated successfully'));
client.on('auth_failure', (msg) => log(`❌ Auth failure: ${msg}`));
client.on('disconnected', (reason) => {
  log(`🔌 Disconnected: ${reason}`);
  log('🔄 Attempting to reconnect...');
  client.initialize();
});

// ─── User State Management ──────────────────────────────────
// Stores conversation state for each user by phone number
const userStates = new Map();

/**
 * Get or initialize user state
 */
function getState(userId) {
  if (!userStates.has(userId)) {
    userStates.set(userId, {
      step: 'idle',       // Current conversation step
      booking: {},        // Booking data collector
      lastActive: Date.now(),
    });
  }
  const state = userStates.get(userId);
  state.lastActive = Date.now();
  return state;
}

/**
 * Reset user to main menu
 */
function resetToMenu(userId) {
  const state = getState(userId);
  state.step = 'menu';
  state.booking = {};
  return state;
}

// ─── Bot Response Messages ──────────────────────────────────

const MESSAGES = {
  welcome: '🙏 *Welcome to Corporative Care Sector*\n\n' +
    '✔ Transparent Selection Process\n' +
    '✔ Dignified Employment for Women\n' +
    '✔ Replacement Facility Available\n' +
    '✔ Organized Domestic Work System\n' +
    '✔ Registered & Trusted Cooperative\n\n' +
    'क्या आप विश्वसनीय घरेलू कामगार की तलाश में हैं?\n\n' +
    'हम उपलब्ध कराते हैं:\n' +
    '• झाड़ू-पोछा एवं सफाई कर्मचारी\n' +
    '• खाना बनाने वाली (कुक)\n' +
    '• बुजुर्ग देखभाल (केयर गिवर)\n' +
    '• बच्चों की देखभाल (नैनी / बेबीसिटर)\n' +
    '• 24 घंटे रहने वाले / पार्ट टाइम कामगार\n\n' +
    '👉 Reply with a number to choose:\n\n' +
    '1️⃣ Cleaning Staff\n' +
    '2️⃣ Cook\n' +
    '3️⃣ Elder Care\n' +
    '4️⃣ Babysitter\n' +
    '5️⃣ Full-Time / Part-Time\n' +
    '6️⃣ Contact Us',

  cleaning: '🧹 *Cleaning Staff / सफाई कर्मचारी*\n\n' +
    'हमारे पास प्रशिक्षित सफाई कर्मचारी उपलब्ध हैं:\n\n' +
    '✔ झाड़ू-पोछा (Sweeping & Mopping)\n' +
    '✔ बाथरूम / किचन सफाई\n' +
    '✔ डीप क्लीनिंग सर्विस\n' +
    '✔ ऑफिस / घर दोनों के लिए\n' +
    '✔ फुल टाइम / पार्ट टाइम\n\n' +
    '💰 किफायती दरों पर विश्वसनीय सेवा!\n\n' +
    'Reply:\n1. Book Now / अभी बुक करें\n2. Pricing / दरें जानें\n3. Back / वापस मेनू',

  cook: '👩‍🍳 *Cook / कुक सेवा*\n\n' +
    'हमारे पास प्रशिक्षित कुक उपलब्ध हैं:\n\n' +
    '✔ शाकाहारी / मांसाहारी\n' +
    '✔ घर का खाना / प्रोफेशनल कुक\n' +
    '✔ फुल टाइम / पार्ट टाइम\n' +
    '✔ पार्टी / इवेंट कुकिंग\n' +
    '✔ डाइट स्पेशल / बेबी फूड\n\n' +
    '🍳 स्वादिष्ट और स्वस्थ खाना हर दिन!\n\n' +
    'Reply:\n1. Book Now / अभी बुक करें\n2. Pricing / दरें जानें\n3. Back / वापस मेनू',

  eldercare: '👴 *Elder Care / बुजुर्ग देखभाल*\n\n' +
    'अनुभवी केयर गिवर उपलब्ध हैं:\n\n' +
    '✔ 24/7 देखभाल\n' +
    '✔ दवाई समय पर देना\n' +
    '✔ फिजियोथेरेपी सहायता\n' +
    '✔ स्नान / भोजन सहायता\n' +
    '✔ मानसिक / भावनात्मक सपोर्ट\n' +
    '✔ डॉक्टर विज़िट के लिए साथ जाना\n\n' +
    '❤️ आपके बुजुर्गों की सेवा, हमारी ज़िम्मेदारी!\n\n' +
    'Reply:\n1. Book Now / अभी बुक करें\n2. Pricing / दरें जानें\n3. Back / वापस मेनू',

  babysitter: '👶 *Babysitter / बच्चों की देखभाल*\n\n' +
    'प्रशिक्षित नैनी / बेबीसिटर उपलब्ध हैं:\n\n' +
    '✔ नवजात शिशु देखभाल\n' +
    '✔ बच्चों की पढ़ाई में मदद\n' +
    '✔ खेल-कूद और गतिविधियाँ\n' +
    '✔ खाना खिलाना / नहलाना\n' +
    '✔ रात की देखभाल उपलब्ध\n\n' +
    '🧸 आपके बच्चों की खुशी, हमारी प्राथमिकता!\n\n' +
    'Reply:\n1. Book Now / अभी बुक करें\n2. Pricing / दरें जानें\n3. Back / वापस मेनू',

  fullpart: '⏰ *Full-Time / Part-Time कामगार*\n\n' +
    'आपकी ज़रूरत के अनुसार:\n\n' +
    '🔹 *फुल टाइम (24 घंटे):*\n' +
    '  • रहने + खाने की सुविधा\n' +
    '  • सभी घरेलू काम\n' +
    '  • ₹12,000 - ₹20,000/माह\n\n' +
    '🔹 *पार्ट टाइम:*\n' +
    '  • सुबह / शाम शिफ्ट\n' +
    '  • 2-4 घंटे प्रतिदिन\n' +
    '  • ₹4,000 - ₹8,000/माह\n\n' +
    '🔹 *ऑन-कॉल / टेम्पररी:*\n' +
    '  • जब ज़रूरत हो तब\n' +
    '  • ₹500 - ₹800/दिन\n\n' +
    'Reply:\n1. Book Now / अभी बुक करें\n2. Pricing / दरें जानें\n3. Back / वापस मेनू',

  contact: '📞 *Contact Us / संपर्क करें*\n\n' +
    '🏢 *Corporative Care Sector*\n' +
    '━━━━━━━━━━━━━━━━━━━\n\n' +
    '📱 Phone: +91-9155069154 , 6206877487\n' +
    '📱 WhatsApp: +91-9341506133\n' +
    '🌐 Website: www.mahilacoop.in\n\n' +
    '📍 Address:\nSadaqut Ashram, Patna,\nBihar - 800010\n\n' +
    '⏰ Working Hours:\nMonday - Saturday: 9:00 AM - 7:00 PM\nSunday: 10:00 AM - 2:00 PM\n\n' +
    '━━━━━━━━━━━━━━━━━━━\nReply *0* to go back to main menu',

  pricing: '💰 *Pricing / हमारी दरें*\n' +
    '━━━━━━━━━━━━━━━━━━━\n\n' +
    '🧹 Cleaning Staff:  ₹4,000 - ₹12,000/month\n' +
    '👩‍🍳 Cook:           ₹5,000 - ₹15,000/month\n' +
    '👴 Elder Care:      ₹10,000 - ₹25,000/month\n' +
    '👶 Babysitter:      ₹8,000 - ₹18,000/month\n\n' +
    '📌 दरें अनुभव और समय अवधि पर निर्भर करती हैं\n' +
    '📌 Rates depend on experience & duration\n\n' +
    'Reply:\n1. Book Now / अभी बुक करें\n3. Back / वापस मेनू',

  bookingStart: '📝 *Booking / बुकिंग शुरू करें*\n' +
    '━━━━━━━━━━━━━━━━━━━\n\n' +
    'कृपया अपना *नाम* बताएं:\n' +
    '(Please enter your *Name*)',

  invalid: '❌ Sorry, I did not understand that.\n' +
    'कृपया सही विकल्प चुनें।\n\n' +
    'Reply *0* to go back to the main menu.',
};

// ─── Service Name Mapping ───────────────────────────────────
const SERVICE_MAP = {
  '1': 'Cleaning Staff',
  '2': 'Cook',
  '3': 'Elder Care',
  '4': 'Babysitter',
  '5': 'Other',
};

const TYPE_MAP = {
  '1': 'Full-Time (24 hours)',
  '2': 'Part-Time',
  '3': 'On-Call / Temporary',
};

// ─── Message Handler ────────────────────────────────────────
client.on('message', async (msg) => {
  try {
    // Prevent bot from replying to itself
    if (msg.fromMe) return;

    // Only handle private chats (not groups)
    const chat = await msg.getChat();
    if (chat.isGroup) return;

    const userId = msg.from;
    const text = msg.body.trim();
    const lower = text.toLowerCase();
    const state = getState(userId);

    log(`📩 [${userId}] State: ${state.step} | Message: "${text}"`);

    // ── Global "Back to Menu" Command ────────────────────
    if (lower === '0' || lower === 'menu' || lower === 'back') {
      resetToMenu(userId);
      await msg.reply(MESSAGES.welcome);
      log(`🔄 [${userId}] Reset to main menu`);
      return;
    }

    // ── State Machine ────────────────────────────────────
    switch (state.step) {

      // ── IDLE: First message / greeting ─────────────────
      case 'idle': {
        const greetings = ['hi', 'hello', 'hey', 'hii', 'hlo', 'namaste', 'start'];
        if (greetings.includes(lower) || state.step === 'idle') {
          state.step = 'menu';
          await msg.reply(MESSAGES.welcome);
          log(`👋 [${userId}] Greeted — showing main menu`);
        }
        break;
      }

      // ── MENU: Main menu selection ─────────────────────
      case 'menu': {
        const menuMap = {
          '1': { step: 'cleaning',   msg: MESSAGES.cleaning },
          '2': { step: 'cook',       msg: MESSAGES.cook },
          '3': { step: 'eldercare',  msg: MESSAGES.eldercare },
          '4': { step: 'babysitter', msg: MESSAGES.babysitter },
          '5': { step: 'fullpart',   msg: MESSAGES.fullpart },
          '6': { step: 'contact',    msg: MESSAGES.contact },
        };

        if (menuMap[text]) {
          state.step = menuMap[text].step;
          await msg.reply(menuMap[text].msg);
          log(`📋 [${userId}] Selected menu option: ${text}`);
        } else {
          await msg.reply(MESSAGES.invalid);
          log(`⚠️ [${userId}] Invalid menu input: "${text}"`);
        }
        break;
      }

      // ── SERVICE SUB-MENU ──────────────────────────────
      case 'cleaning':
      case 'cook':
      case 'eldercare':
      case 'babysitter':
      case 'fullpart': {
        switch (text) {
          case '1': // Book Now
            state.step = 'booking_name';
            state.booking = {};
            await msg.reply(MESSAGES.bookingStart);
            log(`📝 [${userId}] Started booking flow`);
            break;
          case '2': // Pricing
            await msg.reply(MESSAGES.pricing);
            log(`💰 [${userId}] Requested pricing`);
            break;
          case '3': // Back
            resetToMenu(userId);
            await msg.reply(MESSAGES.welcome);
            log(`🔙 [${userId}] Back to main menu`);
            break;
          default:
            await msg.reply(MESSAGES.invalid);
            log(`⚠️ [${userId}] Invalid sub-menu input: "${text}"`);
        }
        break;
      }

      // ── CONTACT ───────────────────────────────────────
      case 'contact': {
        if (text === '0') {
          resetToMenu(userId);
          await msg.reply(MESSAGES.welcome);
        } else {
          await msg.reply(MESSAGES.invalid);
        }
        break;
      }

      // ── BOOKING: Step 1 — Name ────────────────────────
      case 'booking_name': {
        state.booking.name = text;
        state.step = 'booking_location';
        await msg.reply(
          `✅ नाम: *${text}*\n\n` +
          'कृपया अपना *शहर / लोकेशन* बताएं:\n' +
          '(Please enter your *City / Location*)'
        );
        log(`📝 [${userId}] Booking name: ${text}`);
        break;
      }

      // ── BOOKING: Step 2 — Location ────────────────────
      case 'booking_location': {
        state.booking.location = text;
        state.step = 'booking_service';
        await msg.reply(
          `✅ लोकेशन: *${text}*\n\n` +
          'किस सेवा की आवश्यकता है?\n' +
          '(Which service do you need?)\n\n' +
          '1. Cleaning Staff\n' +
          '2. Cook\n' +
          '3. Elder Care\n' +
          '4. Babysitter\n' +
          '5. Other'
        );
        log(`📝 [${userId}] Booking location: ${text}`);
        break;
      }

      // ── BOOKING: Step 3 — Service Selection ───────────
      case 'booking_service': {
        const service = SERVICE_MAP[text] || text;
        state.booking.service = service;
        state.step = 'booking_type';
        await msg.reply(
          `✅ सेवा: *${service}*\n\n` +
          'फुल टाइम या पार्ट टाइम?\n' +
          '(Full-Time or Part-Time?)\n\n' +
          '1. Full-Time (24 hours)\n' +
          '2. Part-Time\n' +
          '3. On-Call / Temporary'
        );
        log(`📝 [${userId}] Booking service: ${service}`);
        break;
      }

      // ── BOOKING: Step 4 — Type & Confirmation ─────────
      case 'booking_type': {
        const type = TYPE_MAP[text] || text;
        state.booking.type = type;
        state.step = 'done';

        const b = state.booking;
        const confirmation =
          '✅ *बुकिंग सफलतापूर्वक दर्ज!*\n' +
          '━━━━━━━━━━━━━━━━━━━\n\n' +
          `👤 Name: ${b.name}\n` +
          `📍 Location: ${b.location}\n` +
          `🔧 Service: ${b.service}\n` +
          `⏰ Type: ${b.type}\n\n` +
          '━━━━━━━━━━━━━━━━━━━\n\n' +
          '🎉 Thank you! Our team will contact you within 30 minutes.\n' +
          'धन्यवाद! हमारी टीम 30 मिनट में आपसे संपर्क करेगी।\n\n' +
          '📞 Urgent? Call: +91-XXXXX-XXXXX\n\n' +
          'Reply *0* for main menu.';

        await msg.reply(confirmation);
        log(`✅ [${userId}] Booking complete: ${JSON.stringify(b)}`);
        break;
      }

      // ── DONE: Any message after booking ───────────────
      case 'done': {
        resetToMenu(userId);
        await msg.reply(MESSAGES.welcome);
        log(`🔄 [${userId}] Post-booking — reset to menu`);
        break;
      }

      // ── DEFAULT: Fallback ─────────────────────────────
      default: {
        resetToMenu(userId);
        await msg.reply(MESSAGES.welcome);
        log(`🔄 [${userId}] Unknown state — reset to menu`);
      }
    }
  } catch (error) {
    log(`❌ Error handling message: ${error.message}`);
    console.error(error);
  }
});

// ─── Cleanup: Remove inactive users (every 30 min) ─────────
setInterval(() => {
  const TIMEOUT = 30 * 60 * 1000; // 30 minutes
  const now = Date.now();
  let cleaned = 0;

  for (const [userId, state] of userStates.entries()) {
    if (now - state.lastActive > TIMEOUT) {
      userStates.delete(userId);
      cleaned++;
    }
  }

  if (cleaned > 0) {
    log(`🧹 Cleaned ${cleaned} inactive user session(s)`);
  }
}, 30 * 60 * 1000);

// ─── Initialize Client ─────────────────────────────────────
log('🚀 Starting Corporative Care Sector WhatsApp Bot...');
client.initialize();