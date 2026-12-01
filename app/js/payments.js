// Оплата. Сейчас — демо (мок). Точка подключения ЮKassa описана ниже.
//
// ===== Как подключить ЮKassa (план) =====
// 1. Бэкенд (любой: Node/Python) с секретным ключом магазина ЮKassa (shopId + secretKey).
//    Ключ НИКОГДА не кладём во фронтенд.
// 2. Эндпоинт POST {CONFIG.payment.createPaymentEndpoint}
//      body: { userId, email }
//    Бэкенд вызывает POST https://api.yookassa.ru/v3/payments
//      { amount:{ value:"399.00", currency:"RUB" }, capture:true,
//        confirmation:{ type:"redirect", return_url:"<siteUrl>app/#paid" },
//        description:"Доступ навсегда", metadata:{ userId },
//        receipt:{ ... } }           // чек 54-ФЗ (или чек «Мой налог» для самозанятого)
//      с заголовком Idempotence-Key и возвращает { confirmation_url }.
// 3. Фронтенд делает location.href = confirmation_url (страница ЮKassa: карта, СБП, SberPay).
// 4. ЮKassa шлёт webhook `payment.succeeded` на бэкенд → бэкенд помечает пользователя paid=true.
// 5. После возврата на #paid фронтенд запрашивает статус у бэкенда (GET /api/me) и снимает пейволл.
//    Доверять можно только статусу с бэкенда, не параметрам в URL.
import { CONFIG, priceLabel } from '../../config.js';

export async function startPayment({ userId = 'local', email = '' } = {}) {
  const ep = CONFIG.payment.createPaymentEndpoint;
  if (ep) {
    const res = await fetch(ep, { method: 'POST', headers: { 'Content-Type': 'application/json' }, body: JSON.stringify({ userId, email }) });
    if (!res.ok) throw new Error('Не удалось создать платёж');
    const { confirmation_url } = await res.json();
    location.href = confirmation_url;
    return { redirected: true };
  }
  // Демо-режим: без реальных денег.
  const ok = confirm(`Демо-оплата ${priceLabel()}.\n\nВ рабочей версии здесь откроется страница ЮKassa (карта или СБП).\n\nОтметить доступ как оплаченный?`);
  return { paid: ok };
}
