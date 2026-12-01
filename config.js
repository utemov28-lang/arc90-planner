// Единый конфиг продукта. Меняйте название, цену и контакты ТОЛЬКО здесь.
// Лендинг и приложение подставляют значения в элементы с атрибутом data-cfg.
export const CONFIG = {
  productName: 'Фокус 90',            // рабочее название (варианты — в README)
  tagline: '90 дней. Одно главное дело в день.',
  arcLength: 90,                    // длина арки в днях
  trialDays: 7,                     // бесплатный период
  price: 399,                       // ЧЕРНОВИК цены, разовая оплата
  currency: '₽',
  priceIsDraft: true,               // показывает пометку «черновик» рядом с ценой
  refundDays: 7,                    // возврат в течение N дней после оплаты
  supportEmail: 'hello@example.com',// заменить на почту на своём домене
  siteUrl: 'https://utemov28-lang.github.io/arc90-planner/',
  payment: {
    provider: 'yookassa',
    // URL бэкенда, который создаёт платёж ЮKassa и возвращает confirmation_url.
    // Пока null — работает демо-оплата (см. app/js/payments.js).
    createPaymentEndpoint: null,
  },
};

export const priceLabel = () => `${CONFIG.price.toLocaleString('ru-RU')} ${CONFIG.currency}`;

/** Подставляет значения конфига в [data-cfg="key"] внутри root. */
export function applyConfig(root = document) {
  const map = {
    name: CONFIG.productName,
    tagline: CONFIG.tagline,
    days: CONFIG.arcLength,
    trial: CONFIG.trialDays,
    price: priceLabel(),
    refund: CONFIG.refundDays,
    email: CONFIG.supportEmail,
  };
  root.querySelectorAll('[data-cfg]').forEach((el) => {
    const v = map[el.dataset.cfg];
    if (v !== undefined) el.textContent = v;
  });
  root.querySelectorAll('a[data-cfg-mail]').forEach((a) => {
    a.href = `mailto:${CONFIG.supportEmail}`;
    a.textContent = CONFIG.supportEmail;
  });
  root.querySelectorAll('[data-cfg-draft]').forEach((el) => {
    el.hidden = !CONFIG.priceIsDraft;
  });
  if (document.title.includes('{name}')) document.title = document.title.replaceAll('{name}', CONFIG.productName);
}
