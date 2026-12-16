/* Все цены, часы, контакты и сезон — здесь. Остальные файлы берут данные отсюда.
   Цены — с карточек Яндекс Карт и 2ГИС на 7 декабря 2026. */
window.LB = {
  name: 'Лайк Байк',
  phone: '+7 (937) 151-73-11',
  tel: '+79371517311',
  wa: '79371517311',
  address: 'Уфа, 50 лет СССР, 9',
  coords: [54.757539, 56.001965],
  route: 'https://yandex.ru/maps/?rtext=~54.757539%2C56.001965&rtt=auto',
  hours: 'Пн–чт 12:00–24:00, пт–вс 11:00–24:00',
  priceDate: '7 декабря 2026',

  // Сезон при первом заходе: зима с 1 ноября по 31 марта (месяц с 1)
  winterMonths: [11, 12, 1, 2, 3],

  winter: {
    base: { board: 1100, ski: 1100 },
    add: {
      helmet: { name: 'шлем', price: 300 },
      goggles: { name: 'очки', price: 300 },
      gloves: { name: 'перчатки', price: 250 },
      poles: { name: 'палки', price: 250, only: 'ski' },
      back: { name: 'защита копчика', price: 600 },
    },
    wear: {
      none: { name: '', price: 0 },
      suit: { name: 'костюм', price: 1100 },
      jacket: { name: 'куртка', price: 800 },
    },
    firstTime: {
      board: ['helmet', 'goggles', 'gloves', 'back'],
      ski: ['helmet', 'goggles', 'gloves', 'poles'],
      wear: 'suit',
    },
    service: { edgeBoard: 1000, edgeSki: 1500, wax: 1000, bothBoard: 1800, bothSki: 2200 },
  },

  summer: {
    items: {
      bike: { name: 'велосипед', label: 'Велосипед', hour: 250, hint5: 'bikeDay' },
      vip: { name: 'VIP-велосипед', label: 'VIP-велосипед', hour: 350, hint5: 'bikeDay' },
      child: { name: 'велосипед с детским креслом', label: 'С детским креслом', hour: 400, hint5: 'bikeDay' },
      ebike: { name: 'электровелосипед', label: 'Электровелосипед', hour: 500, hint5: 'ebikeDay' },
      scooter: { name: 'электросамокат', label: 'Электросамокат', hour: 400 },
      sup: { name: 'сап', label: 'Сап', day: 1300 },
    },
    hints: {
      bikeDay: 'Спросите цену за сутки: 1 200–1 700 ₽, зависит от модели',
      ebikeDay: 'Пять часов стоят как сутки, 2 500 ₽',
    },
    courier: { week: 3800, month: 13500 },
  },

  workshop: {
    fullService: 3500,
    parts: {
      fork: { label: 'Вилка с блокировкой', price: '6 000 ₽' },
      grip: { label: 'Грипсы', price: '1 200 ₽' },
      caliper: { label: 'Калипер Zoom', price: '1 900 ₽', extra: 'настроить тормоз 250 ₽' },
      bb: { label: 'Каретка Shimano', price: '1 500 ₽' },
      pedal: { label: 'Педали', price: 'от 750 ₽' },
      chain: { label: 'Цепь KMC', price: '2 500 ₽' },
      derailleur: { label: 'Переключатель', price: 'настроить 350 ₽' },
    },
  },
};

/* Деньги: 1100 → «1 100 ₽» (неразрывный пробел; toLocaleString не группирует четыре знака) */
window.LB.rub = (n) => String(Math.round(n)).replace(/\B(?=(\d{3})+(?!\d))/g, '\u00A0') + '\u00A0₽';
window.LB.waLink = (text) => `https://wa.me/${window.LB.wa}?text=${encodeURIComponent(text)}`;
