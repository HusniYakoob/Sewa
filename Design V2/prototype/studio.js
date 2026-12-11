Object.assign(symbols,{
  sun:'<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  moon:'<path d="M20.5 15A9 9 0 0 1 9 3.5 9 9 0 1 0 20.5 15z"/>',
  monitor:'<rect x="3" y="4" width="18" height="13" rx="2"/><path d="M12 17v4m-4 0h8"/>',
  dashboard:'<rect x="3" y="3" width="18" height="18" rx="3"/><path d="M3 10h18m-7 0v11"/>',
  camera:'<path d="M3 7h4l2-3h6l2 3h4v13H3z"/><circle cx="12" cy="13" r="3.5"/>',
  alert:'<path d="M12 3 2 21h20Z"/><path d="M12 9v5m0 3h.01"/>',
  info:'<circle cx="12" cy="12" r="9"/><path d="M12 10v6m0-9h.01"/>',
  bars:'<path d="M4 20h16M6 16v-4m6 4V5m6 11V9"/>',
  pie:'<path d="M11 3v10h10A9 9 0 1 1 11 3Zm3 0a8 8 0 0 1 7 7h-7Z"/>',
  spark:'<path d="M13 2c0 6 3 9 9 9-6 0-9 3-9 9 0-6-3-9-9-9 6 0 9-3 9-9ZM4 14v6m-3-3h6"/>',
  arrows:'<path d="M4 7h16m-4-4 4 4-4 4M20 17H4m4-4-4 4 4 4"/>',
  slider:'<path d="M4 7h8m4 0h4M4 17h4m4 0h8"/><circle cx="14" cy="7" r="2"/><circle cx="10" cy="17" r="2"/>',
  book:'<path d="M12 5v15m0-15C9 3 6 3 3 4v15c3-1 6-1 9 1 3-2 6-2 9-1V4c-3-1-6-1-9 1Z"/>',
  chevronLeft:'<path d="m15 6-6 6 6 6"/>',
  chevronRight:'<path d="m9 6 6 6-6 6"/>',
  share:'<path d="M12 16V3m-4 4 4-4 4 4M5 11v10h14V11"/>',
  eye:'<path d="M2 12s4-7 10-7 10 7 10 7-4 7-10 7S2 12 2 12Z"/><circle cx="12" cy="12" r="3"/>',
  eyeOff:'<path d="m3 3 18 18M10 5c.7-.2 1.3-.2 2-.2 6 0 10 7.2 10 7.2a16 16 0 0 1-3 3.6M6 6.5A19 19 0 0 0 2 12s4 7 10 7c1.4 0 2.6-.3 3.8-.8M10 10a3 3 0 0 0 4 4"/>',
});
const themeOptions = [['light','Light','sun'],['dark','Dark','moon'],['system','System','monitor']];
const themeQuery = matchMedia('(prefers-color-scheme: dark)');
function rememberedTheme() {
  try { return localStorage.getItem('sewa-preview-theme') || 'system'; }
  catch { return 'system'; }
}
Object.assign(state,{
  theme:rememberedTheme(), periods:'Week', chartIndex:3, chartMode:'bars', calendarDay:10, calendarMonth:11, calendarYear:2026,
  packages:{}, quickPackages:{}, adDraft:{}, preferences:new Set(['Booking updates','Messages']),
  demoValues:{toggle:true,rating:4,expanded:false}, completedCelebration:false,
});
function resolvedTheme() { return state.theme === 'system' ? (themeQuery.matches ? 'dark' : 'light') : state.theme; }
function themeSwitch(compact = false) {
  const dark = resolvedTheme() === 'dark';
  return '<button class="theme-switch' + (compact ? ' compact-switch' : '') +
    '" data-action="theme-switch" type="button" role="switch" aria-checked="' + dark + '" aria-label="Dark mode">' +
    (compact ? '' : '<span>Dark mode</span>') + '<span class="switch-track"><span class="switch-knob">' +
    icon(dark ? 'moon' : 'sun') + '</span></span></button>';
}
function themePicker() {
  return '<div class="theme-picker">' + themeSwitch() + '<div class="segmented" aria-label="Appearance preference">' +
    themeOptions.map(([key,label,symbol]) => '<button type="button" data-action="theme-preference" data-value="' + key +
      '" aria-pressed="' + (state.theme === key) + '">' + icon(symbol) + escape(label) + '</button>').join('') + '</div></div>';
}
function applyTheme(theme) {
  if (themeOptions.some(option => option[0] === theme)) state.theme = theme;
  document.documentElement.dataset.theme = resolvedTheme();
  document.documentElement.style.colorScheme = resolvedTheme();
  document.querySelector('meta[name=theme-color]').content = resolvedTheme() === 'dark' ? '#151714' : '#ffffff';
  try { localStorage.setItem('sewa-preview-theme',state.theme); } catch {}
  document.querySelectorAll('.theme-switch').forEach(button => {
    const dark = resolvedTheme() === 'dark';
    button.setAttribute('aria-checked',String(dark));
    button.querySelector('.switch-knob').innerHTML = icon(dark ? 'moon' : 'sun');
    paintIcons(button);
  });
  document.querySelectorAll('[data-action=theme-preference]').forEach(button => button.setAttribute('aria-pressed',String(button.dataset.value === state.theme)));
}
themeQuery.addEventListener('change',() => { if (state.theme === 'system') applyTheme('system'); });

const sellerInfo = {
  nadeesha:{initials:'NP',jobs:112,since:'2023',bio:'I help Colombo households keep their spaces in good shape, from quick apartment resets to detailed move-out cleans.', reply:'Usually replies in 1 hour', skills:['Apartments','Deep cleans','Move-out cleans'], slots:['Sat, 12 Dec','Sun, 13 Dec']},
  imran:{initials:'IF',jobs:79,since:'2022',bio:'I work on everyday plumbing repairs around Colombo, with a clear explanation before I replace any parts.',reply:'Usually replies in 2 hours',skills:['Tap repairs','Leaking fittings'],slots:['Sat, 12 Dec','Mon, 14 Dec']},
  tharushi:{initials:'TS',jobs:61,since:'2024',bio:'I install and repair small home fixtures and check each installation before leaving.',reply:'Usually replies in 3 hours',skills:['Lighting','Ceiling fans'],slots:['Sun, 13 Dec','Mon, 14 Dec']},
  akila:{initials:'AD',jobs:54,since:'2023',bio:'I paint rooms and refresh walls with careful preparation and tidy finishes.',reply:'Usually replies in 2 hours',skills:['Interior paint','Wall touch-ups'],slots:['Sat, 12 Dec','Sun, 13 Dec']},
  sameer:{initials:'SJ',jobs:40,since:'2024',bio:'I service split AC units and explain any follow-up work before you book it.',reply:'Usually replies in 3 hours',skills:['AC maintenance','Filter cleaning'],slots:['Mon, 14 Dec']},
  malini:{initials:'MF',jobs:51,since:'2023',bio:'I care for small gardens, balconies and courtyards around Nugegoda.',reply:'Usually replies in 2 hours',skills:['Plant care','Pruning'],slots:['Sat, 12 Dec']},
  ravin:{initials:'RJ',jobs:32,since:'2024',bio:'I help with small moves, careful loading and bulky items.',reply:'Usually replies in 4 hours',skills:['Packing','Small moves'],slots:['Sun, 13 Dec']},
};
function servicePackages(seller) {
  return [
    {id:'basic',name:'Basic',price:seller.price - 900,duration:'Short visit',detail:'A limited version of this service. Agree on the exact item before the visit.'},
    {id:'standard',name:'Standard',price:seller.price,duration:seller.duration,detail:seller.description},
    {id:'premium',name:'Premium',price:seller.price + 1600,duration:seller.category === 'painting' ? '5 hours' : 'Longer visit',detail:'More time for the same service. Confirm the additional work with your seller before the visit.'},
  ];
}
function selectedPackage(seller) {
  const packages = servicePackages(seller);
  return packages.find(option => option.id === (state.packages[seller.id] || 'standard')) || packages[1];
}
function servicePrice(seller) { return selectedPackage(seller).price; }
function ratings(seller) { return '<span class="rating">' + icon('star') + '<b>' + seller.rating + '</b> <span>(' + seller.reviews + ')</span></span>'; }
function disclosure(label, content) {
  return '<details class="card detail-disclosure"><summary>' + escape(label) + '</summary>' + content + '</details>';
}
function bookmark(seller, size = '') {
  return '<button class="icon-button save ' + size + '" data-action="save" data-value="' + seller.id +
    '" aria-label="Save ' + escape(seller.firm) + '" aria-pressed="' + state.saved.has(seller.id) + '">' + icon('heart') + '</button>';
}
function sellerCard(seller, style = '') {
  const info = sellerInfo[seller.id];
  return '<article class="seller-card market-card ' + style + '"><div class="market-image"><a href="' + href('service',seller.id) +
    '" class="market-art" aria-label="View ' + escape(seller.service) + ' from ' + escape(seller.firm) + '">' + image(seller.category,'cover') + '</a>' +
    (seller.featured ? '<span class="market-sponsored">Sponsored · Demo</span>' : '') + bookmark(seller) + '</div>' +
    '<div class="market-body"><a class="market-seller" href="' + href('provider',seller.id) + '">' + avatar(seller) +
    '<span><b>' + escape(seller.name) + '</b><small>' + escape(seller.area) + '</small></span>' + icon('shield') + '</a>' +
    '<a class="market-title" href="' + href('service',seller.id) + '"><h3>' + escape(seller.service) + '</h3><span>' + escape(seller.firm) + '</span></a>' +
    '<div class="market-meta"><strong>' + money(seller.price) + '</strong>' + ratings(seller) + '</div>' +
    '<div class="market-footer"><span>' + icon('calendar') + escape(info.slots[0]) + '</span>' +
    '<button type="button" class="text-link" data-action="quick-view" data-value="' + seller.id + '">Quick view</button></div></div></article>';
}
function packageOptions(seller) {
  const selected = selectedPackage(seller);
  return '<fieldset class="packages"><legend class="sr-only">Service package</legend>' + servicePackages(seller).map(option =>
    '<button class="package-option" type="button" data-action="package" data-value="' + seller.id + '/' + option.id + '" aria-pressed="' + (selected.id === option.id) +
    '"><span><b>' + escape(option.name) + '</b><small>' + escape(option.duration) + '</small></span><strong>' + money(option.price) + '</strong>' +
    '<span class="radio-mark"></span></button>').join('') + '</fieldset><p class="small shade compact">' + escape(selected.detail) + '</p>';
}
function openQuickView(seller) {
  openModal(seller.service,'<div class="quick-preview" data-seller="' + seller.id + '">' + image(seller.category,'quick-art') +
    '<div class="quick-profile">' + profile(seller,sellerInfo[seller.id].reply) + ratings(seller) + '</div>' +
    '<p class="quick-description">' + escape(seller.description) + '</p><div class="quick-package">' + packageOptions(seller) + '</div>' +
    '<div class="actions compact">' + link('service','Full details','outline',seller.id) +
    '<div class="quick-book">' + link('book-schedule','Book · ' + money(servicePrice(seller)),'',seller.id) + '</div></div></div>','sheet');
}
function serviceDetail(param) {
  const seller = byId(param || state.seller);
  const info = sellerInfo[seller.id];
  return '<div class="detail-top"><a class="back" href="#browse">' + icon('back') + 'Browse services</a>' +
    '<button class="icon-button" data-action="share-service" data-value="' + seller.id + '" aria-label="Share service">' + icon('share') + '</button></div>' +
    '<div class="detail-cover">' + image(seller.category,'cover-wide') + bookmark(seller) + '</div>' +
    '<div class="detail-heading"><div class="toolbar">' + badge(catById(seller.category).name) + (seller.featured ? badge('Sponsored · Demo') : '') + '</div>' +
    '<h1>' + escape(seller.service) + '</h1><div class="detail-meta">' + ratings(seller) + '<span>' + icon('pin') + escape(seller.area) + '</span></div></div>' +
    '<a class="detail-provider" href="' + href('provider',seller.id) + '">' + profile(seller,'Verified seller · ' + info.jobs + ' jobs') + icon('right') + '</a>' +
    section('Choose a package',packageOptions(seller)) +
    '<section class="booking-cta"><span><small>Selected package</small><strong>' + money(servicePrice(seller)) + '</strong></span>' +
    link('book-schedule','Book · ' + money(servicePrice(seller)),'',seller.id,'arrow') + '</section>' +
    section('About this service','<p class="shade">' + escape(seller.description) + '</p>' +
      disclosure('Before you book','<p>Confirm access, parking and any materials the seller may need.</p>') +
      disclosure('Cancellation and payment','<p>Payment is taken before the request is sent. If the seller declines or does not respond within 24 hours, a full refund is due.</p>')) +
    section('Seller reviews',panel('“Friendly and on time.”','<p>Clear communication and careful work. · Demo review</p>'));
}
function providerDetail(param) {
  const seller = byId(param || state.seller);
  const info = sellerInfo[seller.id];
  return '<a class="back" href="' + href('service',seller.id) + '">' + icon('back') + 'Service details</a><section class="provider-head">' +
    '<div class="provider-identity">' + avatar(seller,'large') + '<div><div class="toolbar">' + badge('Verified seller','good','shield') +
    '</div><h1>' + escape(seller.name) + '</h1><p>' + escape(seller.firm + ' · ' + seller.area) + '</p></div></div>' +
    '<div class="provider-stats"><div><b>★ ' + seller.rating + '</b><small>' + seller.reviews + ' reviews</small></div><div><b>' + info.jobs +
    '</b><small>Jobs on Sewa</small></div><div><b>' + info.since + '</b><small>Member since</small></div></div></section>' +
    section('About ' + seller.name.split(' ')[0],'<p class="shade">' + escape(info.bio) + '</p><div class="chips">' + info.skills.map(label => badge(label)).join('') + '</div>') +
    section('Availability','<div class="list">' + row('Next available',info.slots.join(' · '),'calendar','book-schedule',null,seller.id) +
      row('Response time',info.reply,'clock') + '</div>') +
    section('Services','<div class="seller-grid">' + sellerCard(seller) + '</div>') +
    section('Recent reviews',panel('“Great communication.”','<p>Arrived on time and explained the work clearly. · Demo review</p>'));
}
function nav(id) {
  const seller = state.role === 'Seller' || screens[id].group === 'Seller';
  const items = seller ?
    [['dashboard','Dashboard','dashboard'],['services','My ads','briefcase'],['seller-job','Jobs','calendar'],['earnings','Wallet','bank'],['account','Account','user']] :
    [['home','Home','home'],['categories','Services','grid'],['bookings','Bookings','calendar'],['chats','Messages','chat'],['account','Account','user']];
  let active = id;
  if (['category','browse','service','provider','offer'].includes(id)) active = 'categories';
  if (bookingStages.some(([stage]) => stage === id) || ['book','book-schedule','pay','receipt','cancel','reschedule','payment-pending','payment-failed','expired','declined','review','refund'].includes(id)) active = 'bookings';
  if (screens[id].group === 'Account & support') active = ['chats','chat','chat-options'].includes(id) && !seller ? 'chats' : 'account';
  if (['new-service','ad-photos','ad-pricing','ad-review','boost','boost-pay','plans','plan-pay'].includes(id)) active = 'services';
  if (['bank','wallet-activity'].includes(id)) active = 'earnings';
  if (id === 'seller-request') active = 'seller-job';
  return '<nav class="app-nav" aria-label="Sewa navigation">' + items.map(([target,label,symbol]) =>
    '<a href="' + href(target) + '"' + (active === target ? ' aria-current="page"' : '') + '>' +
    '<span class="dock-icon">' + icon(symbol) + '</span><span>' + escape(label) + '</span></a>').join('') + '</nav>';
}
views.home = () => '<div class="home-intro"><span class="kicker">Local services</span><h1 class="home-title" id="prototype-home-top" tabindex="-1">Good help, close by.</h1></div>' + searchBox() +
  '<div class="categories">' + categoryList.slice(0,4).map(categoryCard).join('') + '</div>' + promo() +
  section('Featured service ads',sellerGrid(sellers.slice(0,2)),'browse') +
  section('Services for everyday jobs','<p class="shade">Explore help for home upkeep, bigger jobs, and everything in between.</p><div class="home-discovery">' +
    ['moving','garden','cooling','pet-care'].map(id => categoryCard(catById(id))).join('') + '</div>','categories') +
  section('How Sewa works','<ol class="home-guide">' +
    [['search','Find the right service','Compare services, prices, and seller reviews.'],['bookings','Book a time that works','Choose a time and send your booking request.'],['earnings','Pay securely through Sewa','Sewa releases payment when the job is complete.']].map(
      ([art,title,body]) => '<li>' + emptyIllustration(art) + '<div><strong>' + title + '</strong><p>' + body + '</p></div></li>'
    ).join('') + '</ol>','help') +
  section('Featured sellers',sellerGrid(sellers.slice(2,4))) +
  section('The Sewa difference','<div class="list">' +
    row('Sewa-verified sellers','Verification is required to publish a service.','shield','categories') +
    row('Payment protection','Sewa holds payment until the work is complete.','lock','help') +
    row('Become a seller','List your skills and choose your jobs.','briefcase','become') + '</div>') +
  '<footer class="home-footer"><button type="button" class="text-link" data-action="back-to-top">' + icon('down') + 'Back to top</button></footer>';
views.service = serviceDetail;
views.provider = providerDetail;
views.offer = param => {
  const ad = campaigns.find(campaign => campaign.id === param) || campaigns[state.campaign];
  const related = ad.category ? sellers.filter(seller => seller.category === ad.category) : sellers.slice(0,2);
  return '<a class="back" href="#home">' + icon('back') + 'Home</a><figure class="campaign-cover">' + image(ad.art,'cover-wide') +
    '<figcaption>' + badge('Sample ad') + '</figcaption></figure><div class="detail-heading"><h1>' + escape(ad.title) + '</h1><p class="shade">' +
    escape(ad.description) + '</p></div>' +
    '<div class="actions compact">' + (ad.category ? link('category',ad.action,'',ad.category,'arrow') : link(ad.route || 'categories',ad.action,'',null,'arrow')) + '</div>' +
    section('Providers for this job',sellerGrid(related)) +
    notice('Fictional campaign','This offer and its provider listings are sample content for the prototype.');
};
views['book-schedule'] = param => {
  const seller = byId(param || state.seller);
  return '<a class="back" href="' + href('service',seller.id) + '">' + icon('back') + 'Service details</a>' +
    title('Schedule your service',seller.service + ' · ' + seller.name) +
    panel('Selected package',packageOptions(seller)) +
    form('book-schedule','<div class="field-grid">' + bookingForms() + '</div>' + input('address','Service address',{value:state.schedule.address}) +
      '<p class="small shade">You can review the fee and total before paying.</p>','Review booking');
};
views.declined = () => title('The seller declined','Your booking request wasn’t accepted.','bookings') +
  notice('Full refund due','A full refund is due on the original payment method in this example.','warn') + link('browse','Find another seller','full');

const demoEarnings = [
  {day:2, amount:3150, status:'Paid', label:'Tap and leak repair'},
  {day:3, amount:4320, status:'Paid', label:'Home cleaning'},
  {day:5, amount:6750, status:'Paid', label:'Move-out cleaning'},
  {day:7, amount:4320, status:'Paid', label:'Apartment cleaning'},
  {day:8, amount:3150, status:'Paid', label:'Kitchen refresh'},
  {day:9, amount:3780, status:'Available', label:'Light fixture installation'},
  {day:10, amount:5940, status:'Available', label:'Deep clean'},
  {day:11, amount:7650, status:'Pending', label:'Single-room painting'},
  {day:13, amount:5400, status:'Pending', label:'Apartment refresh'},
  {day:15, amount:4680, status:'Paid', label:'AC maintenance'},
  {day:17, amount:3510, status:'Paid', label:'Garden tidy-up'},
  {day:21, amount:6120, status:'Available', label:'Move assistance'},
  {day:22, amount:4320, status:'Pending', label:'Home cleaning'},
  {day:27, amount:4680, status:'Pending', label:'AC maintenance'},
];
const statusTone = {Paid:'good',Available:'info',Pending:'warn'};
const earningsStatuses = ['Paid','Available','Pending'];
const dailyTotal = entries => entries.reduce((sum,entry) => sum + entry.amount,0);
function periodData() {
  if (state.periods === 'Week') {
    return Array.from({length:7},(_,i) => {
      const day = i + 7;
      return {label:['Mon','Tue','Wed','Thu','Fri','Sat','Sun'][i], range:day + ' Dec', entries:demoEarnings.filter(entry => entry.day === day)};
    });
  }
  return [1,8,15,22,29].map(day => ({
    label:day + '–' + Math.min(day + 6,31), range:day + '–' + Math.min(day + 6,31) + ' Dec',
    entries:demoEarnings.filter(entry => entry.day >= day && entry.day < day + 7),
  }));
}
function chartControls(type, options, current) {
  return '<div class="segmented" aria-label="' + (type === 'period' ? 'Earnings period' : 'Chart type') + '">' + options.map(([value,label,symbol]) =>
    '<button type="button" data-action="' + type + '" data-value="' + escape(value) + '" aria-pressed="' + (current === value) + '">' +
    (symbol ? icon(symbol) : '') + escape(label) + '</button>').join('') + '</div>';
}
function barChart(period) {
  const max = Math.max(...period.map(item => dailyTotal(item.entries)));
  const selected = period[state.chartIndex];
  return '<div class="chart-context"><span>' + escape(selected.range) + '</span><strong>' + money(dailyTotal(selected.entries)) + '</strong></div>' +
    '<div class="bar-chart" role="group" aria-label="Earnings by ' + (state.periods === 'Week' ? 'day' : 'week') + '">' +
    period.map((item,index) => {
      const total = dailyTotal(item.entries);
      return '<button type="button" class="bar-column" data-action="bar" data-value="' + index + '" aria-pressed="' + (state.chartIndex === index) +
        '" aria-label="' + escape(item.range + ', ' + money(total)) + '"><span class="bar-slot"><span class="bar-level" style="--bar:' +
        Math.max(2,Math.round(total / max * 100)) + '%"></span></span><span>' + escape(item.label) + '</span></button>';
    }).join('') + '</div>';
}
function mixChart(entries) {
  const total = dailyTotal(entries);
  const totals = earningsStatuses.map(status => dailyTotal(entries.filter(entry => entry.status === status)));
  const paidEnd = (totals[0] / total * 100).toFixed(2);
  const availableEnd = ((totals[0] + totals[1]) / total * 100).toFixed(2);
  return '<div class="mix-layout"><div class="donut" style="--paid-end:' + paidEnd + '%;--available-end:' + availableEnd +
    '%" role="img" aria-label="Breakdown of paid, available and pending earnings"><strong>' + money(total) + '</strong><span>Total</span></div>' +
    '<ul class="chart-legend">' + earningsStatuses.map((status,index) => '<li><i class="' + status.toLowerCase() + '"></i><span>' + status +
      '</span><b>' + money(totals[index]) + '</b></li>').join('') + '</ul></div>';
}
function analyticsChart() {
  const period = periodData();
  const entries = period.flatMap(item => item.entries);
  return '<section class="analytics-card earnings-chart"><div class="analytics-heading"><div><h2>Earnings overview</h2><p>' +
    (state.periods === 'Week' ? '7–13 December' : 'December 2026') + ' · Demo ledger</p></div>' +
    chartControls('period',[['Week','Week'],['Month','Month']],state.periods) + '</div>' +
    '<div class="chart-summary"><strong class="big-number">' + money(dailyTotal(entries)) + '</strong><span>' + entries.length + ' sample jobs</span></div>' +
    chartControls('chart',[['bars','Trend','bars'],['mix','Breakdown','pie']],state.chartMode) +
    (state.chartMode === 'bars' ? barChart(period) : mixChart(entries)) + '</section>';
}
function calendarLabel(year,month,day,withWeekday = false) {
  return new Intl.DateTimeFormat('en-LK',{timeZone:'UTC',...(withWeekday ? {weekday:'short'} : {}),month:'short',day:'numeric',year:'numeric'})
    .format(new Date(Date.UTC(year,month,day)));
}
function calendarPanel() {
  const {calendarMonth:month,calendarYear:year,calendarDay:day} = state;
  const monthDate = new Date(Date.UTC(year,month,1));
  const monthName = new Intl.DateTimeFormat('en-LK',{timeZone:'UTC',month:'long',year:'numeric'}).format(monthDate);
  const start = (monthDate.getUTCDay() + 6) % 7;
  const last = new Date(Date.UTC(year,month + 1,0)).getUTCDate();
  const hasData = month === 11 && year === 2026;
  const entries = hasData ? demoEarnings.filter(entry => entry.day === day) : [];
  return '<section class="analytics-card calendar-card"><div class="analytics-heading"><div><h2>Earnings calendar</h2><p>' + escape(monthName) + '</p></div>' +
    '<div class="calendar-controls"><button type="button" class="icon-button" aria-label="Previous month" data-action="calendar-move" data-value="-1">' + icon('chevronLeft') +
    '</button><button type="button" class="icon-button" aria-label="Next month" data-action="calendar-move" data-value="1">' + icon('chevronRight') + '</button></div></div>' +
    '<div class="calendar-grid" aria-label="' + escape(monthName + ' earnings') + '">' +
    ['M','T','W','T','F','S','S'].map(label => '<span class="weekday" aria-hidden="true">' + label + '</span>').join('') +
    '<span class="calendar-gap" style="--gap:' + start + '"' + (start ? '' : ' hidden') + '></span>' +
    Array.from({length:last},(_,index) => {
      const date = index + 1;
      const entry = hasData && demoEarnings.find(record => record.day === date);
      return '<button class="calendar-day" type="button" data-action="calendar-day" data-value="' + date + '" aria-pressed="' + (day === date) +
        '" aria-label="' + escape(calendarLabel(year,month,date,true) + (entry ? ', ' + entry.status + ', ' + money(entry.amount) : '')) + '">' +
        date + (entry ? '<span class="day-dot ' + entry.status.toLowerCase() + '"></span>' : '') + '</button>';
    }).join('') + '</div>' +
    '<div class="calendar-selection"><b>' + escape(calendarLabel(year,month,day,true)) + '</b>' +
    (entries.length ? '<div class="list">' + entries.map(entry => row(entry.label,money(entry.amount),'card','wallet-activity',badge(entry.status,statusTone[entry.status]),entry.day)).join('') +
      '</div>' : '<p class="shade small">No sample earnings for this date.</p>') + '</div></section>';
}
function walletSnapshot() {
  const totals = Object.fromEntries(earningsStatuses.map(status => [status,dailyTotal(demoEarnings.filter(entry => entry.status === status))]));
  return '<div class="wallet-snapshot">' + [
    ['Available',totals.Available,'bank','Eligible for payout'],
    ['Pending',totals.Pending,'clock','In the 72-hour hold'],
    ['Paid',totals.Paid,'check','Paid in this demo ledger'],
  ].map(([label,value,symbol,caption]) => '<div class="wallet-value"><span class="wallet-icon">' + icon(symbol) + '</span><span>' + label +
    '</span><b>' + money(value) + '</b><small>' + caption + '</small></div>').join('') + '</div>';
}
function sellerDashboard() {
  return '<header class="finance-header"><div><span class="kicker">Seller workspace</span><h1>Your dashboard</h1><p>See your jobs, earnings and next payout.</p></div>' +
    link('new-service','Create ad','',null,'plus') + '</header>' + walletSnapshot() +
    '<div class="analytics-grid">' + analyticsChart() + calendarPanel() + '</div>' +
    '<div class="analytics-grid">' + panel('Upcoming work','<div class="list">' +
     row('Home cleaning','12 December · 10:00 AM','calendar','seller-job',badge('Confirmed','good')) +
     row('New booking request','13 December · 1:00 PM','briefcase','seller-request',badge('New','warn')) + '</div>') +
    panel('Your ads','<div class="list">' +
     row('My services','Manage listings and sponsored placement','briefcase','services') +
     row('Wallet activity','View balances and transactions','bank','earnings') + '</div>') + '</div>';
}
function earningsView() {
  return '<header class="finance-header"><div><a class="back" href="#dashboard">' + icon('back') + 'Seller dashboard</a><h1>Your earnings</h1><p>Track balances, holds and payouts.</p></div>' +
    link('bank','Payout account','outline',null,'bank') + '</header>' + walletSnapshot() +
    '<div class="analytics-grid">' + analyticsChart() + calendarPanel() + '</div>' +
    '<div class="analytics-grid">' + panel('Payout schedule','<p>Available earnings are batched on Mondays and Thursdays. The minimum payout is LKR 1,000.</p><div class="compact">' +
      link('bank','Manage bank account','secondary') + '</div>') +
    panel('Recent activity','<div class="list">' + demoEarnings.slice(-3).reverse().map(entry =>
      row(entry.label,entry.day + ' December · ' + money(entry.amount),'card','wallet-activity',badge(entry.status,statusTone[entry.status]),entry.day)).join('') +
    '</div>') + '</div>';
}
views.dashboard = sellerDashboard;
views.earnings = earningsView;
views['wallet-activity'] = param => {
  const entry = demoEarnings.find(item => item.day === Number(param)) || demoEarnings[3];
  return title('Wallet activity',entry.label,'earnings') + '<section class="card ledger-detail">' + badge(entry.status,statusTone[entry.status]) +
    '<p class="big-number">' + money(entry.amount) + '</p><p>Recorded ' + escape(calendarLabel(2026,11,entry.day,true)) + ' · Demo ledger</p></section>' +
    '<div class="list">' + row('Status',entry.status,'clock') + row('Payout account','Review bank information','bank','bank') + '</div>';
};

const adSteps = [['new-service','Basics'],['ad-photos','Photos'],['ad-pricing','Pricing'],['ad-review','Review']];
function wizardHeader(index,description) {
  const [back] = adSteps[Math.max(0,index - 1)];
  return '<a class="back" href="' + href(index === 0 ? 'services' : back) + '">' + icon('back') + (index === 0 ? 'My ads' : 'Previous step') + '</a>' +
    title('Create a service ad',description) +
    '<ol class="wizard-progress">' + adSteps.map(([id,label],i) => '<li' + (i === index ? ' aria-current="step"' : '') + ' class="' +
      (i < index ? 'done' : '') + '"><span>' + (i < index ? icon('check') : (i + 1)) + '</span>' + escape(label) + '</li>').join('') + '</ol>';
}
views['new-service'] = () => wizardHeader(0,'Start with a clear service title and description.') +
  form('ad-basics',input('name','Ad title',{value:state.adDraft.name,placeholder:'Two-hour apartment clean'}) +
    input('category','Category',{options:categoryList.map(cat => cat.name),value:state.adDraft.category}) +
    input('detail','About the service',{type:'textarea',value:state.adDraft.detail,placeholder:'Describe what the buyer can expect.'}), 'Continue to photos');
views['ad-photos'] = () => wizardHeader(1,'Use a clear cover with one recognizable subject.') +
  image((categoryList.find(cat => cat.name === state.adDraft.category) || categoryList[0]).art,'cover-wide') +
  panel('Current cover','<p>' + escape(state.adDraft.cover || 'Sewa sample illustration') + '</p>') +
  form('ad-photos',input('cover','Choose a demo image (optional)',{type:'file',required:false,hint:'The demo shows the filename. It does not upload or store the image.'}),'Continue to pricing');
views['ad-pricing'] = () => wizardHeader(2,'Show what the buyer pays for each package.') +
  notice('Price guide','An illustrative range. Use the category or subcategory range supplied by Sewa when publishing.') +
  form('ad-pricing',input('basic','Basic package price (LKR)',{type:'number',value:state.adDraft.basic || '3900'}) +
    input('standard','Standard package price (LKR)',{type:'number',value:state.adDraft.standard || '4800'}) +
    input('premium','Premium package price (LKR)',{type:'number',value:state.adDraft.premium || '6400'}),'Preview ad');
views['ad-review'] = () => {
  const draft = state.adDraft;
  const category = categoryList.find(cat => cat.name === draft.category) || categoryList[0];
  return wizardHeader(3,'Review your ad the way a buyer will see it.') +
    image(category.art,'cover-wide') + panel(draft.name || 'Two-hour apartment clean',
      '<p>' + escape(draft.detail || 'A two-hour clean for a small apartment.') + '</p><div class="list">' +
      row('Basic package','Short visit','clock',null,money(Number(draft.basic || 3900))) +
      row('Standard package',category.name,'briefcase',null,money(Number(draft.standard || 4800))) +
      row('Premium package','Longer visit','clock',null,money(Number(draft.premium || 6400))) + '</div>') +
    action('publish-ad','Publish demo ad','full','', 'spark');
};
const previousSettings = views.settings;
views.settings = () => previousSettings() + section('Appearance',themePicker()) +
  '<div class="list">' + row('Notification preferences','Choose which updates you receive','bell','notification-settings') + '</div>';
views['notification-settings'] = () => title('Notification preferences','Choose which sample alerts you want.','settings') +
  '<div class="toggle-list">' + [['Booking updates','Changes to requests and appointments.'],['Messages','New messages in booking conversations.'],['Promotions','Offers and campaign updates.']].map(([label,desc]) =>
    '<button class="switch-row" type="button" role="switch" aria-checked="' + state.preferences.has(label) + '" data-action="notification-toggle" data-value="' +
    escape(label) + '"><span><b>' + label + '</b><small>' + desc + '</small></span><span class="switch-track"><span class="switch-knob"></span></span></button>').join('') +
  '</div>';
const previousEditAccount = views['edit-account'];
views['edit-account'] = () => previousEditAccount() + '<div class="section">' + action('avatar-picker','Preview avatar upload','secondary','', 'camera') + '</div>';
views.splash = () => '<div class="splash-scene"><span class="mark" data-icon="mark"></span><h1>Sewa</h1><p>Good help, close by.</p>' + link('welcome','Continue','full') + '</div>';

const guideLinks = [['guide','Foundations','book'],['patterns','Components','layers'],['overlays','Motion and overlays','spark'],['icons','Icons','grid'],['illustrations','Illustrations','camera'],['coverage','Screen coverage','check'],['handoff','Handover','download']];
function guideNav() {
  const [routeId] = route();
  return '<nav class="guide-nav" aria-label="Design guide">' + guideLinks.map(([id,label,symbol]) =>
    '<a href="' + href(id) + '"' + (routeId === id ? ' aria-current="page"' : '') + '>' + icon(symbol) + escape(label) + '</a>').join('') + '</nav>';
}
function guideHeader(heading, description) {
  return '<header class="guide-header"><span class="kicker">Sewa design system</span><h1>' + heading + '</h1><p>' + description + '</p></header>' + guideNav();
}
function specimen(heading, note, example, wide = false) {
  return '<section class="specimen' + (wide ? ' wide' : '') + '"><header><h2>' + escape(heading) + '</h2><p>' + escape(note) +
    '</p></header><div class="specimen-body">' + example + '</div></section>';
}
const colors = [['Ink','#161814','#F2F3EF'],['Paper','#FFFFFF','#1B1E1A'],['Surface','#F2F3EF','#242823'],['Moss accent','#DDEA9F','#DDEA9F'],['Success','#176342','#A2E3B7'],['Warning','#8A5417','#F6C274'],['Error','#9B302E','#FFA9A2']];
function swatches() {
  return '<div class="system-swatches">' + colors.map(([name,light,dark]) =>
    '<div class="system-swatch"><div class="swatch-duo"><span style="--sample:' + light + '"></span><span style="--sample:' + dark + '"></span></div>' +
    '<b>' + name + '</b><small>' + light + ' / ' + dark + '</small></div>').join('') + '</div>';
}
views.guide = () => guideHeader('Brand and UI library','Design tokens, working components and patterns for the Sewa marketplace.') +
  '<div class="specimen-grid">' +
  specimen('Color and appearance','Use ink and neutral surfaces for everyday UI. Save moss for key highlights and use text alongside semantic colors.',swatches() + themePicker(),true) +
  specimen('Wordmark and type','Use Manrope for English, with Noto Sans Sinhala and Noto Sans Tamil as the proposed local-script pairings.',brand() +
    '<div class="type-samples"><strong>Good help, close by.</strong><b>Review your booking</b><span>Pay before sending the request.</span><small>Support copy · 12 px</small></div>') +
  specimen('Spacing and shapes','Use an 8 px spacing rhythm, soft card corners and larger radii for floating surfaces.', '<div class="spacing-scale">' +
    [8,16,24,32].map(value => '<span><i style="--space:' + value + 'px"></i>' + value + ' px</span>').join('') +
    '</div><p class="small shade">Use at least 44 px for primary touch actions. Keep focus rings visible on both surfaces.</p>') +
  specimen('Illustration direction','Give each service one clear subject, a muted base and a small set of accent colors.', '<div class="illustration-samples">' +
    categoryList.map(category => '<figure>' + image(category.art) + '<figcaption>' + escape(category.name) + '</figcaption></figure>').join('') + '</div>',true) +
  '</div>';
function statusMessage(heading,body,tone,symbol) {
  return '<div class="status-message ' + tone + '"><span class="message-icon">' + icon(symbol) + '</span><div><b>' + escape(heading) + '</b><p>' + escape(body) + '</p></div></div>';
}
function skeleton() {
  return '<div class="skeleton" role="status" aria-label="Loading service card"><span></span><span></span><span></span></div>';
}
views.patterns = () => guideHeader('Components and states','Try the controls, inspect their states and open the marketplace card.') +
  '<div class="specimen-grid">' +
  specimen('Buttons and chips','Use one primary action per step. Group filters as toggle buttons.', '<div class="actions">' +
    action('specimen-button','Primary action') + action('specimen-button','Secondary','secondary') + action('specimen-button','Outline','outline') +
    '<button class="button" disabled>Disabled</button></div><div class="chips">' + ['Top rated','Nearby','Sponsored'].map(name =>
      chip(name,state.demoValues.filter === name,'demo-filter')).join('') + '</div>') +
  specimen('Fields and switches','Show the label, hint and validation message beside the field.', form('demo-field',input('code','Sample booking PIN',
    {pattern:'[0-9]{6}',maxlength:6,hint:'Use the example code 428607.'}), 'Check PIN') +
    '<div class="compact"><button class="switch-row" type="button" role="switch" aria-checked="' + state.demoValues.toggle +
    '" data-action="demo-switch"><b>Booking reminders</b><span class="switch-track"><span class="switch-knob"></span></span></button></div>') +
  specimen('Listings and quick views','The image opens the ad. The profile links to the seller. Quick view keeps buyers on the results.', '<div class="specimen-market">' + sellerCard(sellers[0]) + '</div>') +
  specimen('Payment and status','Show every fee in the total. Pair status color with plain language.', prices(sellers[0]) +
    '<div class="toolbar compact">' + badge('Confirmed','good','check') + badge('Payment pending','warn','clock') + badge('Cancelled','bad','alert') + '</div>' +
    '<div class="list">' + row('Arrival time','Monday · 10:00 AM','calendar','confirmed') + '</div>') +
  specimen('Floating navigation','Keep the main destinations close on long pages and mark the active tab.', '<div class="dock-preview">' + nav('home') + '</div>') +
  specimen('Loading, empty and error','Use a placeholder while the list loads and give a clear action when something fails.',
    (state.demoValues.loading ? skeleton() : empty('No saved services','Use the heart on an ad to save it here.','saved','See saved','saved')) +
    action('skeleton','Toggle loading','secondary') +
    statusMessage('Couldn’t load bookings','Check the connection and try again.','error','alert')) +
  '</div>';
views.overlays = () => guideHeader('Motion and overlays','Open the examples and check their behavior in light or dark mode.') +
  '<div class="specimen-grid">' +
  specimen('Bottom sheets','Use a sheet for quick decisions, filters and ad previews.',
    '<div class="actions">' + action('guide-sheet','Open service filters','', '', 'slider') + action('quick-view','Open ad quick view','secondary','nadeesha') + '</div>') +
  specimen('Modals','Use a focused modal for decisions that need explicit confirmation.',
    '<div class="actions">' + action('guide-modal','Open confirmation','', '', 'shield') + action('avatar-picker','Open upload','secondary','', 'camera') + '</div>') +
  specimen('Toast messages','Use a short message for actions that finish without navigating.',
    '<div class="actions">' + action('guide-toast','Success','secondary','success','check') + action('guide-toast','Error','secondary','error','alert') +
    action('guide-toast','Info','secondary','info','info') + '</div>') +
  specimen('Confetti and micro-interactions','Use animation for a completed action. Feedback stays visible with reduced motion.',
    '<div class="actions">' + action('confetti','Replay celebration','', '', 'spark') +
    '<button class="icon-button motion-heart" aria-label="Toggle sample saved state" aria-pressed="' + state.demoValues.expanded +
    '" data-action="demo-heart">' + icon('heart') + '</button></div>') +
  specimen('Inline messages','Keep these messages beside the affected content.',
    statusMessage('Booking confirmed','The seller accepted your request.','success','check') +
    statusMessage('Payment pending','Wait for confirmation before trying to pay again.','info','info') +
    statusMessage('Payment failed','Your request hasn’t been sent. Try checkout again.','error','alert'),true) +
  '</div>';
const iconGroups = {
  'Navigation':['home','grid','search','pin','down','right','arrow','back','close','dashboard','chevronLeft','chevronRight','arrows','layers'],
  'Marketplace':['user','heart','calendar','clock','chat','briefcase','shield','building','settings','card','bolt','star','lock','plus','help','flag','bell','world','mail','phone','login','download','bank','camera','share','eye','eyeOff'],
  'System':['sun','moon','monitor','alert','info','check','mark','bars','pie','spark','slider','book'],
};
function iconsMarkup(query = '') {
  const search = query.trim().toLowerCase();
  return Object.entries(iconGroups).map(([group,keys]) => {
    const matches = keys.filter(key => key.toLowerCase().includes(search) || group.toLowerCase().includes(search));
    return matches.length ? '<section class="icon-section"><h2>' + escape(group) + '</h2><div class="icon-grid">' +
      matches.map(key => '<button type="button" class="icon-tile" data-action="inspect-icon" data-value="' + key + '">' + icon(key) +
      '<span>' + escape(key) + '</span></button>').join('') + '</div></section>' : '';
  }).join('') || empty('No matching icons','Try a different icon name.');
}
function filterIcons(value) {
  const list = document.querySelector('#icon-results');
  if (!list) return;
  list.innerHTML = iconsMarkup(value);
  paintIcons(list);
}
views.icons = () => guideHeader('Icon library','Search the shared line icons. Select one to inspect its name and SVG.') +
  '<label class="search icon-search">' + icon('search') + '<span class="sr-only">Search icons</span><input id="icon-search" type="search" placeholder="Search icons"></label>' +
  '<div id="icon-results">' + iconsMarkup() + '</div>';
views.coverage = () => guideHeader('Screen coverage','Open any route variant or demo state directly from this catalogue.') +
  '<div class="coverage-notes">' +
    statusMessage('Repo reviewed','The gallery maps the 61 page routes in the handover inventory, including Notifications, seller Home, ad publication and wallet actions.','info','info') +
    statusMessage('UI flow finding','Payment confirmation, seller acceptance, arrival and work in progress need distinct labels. The buyer demo separates them and shows each PIN at its relevant step.','info','info') +
    '</div>' + groups.filter(group => group.name !== 'Design').map(group => '<details class="coverage-group"><summary>' +
    escape(group.name) + ' <span>' + group.entries.length + '</span></summary><div class="list">' + group.entries.map(([id,label,path,description]) =>
    row(label, path || description,'book',id)).join('') + '</div></details>').join('');

function celebrate(replay = true) {
  if (!replay && state.completedCelebration) return;
  if (!replay) state.completedCelebration = true;
  if (matchMedia('(prefers-reduced-motion: reduce)').matches) return;
  const layer = document.querySelector('#celebration');
  layer.replaceChildren();
  const palette = ['#7b9e64','#ddea9f','#b7b4e3','#dca776','#4d786f'];
  for (let i = 0; i < 28; i++) {
    const slice = i * Math.PI * 2 / 28;
    const distance = 92 + i % 5 * 19;
    const piece = document.createElement('i');
    piece.style.setProperty('--dx',Math.round(Math.cos(slice) * distance) + 'px');
    piece.style.setProperty('--dy',Math.round(Math.sin(slice) * distance) + 'px');
    piece.style.setProperty('--spin',(i * 27 - 360) + 'deg');
    piece.style.setProperty('--piece',palette[i % palette.length]);
    piece.style.setProperty('--lag',(i % 5 * 16) + 'ms');
    layer.append(piece);
  }
  setTimeout(() => { if (!layer.querySelector('i')?.getAnimations().some(animation => animation.playState === 'running')) layer.replaceChildren(); },1000);
}
function updatePackage(value) {
  const [id,option] = value.split('/');
  const seller = byId(id);
  state.packages[seller.id] = option;
  const preview = modal.querySelector('.quick-preview');
  if (modal.open && preview?.dataset.seller === id) {
    preview.querySelector('.quick-package').innerHTML = packageOptions(seller);
    preview.querySelector('.quick-book').innerHTML = link('book-schedule','Book · ' + money(servicePrice(seller)),'',id);
    paintIcons(preview);
    [...preview.querySelectorAll('[data-action=package]')].find(button => button.dataset.value === value)?.focus();
    return;
  }
  const schedule = screen.querySelector('[data-form=book-schedule]');
  const snapshot = schedule ? Object.fromEntries(new FormData(schedule)) : null;
  refreshControl('package',value);
  if (snapshot) {
    const formAfter = screen.querySelector('[data-form=book-schedule]');
    Object.entries(snapshot).forEach(([name,fieldValue]) => { formAfter.elements[name].value = fieldValue; });
  }
}
function optionSwitch(button) {
  const isOn = button.getAttribute('aria-checked') === 'true';
  button.setAttribute('aria-checked',String(!isOn));
}
function guideToast(value) {
  const messages = {success:'Demo booking confirmed.',error:'Couldn’t load the sample list. Try again.',info:'The seller has up to 24 hours to respond.'};
  notify(messages[value],value);
}
function openShare(seller) {
  const url = location.href.split('#')[0] + href('service',seller.id);
  const field = input('share','Link to this demo ad',{value:url});
  openModal('Share service',form('share',field,'Copy link'),'sheet');
  modal.querySelector('input')?.select();
}
function openAvatar() {
  openModal('Preview an avatar change',emptyIllustration('photos') + notice('Sample upload','Use a dummy image. The prototype only displays the filename.') +
    form('avatar',input('avatar','Image file',{type:'file',required:false}),'Save sample avatar'),'sheet');
}
function iconInspect(key) {
  if (!symbols[key]) return;
  const svg = '<svg xmlns="http://www.w3.org/2000/svg" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' + symbols[key] + '</svg>';
  openModal(key,'<div class="icon-inspect">' + icon(key) + '</div>' + input('svg','SVG markup',{value:svg,required:false}) +
    '<div class="compact">' + action('copy-icon','Copy SVG','full') + '</div>');
  const field = modal.querySelector('input');
  field.readOnly = true;
  field.select();
}
async function copyText(field, message) {
  field.select();
  try {
    await navigator.clipboard.writeText(field.value);
    modal.close();
    notify(message,'success');
  } catch {
    if (document.execCommand('copy')) {
      modal.close();
      notify(message,'success');
    } else {
      notify('Text selected. Use your device’s copy command.','info');
    }
  }
}
Object.assign(actions,{
  area: () => openModal('Choose an area',emptyIllustration('location') + form('area',input('area','Area',{options:['Colombo 05','Colombo 06','Nugegoda','Rajagiriya'],value:state.area}),'Save area'),'sheet'),
  'sort-results': () => openModal('Sort results',emptyIllustration('sort') + form('browse-sort',
    input('sort','Sort by',{options:['Recommended','Rating','Price: low to high'],value:state.browseSort || 'Recommended'}),'Apply sort'),'sheet'),
  'back-to-top': () => {
    const heading = document.getElementById('prototype-home-top');
    heading?.scrollIntoView({block:'start',behavior:matchMedia('(prefers-reduced-motion: reduce)').matches?'instant':'smooth'});
    heading?.focus({preventScroll:true});
  },
  'theme-switch': () => applyTheme(resolvedTheme() === 'dark' ? 'light' : 'dark'),
  'theme-preference': applyTheme,
  'quick-view': id => openQuickView(byId(id)),
  'package': updatePackage,
  'share-service': id => openShare(byId(id)),
  'period': value => { state.periods = value; state.chartIndex = value === 'Week' ? 3 : 1; refreshControl('period',value); },
  'chart': value => { state.chartMode = value; refreshControl('chart',value); },
  'bar': value => { state.chartIndex = Number(value); refreshControl('bar',value); },
  'calendar-day': value => { state.calendarDay = Number(value); refreshControl('calendar-day',value); },
  'calendar-move': value => {
    const date = new Date(Date.UTC(state.calendarYear,state.calendarMonth + Number(value),1));
    state.calendarMonth = date.getUTCMonth();
    state.calendarYear = date.getUTCFullYear();
    state.calendarDay = 1;
    refreshControl('calendar-move',value);
  },
  'switch-role': () => { state.role = state.role === 'Buyer' ? 'Seller' : 'Buyer'; go(state.role === 'Seller' ? 'dashboard' : 'home'); },
  'publish-ad': () => {
    state.customService = state.adDraft.name || 'Two-hour apartment clean';
    state.publishedAd = true;
    go('services');
    notify('Your demo ad is published.','success');
    celebrate();
  },
  'notification-toggle': (value,button) => {
    if (state.preferences.has(value)) state.preferences.delete(value);
    else state.preferences.add(value);
    if (button?.dataset.action === 'notification-toggle') optionSwitch(button);
    else refreshControl('notification-toggle',value);
  },
  'avatar-picker': openAvatar,
  'specimen-button': () => notify('The sample button worked.','info'),
  'demo-filter': value => { state.demoValues.filter = state.demoValues.filter === value ? '' : value; refreshControl('demo-filter',value); },
  'demo-switch': (_value,control) => { state.demoValues.toggle = !state.demoValues.toggle; optionSwitch(control); },
  'skeleton': () => { state.demoValues.loading = !state.demoValues.loading; refreshControl('skeleton',''); },
  'guide-sheet': () => openModal('Service filters',emptyIllustration('filters') + form('guide-filters',
    input('area','Service area',{options:['All areas','Colombo 05','Colombo 06','Nugegoda']}) +
    input('sort','Sort by',{options:['Recommended','Rating','Price: low to high']}),'Apply sample filters'),'sheet'),
  'guide-modal': () => openModal('Remove this saved ad?',emptyIllustration('saved') + notice('Remove from saved','You can save it again from the service page.') +
    '<div class="actions">' + action('close-modal','Keep ad','outline') + action('guide-confirm','Remove ad','danger') + '</div>'),
  'guide-confirm': () => { modal.close(); notify('The example ad was removed.','success'); },
  'guide-toast': guideToast,
  'confetti': () => { celebrate(); notify('Demo celebration complete.','success'); },
  'demo-heart': (_value,control) => {
    state.demoValues.expanded = !state.demoValues.expanded;
    control.setAttribute('aria-pressed',String(state.demoValues.expanded));
    if (!matchMedia('(prefers-reduced-motion: reduce)').matches) control.animate(
      [{transform:'scale(.86)'},{transform:'scale(1.16)'},{transform:'scale(1)'}], {duration:280,easing:'ease-out'});
  },
  'dismiss-toast': () => toast.classList.remove('on'),
  'inspect-icon': iconInspect,
  'copy-icon': () => copyText(modal.querySelector('#field-svg'),'SVG copied.'),
  'show-password': (value,button) => {
    const field = screen.querySelector('#field-' + value);
    if (!field) return;
    const revealed = field.type === 'password';
    field.type = revealed ? 'text' : 'password';
    button.setAttribute('aria-pressed',String(revealed));
    button.setAttribute('aria-label',revealed ? 'Hide password' : 'Show password');
    button.innerHTML = icon(revealed ? 'eyeOff' : 'eye');
    paintIcons(button);
  },
});
Object.assign(submissions,{
  'book-schedule': data => {
    Object.assign(state.schedule,{day:data.get('day'),time:data.get('time'),address:data.get('address').trim()});
    go('book');
  },
  'ad-basics': data => {
    Object.assign(state.adDraft,{name:data.get('name').trim(),category:data.get('category'),detail:data.get('detail').trim()});
    if (!state.adDraft.name || !state.adDraft.detail) return 'Add a title and describe the service.';
    go('ad-photos');
  },
  'ad-photos': data => {
    state.adDraft.cover = data.get('cover')?.name || state.adDraft.cover || '';
    go('ad-pricing');
  },
  'ad-pricing': data => {
    const basic = Number(data.get('basic'));
    const standard = Number(data.get('standard'));
    const premium = Number(data.get('premium'));
    if (basic <= 0 || standard < basic || premium < standard) return 'Enter prices in ascending order, starting above zero.';
    Object.assign(state.adDraft,{basic,standard,premium});
    go('ad-review');
  },
  avatar: data => { modal.close(); notify(data.get('avatar')?.name ? 'Sample image selected.' : 'Sample avatar kept.','success'); },
  share: () => { copyText(modal.querySelector('#field-share'),'Demo link copied.'); },
  'browse-sort': data => { state.browseSort = data.get('sort'); modal.close(); render({focus:true}); },
  'guide-filters': () => { modal.close(); notify('Sample filters applied.','success'); },
  'demo-field': data => {
    if (data.get('code') !== '428607') return 'This PIN doesn’t match. Try the example PIN.';
    notify('Sample PIN accepted.','success');
  },
});
const baseRender = render;
render = function renderStudio(options) {
  baseRender(options);
  screen.querySelectorAll('input[type=password]').forEach(field => {
    const wrapper = document.createElement('div');
    wrapper.className = 'password-wrap';
    field.before(wrapper);
    wrapper.append(field);
    const button = document.createElement('button');
    button.type = 'button';
    button.className = 'icon-button';
    button.dataset.action = 'show-password';
    button.dataset.value = field.name;
    button.setAttribute('aria-label','Show password');
    button.setAttribute('aria-pressed','false');
    button.innerHTML = icon('eye');
    wrapper.append(button);
    paintIcons(wrapper);
  });
};
