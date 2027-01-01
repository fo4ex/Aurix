const BOT_TOKEN = Deno.env.get("TELEGRAM_BOT_TOKEN") ?? "";
const WEBHOOK_SECRET = Deno.env.get("TELEGRAM_WEBHOOK_SECRET") ?? "";

const API = `https://api.telegram.org/bot${BOT_TOKEN}`;

const WEBHOOK_URL = "https://jozhrylhbjcvltjtvipv.supabase.co/functions/v1/telegram-bot";
const MINI_APP_URL = Deno.env.get("AURIX_MINI_APP_URL") ?? "https://fo4ex.github.io/Aurix/";

async function registerWebhook() {
  if (!BOT_TOKEN || !WEBHOOK_SECRET) {
    console.error("Webhook registration skipped: required secrets are missing");
    return;
  }
  try {
    const response = await fetch(`${API}/setWebhook`, {
      method: "POST",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({
        url: WEBHOOK_URL,
        secret_token: WEBHOOK_SECRET,
        allowed_updates: ["message", "callback_query", "pre_checkout_query"],
        drop_pending_updates: false,
      }),
    });
    const result = await response.json().catch(() => ({}));
    if (!response.ok || result.ok !== true) {
      console.error("Telegram webhook registration failed:", response.status, result.description ?? "unknown error");
      return;
    }
    if (MINI_APP_URL.startsWith("https://")) {
      const menuResponse = await fetch(`${API}/setChatMenuButton`, {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          menu_button: {
            type: "web_app",
            text: "Открыть AURIX",
            web_app: { url: MINI_APP_URL },
          },
        }),
      });
      const menuResult = await menuResponse.json().catch(() => ({}));
      if (!menuResponse.ok || menuResult.ok !== true) {
        console.error("Telegram Mini App menu button setup failed:", menuResponse.status);
      } else {
        console.log("Telegram Mini App menu button configured");
      }
    }
    console.log("Telegram webhook registration succeeded");
  } catch {
    console.error("Telegram webhook registration request failed");
  }
}

await registerWebhook();


function safeEqual(a: string, b: string): boolean {
  if (a.length !== b.length) return false;
  let diff = 0;
  for (let i = 0; i < a.length; i++) {
    diff |= a.charCodeAt(i) ^ b.charCodeAt(i);
  }
  return diff === 0;
}

async function telegram(method: string, payload: Record<string, unknown>) {
  const response = await fetch(`${API}/${method}`, {
    method: "POST",
    headers: { "content-type": "application/json" },
    body: JSON.stringify(payload),
  });
  const result = await response.json().catch(() => ({}));
  if (!response.ok || result.ok !== true) {
    console.error("Telegram API request failed:", method, response.status);
    throw new Error("Telegram API request failed");
  }
  return result;
}

async function answerCallbackSafely(callbackId: string, options: Record<string, unknown> = {}) {
  try { await telegram("answerCallbackQuery", { callback_query_id: callbackId, ...options }); }
  catch { console.warn("Callback acknowledgement failed; continuing action"); }
}

const menu = {
  inline_keyboard: [
    ...(MINI_APP_URL.startsWith("https://") ? [[{ text: "🎧 Открыть AURIX", web_app: { url: MINI_APP_URL } }]] : []),
    [
      { text: "⭐ Купить Premium", callback_data: "buy_premium" },
      { text: "💎 Купить Lifetime", callback_data: "buy_lifetime" },
    ],
    [
      { text: "👤 Мой аккаунт", callback_data: "account" },
      { text: "🧾 Мои покупки", callback_data: "purchases" },
    ],
    [{ text: "📜 Условия", callback_data: "terms" }, { text: "✅ Принять условия", callback_data: "accept_terms" }],
    [{ text: "🆘 Поддержка", callback_data: "support" }],
  ],
};


const SUPABASE_URL = Deno.env.get("SUPABASE_URL") ?? "";
const SUPABASE_SERVICE_ROLE_KEY = Deno.env.get("SUPABASE_SERVICE_ROLE_KEY") ?? "";
const OWNER_TELEGRAM_ID = Deno.env.get("AURIX_OWNER_TELEGRAM_ID") ?? "8762093746";

// Publish Telegram command menus at function startup.
void publishCommandMenus().catch(() => console.error('Could not publish bot command menus'));

async function publishCommandMenus() {
  const common = [
    { command: "start", description: "Открыть AURIX" },
    { command: "help", description: "Помощь" },
    { command: "profile", description: "Профиль и подписка" },
    { command: "terms", description: "Условия" },
    { command: "buy_premium", description: "Купить Premium" },
    { command: "buy_lifetime", description: "Купить Lifetime" },
    { command: "promo", description: "Применить промокод" },
    { command: "paysupport", description: "Поддержка оплаты" },
    { command: "link", description: "Привязать Telegram" },
    { command: "ios", description: "Как сохранить музыку на iPhone" }
  ];
  const ownerOnly = [
    { command: "owner", description: "Панель владельца" },
    { command: "grant", description: "Выдать подписку" },
    { command: "revoke", description: "Снять подписку" },
    { command: "promos", description: "Список промокодов" },
    { command: "promo_create", description: "Создать промокод" },
    { command: "promo_off", description: "Отключить промокод" }
  ];
  await telegram("setMyCommands", { commands: common });
  if (OWNER_TELEGRAM_ID && /^\d+$/.test(OWNER_TELEGRAM_ID)) {
    await telegram("setMyCommands", {
      commands: [...common, ...ownerOnly],
      scope: { type: "chat", chat_id: Number(OWNER_TELEGRAM_ID) }
    });
  }
}


async function hashCode(code: string): Promise<string> {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(code));
  return Array.from(new Uint8Array(digest)).map((b) => b.toString(16).padStart(2, "0")).join("");
}

async function linkTelegramAccount(code: string, telegramId: number, username?: string): Promise<boolean> {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) return false;
  const response = await fetch(`${SUPABASE_URL}/rest/v1/rpc/aurix_consume_telegram_link_code`, {
    method: "POST",
    headers: {
      apikey: SUPABASE_SERVICE_ROLE_KEY,
      Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
      "Content-Type": "application/json",
    },
    body: JSON.stringify({
      p_code_hash: await hashCode(code),
      p_telegram_id: telegramId,
      p_telegram_username: username ?? null,
    }),
  });
  if (!response.ok) return false;
  return (await response.json()) === true;
}

async function sendMenu(chatId: number) {
  await telegram("sendMessage", {
    chat_id: chatId,
    text:
      "Привет! Это официальный бот AURIX Music.\n\n" +
      "Premium — 99 ⭐ на 30 дней. Первые 10 покупок Lifetime — 999 ⭐, затем 1500 ⭐ навсегда. " +
      "Перед покупкой привяжите Telegram к аккаунту AURIX и примите условия.",
    reply_markup: menu,
  });
}



const TERMS_VERSION = "2026-12-28-v1";
const PLAN_CATALOG = {
  premium: { title: "Premium 30 дней", description: "AURIX Premium на 30 дней", amount: 99 },
  lifetime: { title: "AURIX Lifetime", description: "Пожизненный доступ AURIX", amount: 1500 },
};
const dbHeaders = () => ({
  apikey: SUPABASE_SERVICE_ROLE_KEY,
  Authorization: "Bearer " + SUPABASE_SERVICE_ROLE_KEY,
  "Content-Type": "application/json",
});
async function dbGet(path: string) {
  const response = await fetch(SUPABASE_URL + "/rest/v1/" + path, { headers: dbHeaders() });
  if (!response.ok) {
    const details = (await response.text()).slice(0, 1000);
    console.error("Database read failed", response.status, path, details);
    throw new Error("Database read failed: " + response.status);
  }
  return await response.json();
}
async function dbInsert(path: string, value: unknown) {
  const response = await fetch(SUPABASE_URL + "/rest/v1/" + path, {
    method: "POST", headers: { ...dbHeaders(), Prefer: "return=representation" }, body: JSON.stringify(value),
  });
  if (!response.ok) throw new Error("Database insert failed");
  return await response.json();
}

async function completeTelegramLogin(code: string, telegramId: number, username?: string): Promise<boolean> {
  const codeHash = await hashCode(code);
  const pending = await dbGet(`aurix_telegram_login_codes?code_hash=eq.${codeHash}&used_at=is.null&expires_at=gt.${encodeURIComponent(new Date().toISOString())}&select=code_hash&limit=1`);
  if (!pending.length) return false;

  const linked = await getLinkedAccount(telegramId);
  let userId = linked?.user_id;
  let email = `tg_${telegramId}@telegram.aurix.invalid`;

  if (userId) {
    const existingUser = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${userId}`, {
      headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` },
    });
    if (!existingUser.ok) throw new Error("Could not read linked account");
    const existingData = await existingUser.json();
    if (existingData.email) email = existingData.email;
  } else {
    const created = await fetch(`${SUPABASE_URL}/auth/v1/admin/users`, {
      method: "POST",
      headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ email, email_confirm: true, user_metadata: { provider: "telegram", telegram_id: String(telegramId), preferred_username: username || "AURIX user" } }),
    });
    if (created.ok) {
      userId = (await created.json()).id;
    } else {
      const lookup = await fetch(`${SUPABASE_URL}/auth/v1/admin/users?page=1&per_page=1000`, {
        headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}` },
      });
      if (!lookup.ok) throw new Error("Could not resolve Telegram account");
      const data = await lookup.json();
      const users = Array.isArray(data) ? data : data.users || [];
      userId = users.find((u: any) => u.email === email)?.id;
    }
    if (!userId) throw new Error("Could not create Telegram account");
    const linkInsert = await fetch(`${SUPABASE_URL}/rest/v1/aurix_telegram_links`, {
      method: "POST",
      headers: { ...dbHeaders(), Prefer: "resolution=ignore-duplicates,return=minimal" },
      body: JSON.stringify({ user_id: userId, telegram_id: telegramId, telegram_username: username || null }),
    });
    if (!linkInsert.ok) throw new Error("Could not link Telegram identity");
  }

  if (OWNER_TELEGRAM_ID && String(telegramId) === OWNER_TELEGRAM_ID) {
    const ownerUpdate = await fetch(`${SUPABASE_URL}/auth/v1/admin/users/${userId}`, {
      method: "PUT",
      headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json" },
      body: JSON.stringify({ app_metadata: { role: "owner" } }),
    });
    if (!ownerUpdate.ok) throw new Error("Could not apply owner role");
  }

  const magic = await fetch(`${SUPABASE_URL}/auth/v1/admin/generate_link`, {
    method: "POST",
    headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`, "Content-Type": "application/json" },
    body: JSON.stringify({ type: "magiclink", email }),
  });
  if (!magic.ok) throw new Error("Could not issue Telegram session");
  const magicData = await magic.json();
  const tokenHash = magicData.hashed_token || magicData.properties?.hashed_token;
  if (!tokenHash) throw new Error("Supabase did not return a one-time token");

  const updated = await fetch(`${SUPABASE_URL}/rest/v1/aurix_telegram_login_codes?code_hash=eq.${codeHash}&used_at=is.null`, {
    method: "PATCH",
    headers: { ...dbHeaders(), Prefer: "return=minimal" },
    body: JSON.stringify({ used_at: new Date().toISOString(), telegram_id: telegramId, user_id: userId, token_hash: tokenHash }),
  });
  if (!updated.ok) throw new Error("Could not finish Telegram login");
  return true;
}

async function hasAcceptedTerms(telegramId: number) {
  const rows = await dbGet("aurix_telegram_terms_acceptance?telegram_id=eq." + telegramId +
    "&terms_version=eq." + encodeURIComponent(TERMS_VERSION) + "&select=telegram_id&limit=1");
  return rows.length > 0;
}
async function acceptTerms(telegramId: number) {
  const response = await fetch(SUPABASE_URL + "/rest/v1/aurix_telegram_terms_acceptance", {
    method: "POST",
    headers: { ...dbHeaders(), Prefer: "resolution=merge-duplicates,return=minimal" },
    body: JSON.stringify({ telegram_id: telegramId, terms_version: TERMS_VERSION, accepted_at: new Date().toISOString() }),
  });
  if (!response.ok) throw new Error("Could not save terms acceptance");
}
async function sendTerms(chatId: number) {
  await telegram("sendMessage", {
    chat_id: chatId,
    text: "Условия AURIX Music\n\n" +
      "• Premium: 99 Telegram Stars, доступ на 30 дней.\n" +
      "• Lifetime: 1999 Telegram Stars, постоянный доступ.\n" +
      "• Автоматического продления Premium нет.\n" +
      "• Доступ активируется только после подтверждения успешной оплаты Telegram.\n" +
      "• По вопросам оплаты используйте /paysupport. Возвраты обрабатываются владельцем бота по правилам Telegram.\n\n" +
      "Нажимая «Принимаю условия», вы подтверждаете ознакомление с условиями.",
    reply_markup: { inline_keyboard: [[{ text: "✅ Принимаю условия", callback_data: "accept_terms" }]] },
  });
}
async function getLinkedAccount(telegramId: number) {
  const rows = await dbGet("aurix_telegram_links?telegram_id=eq." + telegramId + "&select=user_id&limit=1");
  return rows[0] || null;
}
async function sendInvoiceForPlan(chatId: number, telegramId: number, plan: "premium" | "lifetime") {
  const linked = await getLinkedAccount(telegramId);
  if (!linked) {
    await telegram("sendMessage", { chat_id: chatId,
      text: "Сначала привяжите Telegram: откройте AURIX → Аккаунт → «Привязать Telegram», затем отправьте /link КОД." });
    return;
  }
  if (!(await hasAcceptedTerms(telegramId))) {
    await sendTerms(chatId);
    return;
  }
  const product = PLAN_CATALOG[plan];
  const existingSubscriptionRows = await dbGet("aurix_subscriptions?user_id=eq." +
    encodeURIComponent(linked.user_id) + "&select=plan,status,current_period_end&limit=1");
  const existingSubscription = existingSubscriptionRows[0];
  if (existingSubscription?.plan === "lifetime" && existingSubscription?.status === "active") {
    await telegram("sendMessage", { chat_id: chatId,
      text: "У вас уже активирован AURIX Lifetime. Повторно покупать Lifetime не нужно — доступ постоянный." });
    return;
  }
  const promoRows = await dbGet("aurix_user_promos?telegram_id=eq." + telegramId +
    "&user_id=eq." + encodeURIComponent(linked.user_id) + "&select=code,discount_percent,plan&limit=1");
  const promo = promoRows[0] && (promoRows[0].plan === "both" || promoRows[0].plan === plan) ? promoRows[0] : null;
  if (promo && Number(promo.discount_percent) === 100) {
    const current = existingSubscription;
    if (current?.plan === "lifetime") {
      await telegram("sendMessage", { chat_id: chatId, text: "У аккаунта уже есть Lifetime." });
      return;
    }
    const end = plan === "premium"
      ? new Date(Math.max(Date.now(), current?.current_period_end ? Date.parse(current.current_period_end) : 0) + 30 * 86400000).toISOString()
      : null;
    const update = await fetch(SUPABASE_URL + "/rest/v1/aurix_subscriptions?on_conflict=user_id", {
      method: "POST",
      headers: { ...dbHeaders(), Prefer: "resolution=merge-duplicates,return=minimal" },
      body: JSON.stringify({ user_id: linked.user_id, plan, status: "active", current_period_end: end, updated_at: new Date().toISOString() }),
    });
    if (!update.ok) {
      await telegram("sendMessage", { chat_id: chatId, text: "Не удалось активировать " + (plan === "lifetime" ? "Lifetime" : "Premium") + ". Попробуйте позже." });
      return;
    }
    const userResponse = await fetch(SUPABASE_URL + "/auth/v1/admin/users/" + linked.user_id, { headers: dbHeaders() });
    if (userResponse.ok) {
      const userData = await userResponse.json();
      await fetch(SUPABASE_URL + "/auth/v1/admin/users/" + linked.user_id, {
        method: "PUT", headers: dbHeaders(),
        body: JSON.stringify({ app_metadata: { ...(userData.user?.app_metadata ?? {}), subscription: plan, subscription_expires_at: end } }),
      });
    }
    await fetch(SUPABASE_URL + "/rest/v1/aurix_user_promos?telegram_id=eq." + telegramId + "&user_id=eq." + encodeURIComponent(linked.user_id), {
      method: "DELETE", headers: dbHeaders(),
    });
    await telegram("sendMessage", { chat_id: chatId, text: plan === "lifetime"
      ? "🎉 Бесплатный AURIX Lifetime активирован навсегда. Оплата не требуется."
      : "🎉 Бесплатный тестовый AURIX Premium активирован на 30 дней. Оплата не требуется." });
    return;
  }
  let amount = 0;
  const payload = "aurix-" + plan + "-" + crypto.randomUUID();
  const expiresAt = new Date(Date.now() + 60 * 60 * 1000).toISOString();
  if (plan === "lifetime") {
    const reserved = await fetch(SUPABASE_URL + "/rest/v1/rpc/aurix_reserve_lifetime_order", {
      method: "POST", headers: dbHeaders(),
      body: JSON.stringify({
        p_payload: payload, p_user_id: linked.user_id, p_telegram_id: telegramId,
        p_expires_at: expiresAt, p_discount_percent: promo ? Number(promo.discount_percent) : 0,
        p_promo_code: promo?.code ?? null,
      }),
    });
    const reservationRows = reserved.ok ? await reserved.json().catch(() => []) : [];
    amount = Number(reservationRows?.[0]?.amount);
    if (!Number.isSafeInteger(amount) || amount < 1) {
      await telegram("sendMessage", { chat_id: chatId, text: "Не удалось зарезервировать цену Lifetime. Попробуйте создать счёт ещё раз." });
      return;
    }
  } else {
    amount = promo ? Math.max(1, Math.floor(product.amount * (100 - Number(promo.discount_percent)) / 100)) : product.amount;
    await dbInsert("aurix_star_orders", {
      payload, user_id: linked.user_id, telegram_id: telegramId, plan,
      currency: "XTR", amount, original_amount: product.amount,
      promo_code: promo?.code ?? null, discount_percent: promo ? Number(promo.discount_percent) : 0,
      status: "pending", expires_at: expiresAt,
    });
  }
  if (promo) {
    await fetch(SUPABASE_URL + "/rest/v1/aurix_user_promos?telegram_id=eq." + telegramId, {
      method: "DELETE", headers: dbHeaders(),
    });
  }
  await telegram("sendInvoice", {
    chat_id: chatId, title: product.title, description: product.description,
    payload, provider_token: "", currency: "XTR",
    prices: [{ label: product.title + (promo ? " · скидка " + promo.discount_percent + "%" : ""), amount }],
    start_parameter: "aurix-" + plan,
  });
}
async function handlePreCheckout(query: any) {
  let ok = false;
  let errorMessage = "Счёт недействителен или истёк. Создайте новый счёт через меню бота.";
  try {
    const rows = await dbGet("aurix_star_orders?payload=eq." + encodeURIComponent(String(query.invoice_payload || "")) +
      "&telegram_id=eq." + Number(query.from?.id || 0) + "&status=eq.pending&select=amount,currency,expires_at,user_id,plan&limit=1");
    const order = rows[0];
    let alreadyLifetime = false;
    if (order?.user_id) {
      const subscriptionRows = await dbGet("aurix_subscriptions?user_id=eq." +
        encodeURIComponent(order.user_id) + "&select=plan,status&limit=1");
      alreadyLifetime = subscriptionRows[0]?.plan === "lifetime" && subscriptionRows[0]?.status === "active";
    }
    ok = !!order && !alreadyLifetime && order.currency === "XTR" && query.currency === "XTR" &&
      order.amount === Number(query.total_amount) && new Date(order.expires_at).getTime() > Date.now();
    if (alreadyLifetime) errorMessage = "У вас уже есть AURIX Lifetime. Повторная покупка не требуется.";
  } catch {
    errorMessage = "Платёжный сервис временно недоступен. Попробуйте позже.";
  }
  await telegram("answerPreCheckoutQuery", {
    pre_checkout_query_id: query.id, ok,
    ...(ok ? {} : { error_message: errorMessage }),
  });
}
async function handleSuccessfulPayment(message: any) {
  const payment = message.successful_payment;
  const response = await fetch(SUPABASE_URL + "/rest/v1/rpc/aurix_finalize_star_payment", {
    method: "POST", headers: dbHeaders(),
    body: JSON.stringify({
      p_payload: String(payment.invoice_payload || ""),
      p_telegram_id: Number(message.from?.id || 0),
      p_currency: String(payment.currency || ""),
      p_amount: Number(payment.total_amount || 0),
      p_charge_id: String(payment.telegram_payment_charge_id || ""),
    }),
  });
  const accepted = response.ok ? await response.json().catch(() => false) : false;
  if (accepted !== true) {
    await telegram("sendMessage", { chat_id: message.chat.id,
      text: "Telegram сообщил об оплате, но автоматическая активация не прошла проверку. Не оплачивайте повторно. Отправьте /paysupport." });
    console.error("Payment finalization failed", response.status);
    return;
  }
  const rows = await dbGet("aurix_star_orders?payload=eq." + encodeURIComponent(String(payment.invoice_payload)) + "&select=plan&limit=1");
  await telegram("sendMessage", { chat_id: message.chat.id,
    text: rows[0]?.plan === "lifetime"
      ? "🎉 Оплата подтверждена! AURIX Lifetime активирован навсегда."
      : "🎉 Оплата подтверждена! AURIX Premium активирован на 30 дней." });
}
async function recordPaymentSupport(message: any) {
  const details = String(message.text || "").replace(/^\/paysupport(?:@\w+)?\s*/i, "").trim();
  if (!details) {
    await telegram("sendMessage", { chat_id: message.chat.id,
      text: "Опишите проблему так: /paysupport Не активировался Premium после оплаты. Не отправляйте пароли или коды входа." });
    return;
  }
  const telegramId = Number(message.from?.id || 0);
  const linked = await getLinkedAccount(telegramId).catch(() => null);
  await dbInsert("aurix_payment_support_requests", {
    telegram_id: telegramId,
    user_id: linked?.user_id ?? null,
    telegram_username: message.from?.username || null,
    message: details.slice(0, 3000),
  });
  await telegram("sendMessage", { chat_id: message.chat.id,
    text: "Запрос зарегистрирован. Сохраните чек Telegram для проверки владельцем AURIX." });
}
async function dbCount(path: string): Promise<number> {
  const response = await fetch(SUPABASE_URL + "/rest/v1/" + path, { method: "HEAD", headers: { ...dbHeaders(), Prefer: "count=exact", Range: "0-0" } });
  if (!response.ok) throw new Error("Database count failed: " + response.status);
  const match = (response.headers.get("content-range") || "").match(/\/(\d+)$/);
  return match ? Number(match[1]) : 0;
}
function profileDate(value: unknown): string {
  if (typeof value !== "string" || !value) return "—";
  const d = new Date(value);
  return Number.isNaN(d.getTime()) ? "—" : d.toLocaleString("ru-RU", { timeZone: "UTC" }) + " UTC";
}
async function sendProfile(chatId: number, telegramId: number) {
  const linked = await getLinkedAccount(telegramId);
  if (!linked?.user_id) {
    await telegram("sendMessage", { chat_id: chatId, text: "👤 Профиль AURIX\n\nTelegram пока не привязан.\nОткройте AURIX → Аккаунт → «Привязать Telegram», затем отправьте /link КОД." });
    return;
  }
  const response = await fetch(SUPABASE_URL + "/auth/v1/admin/users/" + encodeURIComponent(linked.user_id), { headers: { apikey: SUPABASE_SERVICE_ROLE_KEY, Authorization: "Bearer " + SUPABASE_SERVICE_ROLE_KEY } });
  if (!response.ok) throw new Error("Could not load AURIX user profile");
  const user = await response.json();
  const uid = encodeURIComponent(linked.user_id);
  const results = await Promise.all([
    dbGet("aurix_subscriptions?user_id=eq." + uid + "&select=plan,status,created_at,updated_at,current_period_end&limit=1"),
    dbGet("aurix_telegram_links?user_id=eq." + uid + "&select=telegram_username,linked_at&limit=1"),
    dbGet("aurix_star_orders?user_id=eq." + uid + "&status=eq.paid&select=plan,amount,paid_at&order=paid_at.desc&limit=3"),
    dbGet("aurix_listening_history?user_id=eq." + uid + "&select=listened_at&order=listened_at.desc&limit=1"),
    dbCount("aurix_artist_follows?user_id=eq." + uid + "&select=artist_id"),
    dbGet("aurix_devices?user_id=eq." + uid + "&is_active=eq.true&select=device_name,platform,last_seen_at&order=last_seen_at.desc&limit=5")
  ]);
  const subs=results[0], links=results[1], purchases=results[2], listens=results[3], follows=results[4], devices=results[5];
  const sub=subs[0] || null, link=links[0] || null;
  const providers = Array.isArray(user.identities) ? [...new Set(user.identities.map((x: any) => x.provider).filter(Boolean))] : [];
  const names: Record<string,string> = { yandex:"Яндекс", google:"Google", email:"Электронная почта", telegram:"Telegram", apple:"Apple" };
  const method = providers.length ? providers.map((p: string) => names[p] || p).join(", ") : (user.app_metadata?.provider ? (names[user.app_metadata.provider] || user.app_metadata.provider) : "Не определён");
  const plan = sub?.status === "active" && sub?.plan === "lifetime" ? "💎 Lifetime · навсегда" : sub?.status === "active" && sub?.plan === "premium" ? "⭐ Premium" : "Бесплатный";
  const expiry = sub?.status === "active" && sub?.plan === "lifetime" ? "Не истекает" : profileDate(sub?.current_period_end);
  const purchaseText = purchases.length ? purchases.map((p: any) => "• " + (p.plan === "lifetime" ? "Lifetime" : "Premium") + " — " + p.amount + " ⭐ — " + profileDate(p.paid_at)).join("\n") : "Покупок пока нет";
  const deviceText = devices.length ? devices.map((d: any) => "• " + (d.device_name || d.platform || "Устройство") + " · " + profileDate(d.last_seen_at)).join("\n") : "Нет данных об устройствах";
  const display = user.user_metadata?.full_name || user.user_metadata?.name || user.user_metadata?.preferred_username || user.email || "Пользователь AURIX";
  const lines = ["👤 ПРОФИЛЬ AURIX", "", "Имя: " + String(display).slice(0,100), "ID аккаунта: " + linked.user_id, "Способ входа: " + method, "Дата регистрации: " + profileDate(user.created_at), "", "💳 ПОДПИСКА", "Тариф: " + plan, "Статус: " + (sub?.status || "active"), "Действует до: " + expiry, "Создана: " + profileDate(sub?.created_at), "Обновлена: " + profileDate(sub?.updated_at), "", "🔗 TELEGRAM", "Привязка: активна", "Аккаунт: " + (link?.telegram_username ? "@" + link.telegram_username : "привязан"), "Дата привязки: " + profileDate(link?.linked_at), "", "🎧 АКТИВНОСТЬ", "Последнее прослушивание: " + profileDate(listens[0]?.listened_at), "Избранные артисты: " + follows, "", "📱 УСТРОЙСТВА", deviceText, "", "🧾 ПОСЛЕДНИЕ ПОКУПКИ", purchaseText, "", "Полная история покупок: /purchases"];
  await telegram("sendMessage", { chat_id: chatId, text: lines.join("\n") });
}
async function showPurchases(chatId: number, telegramId: number) {
  const rows = await dbGet("aurix_star_orders?telegram_id=eq." + telegramId +
    "&status=eq.paid&select=plan,amount,paid_at&order=paid_at.desc&limit=10");
  if (!rows.length) {
    await telegram("sendMessage", { chat_id: chatId, text: "Подтверждённых покупок пока нет." });
    return;
  }
  const lines = rows.map((row: any) => "• " + (row.plan === "lifetime" ? "Lifetime" : "Premium · 30 дней") +
    " — " + row.amount + " ⭐ — " + new Date(row.paid_at).toLocaleString("ru-RU", { timeZone: "UTC" }) + " UTC");
  await telegram("sendMessage", { chat_id: chatId, text: "История покупок:\n" + lines.join("\n") });
}

async function createTelegramLinkCode(req: Request): Promise<Response> {
  if (!SUPABASE_URL || !SUPABASE_SERVICE_ROLE_KEY) {
    return Response.json({ error: "Server configuration incomplete" }, { status: 503 });
  }
  const authorization = req.headers.get("Authorization") ?? "";
  if (!authorization.startsWith("Bearer ")) {
    return Response.json({ error: "Authentication required" }, { status: 401 });
  }
  const userResponse = await fetch(`${SUPABASE_URL}/auth/v1/user`, {
    headers: {
      apikey: Deno.env.get("SUPABASE_ANON_KEY") ?? "",
      Authorization: authorization,
    },
  });
  if (!userResponse.ok) {
    return Response.json({ error: "Invalid or expired session" }, { status: 401 });
  }
  const user = await userResponse.json();
  if (!user?.id || !user?.email_confirmed_at) {
    return Response.json({ error: "Verified email account required" }, { status: 403 });
  }
  const headers = {
    apikey: SUPABASE_SERVICE_ROLE_KEY,
    Authorization: `Bearer ${SUPABASE_SERVICE_ROLE_KEY}`,
    "Content-Type": "application/json",
  };
  const linkedResponse = await fetch(
    `${SUPABASE_URL}/rest/v1/aurix_telegram_links?user_id=eq.${encodeURIComponent(user.id)}&select=user_id`,
    { headers },
  );
  if (!linkedResponse.ok) {
    return Response.json({ error: "Could not check account link" }, { status: 502 });
  }
  if ((await linkedResponse.json()).length > 0) {
    return Response.json({ error: "Telegram is already linked" }, { status: 409 });
  }
  await fetch(
    `${SUPABASE_URL}/rest/v1/aurix_telegram_link_codes?user_id=eq.${encodeURIComponent(user.id)}&used_at=is.null`,
    { method: "DELETE", headers },
  );
  for (let attempt = 0; attempt < 5; attempt++) {
    const random = new Uint32Array(1);
    crypto.getRandomValues(random);
    const code = String(random[0] % 100000000).padStart(8, "0");
    const insert = await fetch(`${SUPABASE_URL}/rest/v1/aurix_telegram_link_codes`, {
      method: "POST",
      headers: { ...headers, Prefer: "return=minimal" },
      body: JSON.stringify({
        code_hash: await hashCode(code),
        user_id: user.id,
        expires_at: new Date(Date.now() + 10 * 60 * 1000).toISOString(),
      }),
    });
    if (insert.ok) {
      return Response.json({ code, expires_in_seconds: 600 });
    }
    if (insert.status !== 409) {
      return Response.json({ error: "Could not create link code" }, { status: 502 });
    }
  }
  return Response.json({ error: "Please try again" }, { status: 503 });
}

Deno.serve(async (req: Request) => {
  const requestUrl = new URL(req.url);
  if (req.method === "POST" && requestUrl.pathname.endsWith("/link-code")) {
    return await createTelegramLinkCode(req);
  }

  if (req.method === "GET") {
    return Response.json({ ok: true, service: "aurix-telegram-webhook" });
  }

  if (req.method !== "POST") {
    return new Response("Method not allowed", { status: 405 });
  }

  if (!BOT_TOKEN || !WEBHOOK_SECRET) {
    return Response.json({ error: "Server configuration incomplete" }, { status: 503 });
  }

  const suppliedSecret = req.headers.get("X-Telegram-Bot-Api-Secret-Token") ?? "";
  if (!safeEqual(suppliedSecret, WEBHOOK_SECRET)) {
    return new Response("Unauthorized", { status: 401 });
  }

  let update: Record<string, any>;
  try {
    update = await req.json();
  } catch {
    return Response.json({ ok: false, error: "Invalid JSON" }, { status: 400 });
  }

  try {
    if (update.pre_checkout_query) { await handlePreCheckout(update.pre_checkout_query); return Response.json({ ok: true }); }
    const message = update.message;
    if (message?.successful_payment) { await handleSuccessfulPayment(message); return Response.json({ ok: true }); }
    // AURIX_IOS_AUDIO_RELAY_V1: Telegram can resend user-provided audio by file_id.
    // This does not fetch or bypass protected streaming services.
    if (message?.chat?.id && message.audio?.file_id) {
      const audio = message.audio;
      const title = String(audio.title ?? audio.file_name ?? "Аудиофайл AURIX").slice(0, 64);
      const performer = String(audio.performer ?? message.from?.first_name ?? "AURIX").slice(0, 64);
      await telegram("sendAudio", {
        chat_id: message.chat.id,
        audio: audio.file_id,
        title,
        performer,
        caption: "🎧 Файл готов. На iPhone нажми «Поделиться» → «Сохранить в Файлы».",
      });
      return Response.json({ ok: true });
    }
    if (message?.chat?.id && message.document?.file_id &&
        String(message.document.mime_type ?? "").toLowerCase().startsWith("audio/")) {
      const doc = message.document;
      await telegram("sendDocument", {
        chat_id: message.chat.id,
        document: doc.file_id,
        caption: "🎧 Аудиофайл AURIX. На iPhone нажми «Поделиться» → «Сохранить в Файлы».",
      });
      return Response.json({ ok: true });
    }
    if (message?.chat?.id && typeof message.text === "string") {
      const text = message.text.trim();
      const senderId = Number(message.from?.id ?? 0);
      if (String(senderId) === OWNER_TELEGRAM_ID && !text.startsWith("/")) {
        const sessions = await dbGet("aurix_owner_wizard_sessions?telegram_id=eq." + senderId + "&select=state&limit=1");
        const state = sessions[0]?.state;
        if (state?.step) {
          const answer = text.trim();
          let prompt = "";
          if (state.step === "code") {
            const codeValue = answer.toUpperCase();
            if (!/^[A-Z0-9_-]{4,24}$/.test(codeValue)) prompt = "Нужен код 4–24 символа: A-Z, 0-9, _ или -.";
            else { state.code = codeValue; state.step = "limit"; prompt = "Шаг 2/5. Сколько активаций? Число от 1 до 100000."; }
          } else if (state.step === "limit") {
            const n = Number(answer);
            if (!Number.isInteger(n) || n < 1 || n > 100000) prompt = "Введи число от 1 до 100000.";
            else { state.max_uses = n; state.step = "plan"; prompt = "Шаг 3/5. Напиши premium, lifetime или both."; }
          } else if (state.step === "plan") {
            const plan = answer.toLowerCase();
            if (!["premium","lifetime","both"].includes(plan)) prompt = "Напиши premium, lifetime или both.";
            else { state.plan = plan; state.step = "expiry"; prompt = "Шаг 4/5. Укажи срок действия промокода: например 2д 3ч 15м 10с. Можно использовать д/ч/м/с или d/h/m/s. Минимум 1 секунда, максимум 365 дней."; }
          } else if (state.step === "expiry") {
            const durationPattern = /^(?:(\d+)\s*(?:д|дн|день|дня|дней|d)\s*)?(?:(\d+)\s*(?:ч|час|часа|часов|h)\s*)?(?:(\d+)\s*(?:м|мин|минута|минуты|минут|m)\s*)?(?:(\d+)\s*(?:с|сек|секунда|секунды|секунд|s)\s*)?$/i;
            const match = answer.match(durationPattern);
            const parts = match ? match.slice(1).map((v) => Number(v || 0)) : [];
            const totalSeconds = parts.length ? parts[0] * 86400 + parts[1] * 3600 + parts[2] * 60 + parts[3] : 0;
            if (!match || totalSeconds < 1 || totalSeconds > 365 * 86400) prompt = "Неверный срок. Пример: 2д 3ч 15м 10с. Минимум 1 секунда, максимум 365 дней.";
            else { state.expiry_seconds = totalSeconds; state.step = "discount"; prompt = "Шаг 5/5. Скидка в процентах (1–100). 100% доступно для Premium, Lifetime или both."; }
          } else if (state.step === "discount") {
            const n = Number(answer);
            if (!Number.isInteger(n) || n < 1 || n > 100 || (n === 100 && !["premium","lifetime","both"].includes(state.plan))) prompt = "Введи 1–100%; скидка 100% доступна для Premium, Lifetime или both.";
            else {
              try {
                await dbInsert("aurix_promo_codes", { code: state.code, discount_percent: n, max_uses: state.max_uses, plan: state.plan, ios_only: true, active: true, expires_at: new Date(Date.now() + state.expiry_seconds * 1000).toISOString(), created_by_telegram_id: senderId });
                await fetch(SUPABASE_URL + "/rest/v1/aurix_owner_wizard_sessions?telegram_id=eq." + senderId, { method: "DELETE", headers: dbHeaders() });
                await telegram("sendMessage", { chat_id: message.chat.id, text: "Промокод создан: " + state.code + "\nТариф: " + state.plan + "\nСкидка: " + n + "%\nАктиваций: " + state.max_uses + "\nСрок: " + state.expiry_days + " дней." });
                return Response.json({ ok: true });
              } catch { prompt = "Не удалось создать код (возможно, он уже существует). Отправь /promo_cancel и начни заново."; }
            }
          }
          await fetch(SUPABASE_URL + "/rest/v1/aurix_owner_wizard_sessions?on_conflict=telegram_id", { method: "POST", headers: { ...dbHeaders(), Prefer: "resolution=merge-duplicates,return=minimal" }, body: JSON.stringify({ telegram_id: senderId, state, updated_at: new Date().toISOString() }) });
          await telegram("sendMessage", { chat_id: message.chat.id, text: prompt });
          return Response.json({ ok: true });
        }
      }
      if (text === "/ios" || text === "/download") {
        await telegram("sendMessage", {
          chat_id: message.chat.id,
          text: "🍎 Сохранение музыки на iPhone\\n\\nОтправь сюда аудиофайл, который у тебя есть право сохранять. Бот вернёт его как аудио. Затем нажми «Поделиться» → «Сохранить в Файлы».\\n\\nБот не скачивает защищённые потоки из Яндекс Музыки и других сервисов."
        });
      } else if (text === "/start" || text.startsWith("/start ")) {
        const startArg = text.split(/\s+/)[1] ?? "";
        if (startArg === "buy_premium") await sendInvoiceForPlan(message.chat.id, Number(message.from?.id ?? 0), "premium");
        else if (startArg === "buy_lifetime") await sendInvoiceForPlan(message.chat.id, Number(message.from?.id ?? 0), "lifetime");
        else await sendMenu(message.chat.id);
      } else if (text === "/link" || text.startsWith("/link ")) {
        const code = text.split(/\s+/)[1] ?? "";
        if (!/^\d{8}$/.test(code)) {
          await telegram("sendMessage", {
            chat_id: message.chat.id,
            text: "Чтобы привязать аккаунт, открой AURIX Music, создай код привязки и отправь сюда: /link 12345678. Код действует 10 минут.",
          });
        } else {
          let loginCompleted = false;
          try {
            loginCompleted = await completeTelegramLogin(code, Number(message.from?.id ?? 0), message.from?.username);
          } catch (error) {
            console.error("Telegram login bridge failed", String(error));
          }
          if (loginCompleted) {
            await telegram("sendMessage", { chat_id: message.chat.id, text: "✅ Вход AURIX подтверждён! Вернитесь в приложение — аккаунт подключится автоматически." });
          } else {
            const linked = await linkTelegramAccount(code, Number(message.from?.id ?? 0), typeof message.from?.username === "string" ? message.from.username : undefined);
            await telegram("sendMessage", {
              chat_id: message.chat.id,
              text: linked
                ? "✅ Telegram успешно привязан к аккаунту AURIX Music."
                : "❌ Код недействителен, истёк или аккаунт уже привязан. Создай новый код в приложении.",
            });
          }
        }
      } else if (text === "/owner") {
        if (String(message.from?.id ?? "") !== OWNER_TELEGRAM_ID) {
          await telegram("sendMessage", { chat_id: message.chat.id, text: "Команда доступна только OWNER." });
        } else {
          await telegram("sendMessage", { chat_id: message.chat.id,
            text: "👑 AURIX OWNER\n\n/grant ID premium ДНЕЙ — выдать Premium\n/grant ID lifetime — выдать Lifetime\n/revoke ID — снять подписку\n/promos — список промокодов\n/promo_create — мастер промокодов\n/promo_cancel — отменить мастер\n/support — входящие обращения\n/reply ID ТЕКСТ — ответить на обращение\n/promo_off CODE — отключить промокод" });
        }
      } else if (text.startsWith("/grant ")) {
        if (String(message.from?.id ?? "") !== OWNER_TELEGRAM_ID) {
          await telegram("sendMessage", { chat_id: message.chat.id, text: "Команда доступна только OWNER." });
        } else {
          const parts = text.trim().split(/\s+/);
          const targetId = Number(parts[1]);
          const plan = String(parts[2] ?? "");
          const days = Number(parts[3] ?? 30);
          if (!Number.isSafeInteger(targetId) || targetId <= 0 || !["premium","lifetime"].includes(plan) ||
              (plan === "premium" && (!Number.isInteger(days) || days < 1 || days > 3650))) {
            await telegram("sendMessage", { chat_id: message.chat.id,
              text: "Формат: /grant TELEGRAM_ID premium ДНЕЙ\nИли: /grant TELEGRAM_ID lifetime" });
          } else {
            const linked = await getLinkedAccount(targetId);
            if (!linked) {
              await telegram("sendMessage", { chat_id: message.chat.id, text: "Этот Telegram не привязан к аккаунту AURIX." });
            } else {
              const end = plan === "lifetime" ? null : new Date(Date.now() + days * 86400000).toISOString();
              const currentRows = await dbGet("aurix_subscriptions?user_id=eq." + encodeURIComponent(linked.user_id) + "&select=plan,current_period_end&limit=1");
              const current = currentRows[0];
              const finalPlan = current?.plan === "lifetime" ? "lifetime" : plan;
              const finalEnd = finalPlan === "lifetime" ? null :
                new Date(Math.max(Date.now(), current?.current_period_end ? Date.parse(current.current_period_end) : 0) + days * 86400000).toISOString();
              await fetch(SUPABASE_URL + "/rest/v1/aurix_subscriptions?on_conflict=user_id", {
                method: "POST", headers: { ...dbHeaders(), Prefer: "resolution=merge-duplicates,return=minimal" },
                body: JSON.stringify({ user_id: linked.user_id, plan: finalPlan, status: "active", current_period_end: finalEnd, updated_at: new Date().toISOString() }),
              });
              const userResponse = await fetch(SUPABASE_URL + "/auth/v1/admin/users/" + linked.user_id, { headers: dbHeaders() });
              if (userResponse.ok) {
                const userData = await userResponse.json();
                await fetch(SUPABASE_URL + "/auth/v1/admin/users/" + linked.user_id, {
                  method: "PUT", headers: dbHeaders(),
                  body: JSON.stringify({ app_metadata: { ...(userData.user?.app_metadata ?? {}), subscription: finalPlan, subscription_expires_at: finalEnd } }),
                });
              }
              await telegram("sendMessage", { chat_id: message.chat.id,
                text: "✅ Выдано: " + finalPlan.toUpperCase() + (finalEnd ? " до " + new Date(finalEnd).toLocaleDateString("ru-RU") : " навсегда") + ". Аккаунт обновлён." });
            }
          }
        }
      } else if (text.startsWith("/revoke ")) {
        if (String(message.from?.id ?? "") !== OWNER_TELEGRAM_ID) {
          await telegram("sendMessage", { chat_id: message.chat.id, text: "Команда доступна только OWNER." });
        } else {
          const targetId = Number(text.trim().split(/\s+/)[1]);
          const linked = Number.isSafeInteger(targetId) && targetId > 0 ? await getLinkedAccount(targetId) : null;
          if (!linked) {
            await telegram("sendMessage", { chat_id: message.chat.id, text: "Telegram ID не найден или не привязан." });
          } else {
            await fetch(SUPABASE_URL + "/rest/v1/aurix_subscriptions?user_id=eq." + encodeURIComponent(linked.user_id), {
              method: "PATCH", headers: dbHeaders(),
              body: JSON.stringify({ plan: "free", status: "inactive", current_period_end: null, updated_at: new Date().toISOString() }),
            });
            const userResponse = await fetch(SUPABASE_URL + "/auth/v1/admin/users/" + linked.user_id, { headers: dbHeaders() });
            if (userResponse.ok) {
              const userData = await userResponse.json();
              await fetch(SUPABASE_URL + "/auth/v1/admin/users/" + linked.user_id, {
                method: "PUT", headers: dbHeaders(),
                body: JSON.stringify({ app_metadata: { ...(userData.user?.app_metadata ?? {}), subscription: "free", subscription_expires_at: null } }),
              });
            }
            await telegram("sendMessage", { chat_id: message.chat.id, text: "Подписка снята. Аккаунт переведён на Free." });
          }
        }
      } else if (text === "/promos") {
        if (String(message.from?.id ?? "") !== OWNER_TELEGRAM_ID) {
          await telegram("sendMessage", { chat_id: message.chat.id, text: "Команда доступна только OWNER." });
        } else {
          const rows = await dbGet("aurix_promo_codes?select=code,discount_percent,max_uses,uses_count,plan,active,expires_at&order=created_at.desc&limit=20");
          const lines = rows.map((r: any) => r.code + " — " + r.discount_percent + "%; " + r.uses_count + "/" + r.max_uses +
            "; " + r.plan + "; " + (r.active ? "активен" : "выключен"));
          await telegram("sendMessage", { chat_id: message.chat.id, text: lines.length ? "Промокоды AURIX:\n" + lines.join("\n") : "Промокодов пока нет." });
        }
      } else if (text === "/support") {
        if (String(message.from?.id ?? "") !== OWNER_TELEGRAM_ID) await telegram("sendMessage", { chat_id: message.chat.id, text: "Команда доступна только OWNER." });
        else {
          const rows = await dbGet("aurix_payment_support_requests?select=id,telegram_id,telegram_username,message,created_at,status&status=in.(open,in_progress)&order=created_at.desc&limit=20");
          if (!rows.length) await telegram("sendMessage", { chat_id: message.chat.id, text: "Открытых обращений нет." });
          else for (const item of rows) {
            const who = item.telegram_username ? "@" + item.telegram_username : (item.telegram_id ? "Telegram ID " + item.telegram_id : "аккаунт AURIX");
            await telegram("sendMessage", { chat_id: message.chat.id, text: "Обращение " + item.id + "\n" + who + "\n" + item.status + "\n\n" + String(item.message).slice(0, 2500) });
          }
        }
      } else if (text.startsWith("/reply ")) {
        if (String(message.from?.id ?? "") !== OWNER_TELEGRAM_ID) await telegram("sendMessage", { chat_id: message.chat.id, text: "Команда доступна только OWNER." });
        else {
          const parts = text.trim().split(" ");
          const requestId = String(parts[1] || "");
          const replyText = text.trim().slice(("/reply " + requestId).length).trim();
          if (!/^[0-9a-f-]{36}$/i.test(requestId) || !replyText) await telegram("sendMessage", { chat_id: message.chat.id, text: "Формат: /reply ID_ОБРАЩЕНИЯ текст ответа" });
          else {
            const rows = await dbGet("aurix_payment_support_requests?id=eq." + encodeURIComponent(requestId) + "&select=id,telegram_id&limit=1");
            if (!rows[0]?.telegram_id) await telegram("sendMessage", { chat_id: message.chat.id, text: "Обращение не найдено или нет Telegram для ответа." });
            else {
              await telegram("sendMessage", { chat_id: Number(rows[0].telegram_id), text: "Ответ поддержки AURIX:\n\n" + replyText.slice(0, 3500) });
              await fetch(SUPABASE_URL + "/rest/v1/aurix_payment_support_requests?id=eq." + encodeURIComponent(requestId), { method: "PATCH", headers: dbHeaders(), body: JSON.stringify({ status: "resolved" }) });
              await telegram("sendMessage", { chat_id: message.chat.id, text: "Ответ отправлен, обращение закрыто." });
            }
          }
        }
      } else if (text.startsWith("/promo_off ")) {
        if (String(message.from?.id ?? "") !== OWNER_TELEGRAM_ID) {
          await telegram("sendMessage", { chat_id: message.chat.id, text: "Команда доступна только OWNER." });
        } else {
          const code = String(text.trim().split(/\s+/)[1] ?? "").toUpperCase();
          const response = await fetch(SUPABASE_URL + "/rest/v1/aurix_promo_codes?code=eq." + encodeURIComponent(code), {
            method: "PATCH", headers: dbHeaders(), body: JSON.stringify({ active: false }),
          });
          await telegram("sendMessage", { chat_id: message.chat.id,
            text: response.ok ? "Промокод " + code + " отключён." : "Не удалось отключить промокод." });
        }
      } else if (text === "/promo_create") {
        if (String(message.from?.id ?? "") !== OWNER_TELEGRAM_ID) {
          await telegram("sendMessage", { chat_id: message.chat.id, text: "Команда доступна только OWNER." });
        } else {
          await fetch(SUPABASE_URL + "/rest/v1/aurix_owner_wizard_sessions?on_conflict=telegram_id", {
            method: "POST", headers: { ...dbHeaders(), Prefer: "resolution=merge-duplicates,return=minimal" },
            body: JSON.stringify({ telegram_id: Number(message.from.id), state: { step: "code" }, updated_at: new Date().toISOString() }),
          });
          await telegram("sendMessage", { chat_id: message.chat.id, text: "Шаг 1/5. Отправь код промокода (4–24 символа: A-Z, 0-9, _ или -)." });
        }
      } else if (text === "/promo_cancel") {
        if (String(message.from?.id ?? "") === OWNER_TELEGRAM_ID) {
          await fetch(SUPABASE_URL + "/rest/v1/aurix_owner_wizard_sessions?telegram_id=eq." + Number(message.from.id), { method: "DELETE", headers: dbHeaders() });
          await telegram("sendMessage", { chat_id: message.chat.id, text: "Создание промокода отменено." });
        }
      } else if (text.startsWith("/promo ")) {
        const parts = text.trim().split(/\s+/);
        const code = String(parts[1] ?? "").toUpperCase();
        const plan = String(parts[2] ?? "both");
        const linked = await getLinkedAccount(Number(message.from?.id ?? 0));
        if (!linked) {
          await telegram("sendMessage", { chat_id: message.chat.id, text: "Сначала войдите в AURIX и привяжите Telegram." });
        } else if (!/^[A-Z0-9_-]{4,24}$/.test(code) || !["premium","lifetime","both"].includes(plan)) {
          await telegram("sendMessage", { chat_id: message.chat.id, text: "Формат: /promo КОД [premium|lifetime|both]" });
        } else {
          const response = await fetch(SUPABASE_URL + "/rest/v1/rpc/aurix_apply_promo", {
            method: "POST", headers: dbHeaders(),
            body: JSON.stringify({ p_code: code, p_telegram_id: Number(message.from.id), p_user_id: linked.user_id, p_plan: plan }),
          });
          const discount = response.ok ? Number(await response.json()) : 0;
          await telegram("sendMessage", { chat_id: message.chat.id,
            text: discount > 0
              ? "✅ Промокод применён: скидка " + discount + "%. Теперь нажмите Купить Premium или Lifetime в меню. Код одноразовый."
              : "❌ Код недействителен, истёк, исчерпал лимит или уже использован." });
        }
      } else if (text === "/profile") {
        await sendProfile(message.chat.id, Number(message.from?.id ?? 0));
      } else if (text === "/terms") {
        await sendTerms(message.chat.id);
      } else if (text === "/paysupport" || text.startsWith("/paysupport ")) {
        await recordPaymentSupport(message);
      } else if (text === "/buy_premium") {
        await sendInvoiceForPlan(message.chat.id, Number(message.from?.id ?? 0), "premium");
      } else if (text === "/buy_lifetime") {
        await sendInvoiceForPlan(message.chat.id, Number(message.from?.id ?? 0), "lifetime");
      } else if (text === "/help") {
        await telegram("sendMessage", {
          chat_id: message.chat.id,
          text: "AURIX Music Bot\n/start — открыть меню\n/profile — профиль и подписка\n/purchases — история покупок\n/help — помощь",
          reply_markup: menu,
        });
      } else {
        await telegram("sendMessage", {
          chat_id: message.chat.id,
          text: "Используй /start, чтобы открыть меню AURIX Music.",
          reply_markup: menu,
        });
      }
    }

    const callback = update.callback_query;
    if (callback?.id) {
      try {
      const data = String(callback.data ?? "");
      const chatId = callback.message?.chat?.id;
      const telegramId = Number(callback.from?.id ?? 0);
      if (data === "buy_premium" || data === "buy_lifetime") {
        await answerCallbackSafely(callback.id, { text: "Готовим счёт Telegram Stars…" });
        if (chatId) await sendInvoiceForPlan(chatId, telegramId, data === "buy_premium" ? "premium" : "lifetime");
      } else if (data === "terms") {
        await answerCallbackSafely(callback.id);
        if (chatId) await sendTerms(chatId);
      } else if (data === "accept_terms") {
        await acceptTerms(telegramId);
        await answerCallbackSafely(callback.id, { text: "Условия приняты." });
        if (chatId) await sendMenu(chatId);
      } else if (data === "purchases") {
        await answerCallbackSafely(callback.id);
        if (chatId) await showPurchases(chatId, telegramId);
      } else if (data === "account") {
        await answerCallbackSafely(callback.id);
        if (chatId) await sendProfile(chatId, telegramId);
      } else if (data === "support") {
        await answerCallbackSafely(callback.id, { text: "Для обращения используйте /paysupport и опишите проблему.", show_alert: true });
      } else {
        await answerCallbackSafely(callback.id, { text: "Неизвестная команда" });
      }
      } catch (error) {
        console.error("Callback processing failed", String(error));
        await answerCallbackSafely(callback.id, { text: "Не удалось выполнить действие. Попробуйте ещё раз.", show_alert: true });
        if (callback.message?.chat?.id) {
          await telegram("sendMessage", { chat_id: callback.message.chat.id, text: "Возникла ошибка при обработке кнопки. Напишите /start и попробуйте снова." }).catch((e) => console.error("Callback error notification failed", String(e)));
        }
      }
    }

    return Response.json({ ok: true });
  } catch (error) {
    console.error("Telegram update processing failed", String(error));
    return Response.json({ ok: false, error: "Update processing failed" }, { status: 200 });
  }
});