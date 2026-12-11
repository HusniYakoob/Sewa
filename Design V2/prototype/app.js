const symbols = {
  mark:'<path fill="currentColor" stroke="none" d="M5 19h4l9-14h-4zm8 0h4L22 5h-4zM2 19h3L10 5H6z"/>',
  home:'<path d="m3 11 9-8 9 8v9H3z"/><path d="M9 20v-6h6v6"/>',
  grid:'<rect x="3" y="3" width="7" height="7" rx="1"/><rect x="14" y="3" width="7" height="7" rx="1"/><rect x="3" y="14" width="7" height="7" rx="1"/><rect x="14" y="14" width="7" height="7" rx="1"/>',
  search:'<circle cx="10.5" cy="10.5" r="6.5"/><path d="m16 16 4 4"/>',
  pin:'<path d="M20 10c0 5-8 11-8 11s-8-6-8-11a8 8 0 0 1 16 0Z"/><circle cx="12" cy="10" r="2.5"/>',
  down:'<path d="m6 9 6 6 6-6"/>',right:'<path d="m9 6 6 6-6 6"/>',
  arrow:'<path d="M4 12h16m-6-6 6 6-6 6"/>',back:'<path d="M20 12H4m6-6-6 6 6 6"/>',
  close:'<path d="m6 6 12 12M6 18 18 6"/>',
  heart:'<path d="M20 5.5a5 5 0 0 0-7 0l-1 1-1-1a5 5 0 0 0-7 7l8 8 8-8a5 5 0 0 0 0-7Z"/>',
  user:'<circle cx="12" cy="7" r="4"/><path d="M4 21v-2a6 6 0 0 1 6-6h4a6 6 0 0 1 6 6v2"/>',
  calendar:'<rect x="3" y="5" width="18" height="16" rx="2"/><path d="M3 10h18M7 3v4m10-4v4"/>',
  clock:'<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
  chat:'<path d="M4 4h16v12H9l-5 4z"/><path d="M8 9h8m-8 3h5"/>',
  briefcase:'<rect x="3" y="7" width="18" height="13" rx="2"/><path d="M8 7V4h8v3M3 12h18"/>',
  shield:'<path d="m12 3 8 3v6c0 4-4 8-8 9-4-1-8-5-8-9V6z"/><path d="m8.5 12 2.5 2.5 4.5-5"/>',
  check:'<path d="m4 12 5 5L20 6"/>',
  building:'<path d="M4 21V4h11v17m0-10h5v10M2 21h20M8 8h3m-3 4h3m-3 4h3"/>',
  layers:'<path d="m3 8 9-5 9 5-9 5zM3 12l9 5 9-5M3 16l9 5 9-5"/>',
  settings:'<circle cx="12" cy="12" r="3"/><path d="M12 2v4m0 12v4M2 12h4m12 0h4M5 5l3 3m8 8 3 3M5 19l3-3m8-8 3-3"/>',
  card:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="M3 10h18M6 15h4"/>',
  bolt:'<path d="m13 2-9 12h7l-1 8 10-12h-7z"/>',
  star:'<path d="m12 3 2.8 5.7 6.2.9-4.5 4.4 1.1 6.2-5.6-2.9-5.6 2.9 1.1-6.2L3 9.6l6.2-.9z"/>',
  lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 1 1 8 0v3"/>',
  plus:'<path d="M12 4v16M4 12h16"/>',
  help:'<circle cx="12" cy="12" r="9"/><path d="M9 9a3 3 0 1 1 4 3c-1 .5-1 1-1 2m0 3h.01"/>',
  flag:'<path d="M5 21V4m0 1c4-4 8 3 14 0v10c-6 3-10-4-14 0"/>',
  bell:'<path d="M5 16v-5a7 7 0 0 1 14 0v5l2 2H3zM10 21h4"/>',
  world:'<circle cx="12" cy="12" r="9"/><ellipse cx="12" cy="12" rx="4" ry="9"/><path d="M3 12h18"/>',
  mail:'<rect x="3" y="5" width="18" height="14" rx="2"/><path d="m3 7 9 6 9-6"/>',
  phone:'<rect x="7" y="2" width="10" height="20" rx="2"/><path d="M11 18h2"/>',
  login:'<path d="M13 4h7v16h-7M3 12h12m-4-4 4 4-4 4"/>',
  download:'<path d="M12 3v12m-4-4 4 4 4-4M4 16v4h16v-4"/>',
  bank:'<path d="m3 9 9-6 9 6zM5 11v7m7-7v7m7-7v7M3 21h18"/>',
};
const state = {
  area:'Colombo 05', seller:'nadeesha', campaign:0, saved:new Set(), filter:'All', query:'',
  schedule:{day:'Saturday, 12 December', time:'10:00 AM', address:'42 Park Road'},
  role:'Buyer', language:'English', messages:[], jobStage:0, rating:5,
  username:'Amani Jayasinghe', email:'amani@example.test', customService:'', review:'', boostWindow:'7 days · LKR 900',
  showEnd:false, bookingStatus:'Upcoming', muted:false, switches:new Set(['New sign-ups','Bookings','Payments']),
  adminResolved:new Set(), adminActions:[], drafts:{}, localeNote:'',
};
const screen = document.querySelector('#screen');
const catalog = document.querySelector('#catalog');
const modal = document.querySelector('#modal');
const toast = document.querySelector('#toast');
const byId = id => sellers.find(seller => seller.id === id) || sellers[0];
const catById = id => categoryList.find(category => category.id === id) || categoryList[0];
const currentSeller = () => byId(state.seller);
const money = value => 'LKR ' + new Intl.NumberFormat('en-LK').format(value);
const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const href = (id, param) => '#' + id + (param ? '/' + encodeURIComponent(param) : '');
const icon = name => '<span data-icon="' + name + '"></span>';
function paintIcons(root) {
  root.querySelectorAll('[data-icon]').forEach(element => {
    if (element.childElementCount) return;
    element.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.85" stroke-linecap="round" stroke-linejoin="round">' + (symbols[element.dataset.icon] || symbols.grid) + '</svg>';
  });
}
function image(name, className = '', alt = '') {
  return '<img src="media/' + name + '.webp" alt="' + escape(alt) + '" class="' + className + '" draggable="false">';
}
function avatar(seller, size = '') {
  if (seller.avatar) return image(seller.avatar, 'avatar ' + size);
  return '<span class="avatar ' + size + '" style="display:grid;place-items:center">' + icon('user') + '</span>';
}
function brand(id = 'home') {
  return '<a class="wordmark" href="' + href(id) + '" aria-label="Sewa home"><span class="mark" data-icon="mark"></span>sewa</a>';
}
function link(id, text, type = '', param, symbol) {
  return '<a class="button ' + type + '" href="' + href(id,param) + '">' + (symbol ? icon(symbol) : '') + escape(text) + '</a>';
}
function action(name, text, type = '', value = '', symbol) {
  return '<button type="button" class="button ' + type + '" data-action="' + name + '" data-value="' + escape(value) + '">' + (symbol ? icon(symbol) : '') + escape(text) + '</button>';
}
function square(id, symbol, label, param) {
  return '<a class="icon-button" href="' + href(id,param) + '" aria-label="' + escape(label) + '" title="' + escape(label) + '">' + icon(symbol) + '</a>';
}
function badge(text, mood = '', symbol) { return '<span class="pill ' + mood + '">' + (symbol ? icon(symbol) : '') + escape(text) + '</span>'; }
function row(title, sub, symbol, id, end, param) {
  const tag = id ? 'a' : 'div';
  return '<' + tag + ' class="row"' + (id ? ' href="' + href(id,param) + '"' : '') + '>' +
    (symbol ? '<span class="row-icon" data-icon="' + symbol + '"></span>' : '') +
    '<span class="row-label"><b>' + escape(title) + '</b>' + (sub ? '<small>' + escape(sub) + '</small>' : '') + '</span>' +
    (end ? '<span class="row-end">' + end + '</span>' : id ? '<span class="row-arrow" data-icon="right"></span>' : '') + '</' + tag + '>';
}
function actionRow(title, sub, symbol, name, value) {
  return '<button class="row" type="button" data-action="' + name + '" data-value="' + escape(value) + '"><span class="row-icon" data-icon="' + symbol +
    '"></span><span class="row-label"><b>' + escape(title) + '</b><small>' + escape(sub) + '</small></span>' + icon('right') + '</button>';
}
function title(heading, description, back) {
  return (back ? '<a class="back" href="' + href(back) + '">' + icon('back') + escape(screens[back].title) + '</a>' : '') +
    '<div class="screen-title"><h1>' + escape(heading) + '</h1>' + (description ? '<p>' + escape(description) + '</p>' : '') + '</div>';
}
function panel(heading, content, className = 'card') {
  return '<section class="' + className + '"><h3>' + escape(heading) + '</h3>' + content + '</section>';
}
function notice(heading, text, mood = '') { return panel(heading, '<p>' + escape(text) + '</p>', 'notice ' + mood); }
function section(heading, content, id, param) {
  return '<section class="section"><div class="section-top"><h2>' + escape(heading) + '</h2>' +
    (id ? square(id,'arrow','See ' + heading.toLowerCase(),param) : '') + '</div>' + content + '</section>';
}
function empty(heading, description, id, text, artwork) {
  return '<div class="empty">' + (artwork ? emptyIllustration(artwork) : '') + '<h3>' + escape(heading) + '</h3><p>' + escape(description) + '</p>' +
    (id ? link(id,text,'secondary') : '') + '</div>';
}
function input(name, label, config = {}) {
  const id = 'field-' + name;
  const attrs = [config.required === false ? '' : ' required', config.placeholder ? ' placeholder="' + escape(config.placeholder) + '"' : '',
    config.pattern ? ' pattern="' + config.pattern + '"' : '', config.maxlength ? ' maxlength="' + config.maxlength + '"' : ''].join('');
  const options = config.options?.map(value => '<option' + (value === config.value ? ' selected' : '') + '>' + escape(value) + '</option>').join('');
  let control;
  if (options) control = '<select id="' + id + '" name="' + name + '"' + attrs + '>' + options + '</select>';
  else if (config.type === 'textarea') control = '<textarea id="' + id + '" name="' + name + '"' + attrs + '>' + escape(config.value) + '</textarea>';
  else control = '<input id="' + id + '" name="' + name + '" type="' + (config.type || 'text') + '"' + (config.value ? ' value="' + escape(config.value) + '"' : '') + attrs + '>';
  return '<div class="field"><label for="' + id + '">' + escape(label) + '</label>' + control + (config.hint ? '<small class="hint">' + escape(config.hint) + '</small>' : '') + '</div>';
}
function form(id, content, submit, type = '') {
  return '<form class="fields" data-form="' + id + '">' + content + '<button class="button full ' + type + '">' + escape(submit) + '</button></form>';
}
function prices(seller = currentSeller()) {
  const price = servicePrice(seller);
  const fee = Math.round(price * .05);
  return '<dl class="price"><div><dt>Service</dt><dd>' + money(price) + '</dd></div><div><dt>Sewa service fee (5%)</dt><dd>' + money(fee) + '</dd></div><div class="total"><dt>Total</dt><dd>' + money(price + fee) + '</dd></div></dl>';
}
function profile(seller, subtitle) {
  return '<div class="profile">' + avatar(seller) + '<div><h3>' + escape(seller.name) + '</h3><p>' + escape(subtitle || seller.firm) + '</p></div></div>';
}
function sellerGrid(list) { return '<div class="seller-grid">' + list.map(sellerCard).join('') + '</div>'; }
function categoryCard(category) {
  return '<a class="category" href="' + href('category',category.id) + '">' + image(category.art) + escape(category.name) + '</a>';
}
function searchBox() {
  return '<form class="search" data-form="search" role="search">' + icon('search') + '<label class="sr-only" for="service-search">Search services</label>' +
    '<input type="search" id="service-search" name="query" value="' + escape(state.query) + '" placeholder="Search services or sellers"><button aria-label="Search">' + icon('arrow') + '</button></form>';
}
function chip(name, pressed, event = 'filter', symbol) {
  return '<button class="chip" type="button" data-action="' + event + '" data-value="' + escape(name) + '" aria-pressed="' + pressed + '">' + (symbol ? icon(symbol) : '') + escape(name) + '</button>';
}
function promo() {
  const ad = campaigns[state.campaign];
  return '<a class="hero ' + ad.theme + '" href="' + href('offer',ad.id) + '"><div class="hero-copy"><span class="kicker">' + escape(ad.kicker) + '</span><h2>' + escape(ad.title) +
    '</h2><p>' + escape(ad.description) + '</p><span class="button">' + escape(ad.action) + ' ' + icon('arrow') + '</span></div>' + image(ad.art,'hero-mobile') + image(ad.wide,'hero-wide') + '</a>' +
    '<div class="promo-indicators" aria-label="Campaigns">' + campaigns.map((item,index) => '<button type="button" data-action="campaign" data-value="' +
      index + '" aria-label="' + escape(item.title) + '" aria-pressed="' + (index === state.campaign) + '"><i></i></button>').join('') + '</div>';
}
const views = {
  home: () => '<h1 class="home-title">Good help, close by.</h1>' + searchBox() +
    '<div class="categories">' + categoryList.slice(0,4).map(categoryCard).join('') + '</div>' + promo() +
    section('Featured providers',sellerGrid(sellers.slice(0,2)),'browse') +
    section('Jobs around the home',sellerGrid(sellers.slice(2,6)),'categories'),
  categories: () => title('Find a service','Explore what local providers can help with.','home') + '<div class="category-grid">' + categoryList.map(categoryCard).join('') + '</div>',
  category: param => {
    const category = catById(param);
    const matches = sellers.filter(seller => seller.category === category.id);
    return title(category.name,category.description,'categories') + image(category.art,'cover-wide') +
      section('Subservices',subserviceArtCards(category.id)) +
      section('Available services',matches.length ? sellerGrid(matches) :
        empty('No sample listings yet','Explore another category to see available sample providers.','categories','Browse categories','listings'));
  },
  browse: () => {
    const query = state.query.toLowerCase();
    const matches = sellers.filter(seller => [seller.firm,seller.service,seller.name,catById(seller.category).name].join(' ').toLowerCase().includes(query))
      .filter(seller => state.filter === 'All' || (state.filter === 'Sponsored' && seller.featured) || (state.filter === 'Under LKR 5,000' && seller.price < 5000) || (state.filter === 'Top rated' && Number(seller.rating) >= 4.9));
    if (state.browseSort === 'Price: low to high') matches.sort((a,b) => a.price-b.price);
    if (state.browseSort === 'Rating') matches.sort((a,b) => Number(b.rating)-Number(a.rating));
    return title('Browse services','Find the right provider for the job.','home') + searchBox() + '<div class="chips">' +
      ['All','Top rated','Under LKR 5,000','Sponsored'].map(name => chip(name,state.filter === name)).join('') +
      '<button type="button" class="chip illustrated-chip" data-action="sort-results">' + emptyIllustration('sort') + 'Sort results</button></div>' +
      (matches.length ? sellerGrid(matches) : empty('No search results','Try another name or clear the filters.','categories','Browse categories','search'));
  },
  service: param => {
    const seller = byId(param || state.seller);
    return title(seller.service,seller.firm,'browse') + image(seller.category,'cover-wide') +
      '<div class="compact toolbar">' + badge('★ ' + seller.rating + ' (' + seller.reviews + ')') + badge(seller.duration) + (seller.featured ? badge('Sponsored · Demo') : '') + '</div>' +
      panel('What’s included','<p>' + escape(seller.description) + '</p>') +
      '<a class="row" href="' + href('provider',seller.id) + '"><span class="row-label">' + profile(seller,'Verified seller · ' + seller.area) + '</span>' + icon('right') + '</a>' +
      '<div class="section actions">' + link('book','Book · ' + money(seller.price),'',seller.id,'calendar') +
      action('save',state.saved.has(seller.id) ? 'Saved' : 'Save service','secondary',seller.id,'heart') + '</div>';
  },
  provider: param => {
    const seller = byId(param || state.seller);
    return title(seller.firm,seller.area,'service') + panel('Meet your provider','<div class="compact">' + profile(seller) + '</div><div class="compact toolbar">' +
      badge('Verified seller','good','shield') + badge('★ ' + seller.rating + ' · ' + seller.reviews + ' reviews') + '</div>') +
      section('Services',sellerGrid([seller])) + section('Sample review',panel('“Friendly and on time.”','<p>Clear communication and really careful work. · Demo review</p>'));
  },
  saved: () => title('Saved services','Keep services you might want to book.','home') +
    (state.saved.size ? sellerGrid(sellers.filter(seller => state.saved.has(seller.id))) : empty('No saved services yet','Tap the heart on a service to find it here.','browse','Browse services','saved')),
  offer: param => {
    const ad = campaigns.find(campaign => campaign.id === param) || campaigns[state.campaign];
    return title(ad.title,ad.description,'home') + image(ad.art,'cover-wide') +
      section('For your home',notice('Fictional campaign','This ad is sample content for the prototype.') + (ad.category ?
        link('category',ad.action,'full',ad.category,'arrow') : link('categories',ad.action,'full',null,'arrow')));
  },
};

const bookingStages = [
  ['requested','Request sent','Your payment was confirmed. The seller has up to 24 hours to respond.'],
  ['confirmed','Booking confirmed','Your seller accepted the request. You can now message them.'],
  ['arrived','Your seller has arrived','Share the start PIN in person when you’re ready for work to begin.'],
  ['job','Job in progress','Check the finished work before sharing the end PIN.'],
  ['complete','Job complete','The end PIN was entered. You can now review the service.'],
];
const dates = ['Saturday, 12 December','Sunday, 13 December','Monday, 14 December'];
const times = ['9:00 AM','10:00 AM','11:30 AM','2:00 PM','4:00 PM'];
const bookingForms = () => input('day','Date',{options:dates,value:state.schedule.day}) + input('time','Time',{options:times,value:state.schedule.time});
function pin(value) {
  return '<div class="pin"><span class="sr-only">PIN ' + value.split('').join(' ') + '</span>' +
    value.split('').map(digit => '<b aria-hidden="true">' + digit + '</b>').join('') + '</div>';
}
function bookingPanel(seller) {
  return panel(seller.service,'<div class="compact">' + profile(seller) + '</div><div class="list">' +
    row('Scheduled time',state.schedule.day + ' · ' + state.schedule.time,'calendar') +
    row('Service address',state.schedule.address + ', ' + state.area,'pin') + '</div>');
}
function bookingTimeline(stage) {
  return '<ol class="timeline">' + bookingStages.map(([id,label],index) =>
    '<li' + (index === stage ? ' aria-current="step"' : '') + '><span>' + (index <= stage ? icon('check') : '') + '</span>' + escape(label) + '</li>').join('') + '</ol>';
}
function bookingProgress(stage) {
  const [id, heading, description] = bookingStages[stage];
  const seller = currentSeller();
  const buttons = [
    link('confirmed','Simulate acceptance','secondary') + link('expired','Simulate expiry','outline'),
    link('arrived','Simulate arrival','secondary'),
    link('job','Simulate start PIN entered','secondary'),
    link('complete','Simulate end PIN entered','secondary'),
    '',
  ];
  const change = stage === 1 && state.rescheduleProposal ?
    notice('New appointment proposed',state.rescheduleProposal + '. Your current booking stays confirmed until the seller responds.','warn') : '';
  const controls = stage === 0 ? link('cancel','Withdraw request','outline') :
    stage === 4 ? link('review','Rate service') + link('receipt','View receipt','secondary') :
    link('chat','Message seller','outline');
  return title(heading,description,'bookings') +
    (stage === 2 ? panel('Start PIN',pin('428607')) : '') +
    (stage === 3 ? panel('End PIN',state.showEnd ? pin('795126') : '<p>Reveal the PIN after you have checked the work.</p><div class="compact">' + action('show-pin','Reveal end PIN','secondary') + '</div>') : '') +
    (stage === 4 && state.review ? notice('Review saved',state.review,'good') : '') +
    bookingPanel(seller) + change + panel('Booking progress',bookingTimeline(stage)) +
    '<div class="actions compact">' + controls + '</div>' +
    (buttons[stage] ? '<section class="notice"><p>Prototype controls</p><div class="actions compact">' + buttons[stage] + '</div></section>' : '') +
    (['confirmed','arrived','complete'].includes(id) ? '<div class="list">' +
      (stage === 4 ? row('Get help with this job','Request a refund or report an issue','help','refund') :
        (stage === 1 ? row('Reschedule','Propose a different time','calendar','reschedule') : '') + row('Cancel booking','Review cancellation terms','flag','cancel')) + '</div>' : '');
}
function bookingHistory() {
  const status = state.cancelled ? 'cancelled' : state.bookingView || 'confirmed';
  const active = {
    requested:['Awaiting seller response','Pending','warn'],
    confirmed:[state.schedule.day + ' · ' + state.schedule.time,'Confirmed','good'],
    arrived:['Your seller has arrived','Arrived','good'],
    job:['Your seller is working','In progress','good'],
  }[status];
  const closed = {
    complete:['Job complete','Complete','good','complete'],
    expired:['Request expired','Refund due','','expired'],
    cancelled:['Booking cancelled','Cancelled','bad','cancel'],
  }[status];
  const chips = '<div class="chips">' + ['Upcoming','Past'].map(label => chip(label,state.bookingStatus === label,'booking-filter')).join('') + '</div>';
  if (state.bookingStatus === 'Upcoming') {
    return chips + (active ? '<div class="list">' +
      row(currentSeller().service,active[0],'calendar',status,badge(active[1],active[2])) + '</div>' :
      empty('No upcoming bookings','Find a service when you need a hand.','browse','Browse services','bookings'));
  }
  return chips + '<div class="list">' +
    (closed ? row(currentSeller().service,closed[0],'calendar',status === 'cancelled' ? null : closed[3],badge(closed[1],closed[2])) : '') +
    row('Tap and leak repair','25 November · Completed','check','complete',badge('Complete','good')) +
    row('Garden tidy-up','18 November · Refund due','card','expired',badge('Refund due')) + '</div>';
}
Object.assign(views,{
  book: param => {
    const seller = byId(param || state.seller);
    return title('Review your booking','Choose a time and confirm your address.','service') + panel(seller.service,'<div class="compact">' + profile(seller, selectedPackage(seller).name + ' · ' + selectedPackage(seller).duration) + '</div>') +
      '<div class="card">' + form('book','<div class="field-grid">' + bookingForms() + '</div>' +
        input('address','Service address',{value:state.schedule.address}) +
        panel('Price breakdown',prices(seller)) + '<p class="small shade">Pay before sending the request. Full refund if the seller declines or does not respond within 24 hours.</p>','Continue to payment') + '</div>';
  },
  pay: () => title('Payment','Pay to submit your booking request.','book') +
    panel('Booking total',prices()) +
    '<div class="list">' + row('Demo card ending in 4242','Simulated checkout','card',null,badge('Selected')) + '</div>' +
    '<div class="section">' + link('payment-pending','Pay ' + money(Math.round(servicePrice(currentSeller()) * 1.05)),'full',null,'lock') + '</div>' +
    notice('Demo payment','This prototype uses a sample card. There is no payment or network request.'),
  'payment-pending': () => title('Confirming your payment','We’re waiting for the payment confirmation.','pay') +
    notice('Payment pending','Check the status before trying to pay again.','warn') +
    '<div class="actions compact">' + link('requested','Simulate confirmation') + link('payment-failed','Simulate failure','outline') + '</div>',
  'payment-failed': () => title('Payment didn’t go through','Your request hasn’t been sent.','pay') +
    notice('Payment failed','Try checkout again or return to the booking.','bad') + link('pay','Try again','full'),
  requested: () => bookingProgress(0),
  confirmed: () => bookingProgress(1),
  arrived: () => bookingProgress(2),
  job: () => bookingProgress(3),
  complete: () => bookingProgress(4),
  expired: () => title('Your request expired','The seller did not respond within 24 hours.','bookings') +
    notice('Full refund due','A full refund is due on the original payment method in this example.','warn') + link('browse','Find another seller','full'),
  cancel: () => title('Cancel this booking?','Check the estimated refund before cancelling.','bookings') + emptyIllustration('cancel') +
    bookingPanel(currentSeller()) + notice('Cancellation terms','The refund depends on your scheduled time and whether the seller has arrived. This example shows a cancellation more than 24 hours before the job.') +
    panel('Estimated refund',prices()) + '<div class="actions">' + action('cancel-booking','Confirm cancellation','danger') + link('confirmed','Keep booking','outline') + '</div>',
  refund: () => state.refundDrafted ? title('Dispute submitted','The issue is awaiting review.','complete') +
    notice('Decision pending','A refund has not been approved. View the shared pilot to see both the approval and send steps.','warn') + link('pilot-ops','View sample operator queue','outline') :
    title('Request a refund','Tell us what happened with the work.','complete') + emptyIllustration('refund') +
    form('refund',input('reason','Reason',{options:['Work incomplete','Quality issue','Wrong service','Other']}) +
      input('details','Details',{type:'textarea',placeholder:'Describe what happened'}) + input('evidence','Attach evidence (optional)',{type:'file',required:false}),'Send request'),
  review: () => title('Rate your service','Share your experience with the seller.','complete') +
    '<div class="chips" aria-label="Rating">' + [1,2,3,4,5].map(n => chip(n + ' ★',state.rating === n,'rating')).join('') + '</div>' +
    form('review',input('review','Review',{type:'textarea',placeholder:'How did the service go?',value:state.drafts.review}), 'Publish demo review'),
  bookings: () => title('Your bookings','Upcoming and past services.','home') + bookingHistory(),
  receipt: () => title('Booking receipt','SEWA-1042 · Sample transaction','bookings') +
    bookingPanel(currentSeller()) + panel('Amount paid',prices()) + notice('Sample receipt','Payment method: demo card ending in 4242.'),
  reschedule: () => title('Reschedule booking','Choose a proposed date and time.','confirmed') +
    form('reschedule',bookingForms(),'Send reschedule request'),
});

function metrics(items) {
  return '<div class="metric-grid">' + items.map(([label,value]) => '<div class="metric"><p>' + escape(label) + '</p><b>' + escape(value) + '</b></div>').join('') + '</div>';
}
function sellerRequest() {
  return bookingPanel(currentSeller()) + panel('Estimated payout','<dl class="price"><div><dt>Service price</dt><dd>' + money(servicePrice(currentSeller())) + '</dd></div><div><dt>Sewa commission (10%)</dt><dd>' +
    money(Math.round(servicePrice(currentSeller()) * .10)) + '</dd></div><div class="total"><dt>Estimated payout</dt><dd>' + money(Math.round(servicePrice(currentSeller()) * .90)) + '</dd></div></dl>');
}
Object.assign(views,{
  become: () => title('Offer your services','Find local customers and set your own schedule.','account') +
    image('campaign-seller','cover-wide') + '<div class="list">' + row('Set your price','Publish your services and availability.','briefcase') +
    row('Get paid through Sewa','Track your earnings and payouts.','bank') +
    row('Confirm jobs with PINs','Buyers verify the start and finish in person.','shield') + '</div><div class="section">' +
    link('nic','Start seller setup','full') + '</div>',
  nic: () => title('Verify your identity','Preview the documents a seller submits for verification.','become') +
    notice('Use sample data','This prototype does not upload any files. Please use dummy files or leave the sample uploads empty.') +
    form('nic',input('nic','Sample NIC number',{placeholder:'Demo ID',required:false}) +
      input('front','NIC front',{type:'file',required:false}) + input('back','NIC back',{type:'file',required:false}) +
      input('selfie','Selfie',{type:'file',required:false}),'Submit for demo review'),
  'seller-profile': () => title('Seller profile','Set what buyers see when they find you.','services') +
    form('seller-profile',input('display','Display name',{value:state.drafts.display || state.username}) +
      input('bio','About your work',{type:'textarea',value:state.drafts.bio || 'I help with regular home cleaning and deep cleans around Colombo.'}) +
      input('area','Service area',{options:['Colombo 05','Colombo 06','Nugegoda','Rajagiriya'],value:state.area}),'Save profile'),
  services: () => title('My services','Manage your listings and incoming requests.') +
    '<div class="actions">' + link('new-service','Create service','',null,'plus') + link('seller-profile','Edit profile','outline') + '</div>' +
    section('Incoming requests','<div class="list">' + row('Home cleaning','Amani Jayasinghe · Saturday, 12 December','calendar','seller-request',badge('New','warn')) +
      row('Tap and leak repair','Kasun M. · Accepted','briefcase','seller-job') + '</div>') +
    section('Your listings','<div class="list">' + (state.customService ? row(state.customService,'Demo listing','briefcase','ad-review',badge(state.publishedAd ? 'Published' : 'Draft',state.publishedAd ? 'good' : '')) : '') +
      row('Home cleaning','LKR 4,800 · Active','briefcase','service',badge('Active','good'),'nadeesha') + row('Boost a listing','Preview sponsored placement','bolt','boost') +
      row('Seller plans','Compare Basic and Pro','layers','plans') + '</div>'),
  'new-service': () => title('Create a service','Set a clear title, scope and price.','services') +
    form('new-service',input('name','Service title',{value:state.customService,placeholder:'e.g. Two-hour apartment clean'}) +
      input('category','Category',{options:categoryList.map(cat => cat.name)}) +
      input('price','Price in LKR',{type:'number',placeholder:'4800',value:state.drafts.price}) +
      input('detail','Description',{type:'textarea',value:state.drafts.detail,placeholder:'Describe what’s included'}) +
      input('cover','Cover photo (optional)',{type:'file',required:false}),'Save demo listing'),
  'seller-request': () => title('Review this request','Respond within 24 hours.','services') + sellerRequest() +
    (state.declined ? notice('Request declined','The buyer sees a full refund in this sample.','warn') :
      '<div class="actions">' + action('seller-accept','Accept booking') + action('seller-decline','Decline','outline') + '</div>'),
  'seller-job': () => {
    const phase = state.jobStage;
    const detail = [
      action('seller-arrive','Mark arrived','full'),
      form('start-pin',input('pin','Buyer’s start PIN',{pattern:'[0-9]{6}',hint:'Demo PIN: 428607',maxlength:6}),'Start job'),
      form('end-pin',input('pin','Buyer’s end PIN',{pattern:'[0-9]{6}',hint:'Demo PIN: 795126',maxlength:6}),'Complete job'),
      link('earnings','View earnings','full'),
    ][phase];
    return title('Manage this job',['Accepted','Arrived','In progress','Completed'][phase],'services') +
      bookingPanel(currentSeller()) + '<section class="section">' + detail + '</section>';
  },
  earnings: () => title('Your earnings','Track pending funds and completed payouts.','services') +
    metrics([['Pending','LKR 8,120'],['Available','LKR 12,450'],['Paid this month','LKR 26,800']]) +
    notice('Payout schedule','Available earnings are paid in Monday and Thursday batches.') +
    section('Recent activity','<div class="list">' + row('Home cleaning','Funds on hold after completion','clock',null,badge('Pending','warn')) +
      row('Bank transfer','Reference SEWA-0912','bank',null,'LKR 12,600') + row('Payout account','Manage your bank account','card','bank') + '</div>'),
  bank: () => title('Bank account','Add the account used for payouts.','earnings') +
    form('bank',input('holder','Account holder',{value:state.drafts.holder || 'Demo Seller'}) +
      input('bank','Bank',{options:['Commercial Bank','Bank of Ceylon','Sampath Bank','Hatton National Bank'],value:state.drafts.bank}) +
      input('number','Demo account number',{pattern:'[0-9]{6,16}',value:state.drafts.number,placeholder:'0000000000'}),'Save payout account'),
  boost: () => title('Boost a listing','Preview paid placement for one service.','services') +
    image('cleaning','cover-wide') + notice('How it appears','Sponsored listings carry a clear label on the buyer feed.') +
    form('boost',input('budget','Boost duration',{options:['7 days · LKR 900','14 days · LKR 1,500'],value:state.boostWindow}),'Review boost'),
  'boost-pay': () => title('Boost checkout','Home cleaning · Sample campaign','boost') +
    panel('Campaign duration and price','<p class="big-number">' + escape(state.boostWindow) + '</p>') +
    notice('Demo purchase','No listing will be promoted or charged.') + action('purchase','Confirm sample boost','full','service'),
  plans: () => title('Seller plans','Compare marketplace tools for your business.','services') +
    panel('Basic','<p>Publish services and respond to booking requests.</p>') +
    panel('Pro','<p>Sample subscription with business insights and additional listing tools.</p><div class="compact">' + link('plan-pay','Review Pro plan') + '</div>'),
  'plan-pay': () => title('Pro checkout','Review your sample subscription.','plans') +
    panel('Sewa Pro','<p>Demo monthly price</p><div class="big-number">LKR 2,500</div>') +
    notice('Demo purchase','No subscription or charge will be created.') + action('purchase','Confirm sample plan','full','services'),
});

function faq(question, answer) {
  return '<details class="card"><summary>' + escape(question) + '</summary><p>' + escape(answer) + '</p></details>';
}
const accountRows = () => (state.role === 'Seller' ? row('My services','Manage listings and jobs','briefcase','services') : row('Become a seller','Offer your services on Sewa','briefcase','become')) +
  row('Messages','Conversations about your jobs','chat','chats') + row('Notifications','Booking, payout and account updates','bell','notifications-inbox') + row('Saved services','Your shortlist','heart','saved') +
  row('Company account','Manage team bookings and billing','building','company') +
  row('Settings','Language, security and notifications','settings','settings') +
  row('Help centre','Find answers or report a problem','help','help');
Object.assign(views,{
  account: () => title('Your account',null,'home') + panel(state.username,'<p>' + escape(state.email) + '</p><div class="actions compact">' +
    link('edit-account','Edit account','secondary') + action('switch-role','Switch to ' + (state.role === 'Buyer' ? 'seller' : 'buyer'),'outline') + '</div>') +
    '<div class="list">' + accountRows() + '</div>',
  'edit-account': () => title('Edit account','Update your name and email.','account') +
    form('account',input('username','Display name',{value:state.username}) + input('email','Email',{type:'email',value:state.email}),'Save changes'),
  'delete-account': () => title('Delete account','Review before confirming.','settings') + emptyIllustration('delete') +
    notice('Demo deletion','This action clears the sample account details in this session. It does not affect a real account.','bad') +
    form('delete',input('confirm','Type DELETE to confirm',{pattern:'DELETE'}),'Delete sample account','danger'),
  chats: () => title('Messages','Conversations about your bookings.','account') + '<div class="list">' +
    row(currentSeller().name,state.messages.at(-1) || 'I’ll be there at the scheduled time.','chat','chat',badge('Booking')) + '</div>',
  chat: () => title(currentSeller().name,'Booking conversation · Sample messages','chats') +
    '<div class="toolbar">' + link('chat-options','Chat options','secondary',null,'settings') + '</div><div class="chat-log" aria-live="polite">' +
    '<small>Today</small><div class="bubble">Hi, thanks for booking. I’ll be there at the scheduled time.</div><div class="bubble mine">Thanks! Please ring the bell when you arrive.</div>' +
    state.messages.map(message => '<div class="bubble mine">' + escape(message) + '</div>').join('') + '</div>' +
    form('chat',input('message','Message',{placeholder:'Write a message',maxlength:250}),'Send demo message'),
  'chat-options': () => title('Chat options',currentSeller().name,'chat') + '<div class="list">' +
    actionRow(state.muted ? 'Unmute conversation' : 'Mute conversation','Manage alerts for this thread','bell','mute') +
    row('Report conversation','Send an issue to support','flag','report') + '</div>',
  settings: () => title('Settings',null,'account') + '<div class="list">' +
    row('Language',state.language,'world','language') + row('Change password','Manage your sign-in','lock','password') +
    row('Notifications','Preview notification permission','bell','notifications') + row('Delete account','Review the sample deletion flow','flag','delete-account') + '</div>',
  language: () => title('App language','Choose your preferred language.','settings') +
    form('language',input('language','Language',{options:['English','සිංහල','தமிழ்'],value:state.language}),'Save preference') +
    notice('Prototype language','Screen copy in this demo is in English.'),
  password: () => title('Change password','Use demo values in this form.','settings') +
    form('password',input('current','Current password',{type:'password'}) + input('new','New password',{type:'password',pattern:'.{8,}',hint:'8 characters or more.'}),'Update demo password'),
  help: () => title('Help centre','Find answers or get support with a booking.','account') +
    faq('When do I pay?','Pay before sending a request. The seller has up to 24 hours to respond.') +
    faq('When do I get a full refund?','If the seller declines or does not respond within 24 hours, a full refund is due.') +
    faq('How do the PINs work?','Share the start PIN in person when ready. Check the finished work before sharing the end PIN.') +
    '<div class="section">' + link('report','Report an issue','full',null,'flag') + '</div>',
  report: () => title('Report an issue','Tell us what happened.','help') + emptyIllustration('report') +
    form('report',input('topic','Topic',{options:['Booking','Payment','Seller','Account','Other']}) +
      input('detail','What happened?',{type:'textarea',placeholder:'Add enough detail for support.'}),'Send demo report'),
  'report-sent': () => title('Report received','Sample reference SEWA-HELP-14','help') +
    notice('Demo report saved','This preview doesn’t send a request to support.','good') + link('help','Back to help','full'),
  landing: () => title('Local help for the jobs at home','Browse providers in and around Colombo.') +
    image('campaign-marketplace','cover-wide') + '<div class="section actions">' + link('welcome','Get started') + link('home','Explore services','outline') + '</div>',
  welcome: () => title('Welcome to Sewa','Book local help or offer your skills on your own schedule.','landing') +
    image('auth-welcome','cover-wide auth-art') + '<div class="section fields">' + link('signup','Create an account','full') + link('login','Sign in','secondary full') + '</div>',
  login: () => title('Sign in','Use sample credentials for this preview.','welcome') +
    form('login',input('email','Email',{type:'email',value:'demo@example.test'}) +
      input('password','Demo password',{type:'password',value:'sewademo'}),'Sign in to demo') +
    '<a class="text-link" href="#forgot">Forgot password?</a>',
  signup: () => title('Create your account','Enter sample details to preview onboarding.','welcome') +
    form('signup',input('name','Full name',{value:'Amani Jayasinghe'}) +
      input('email','Email',{type:'email',value:'amani@example.test'}) +
      input('password','Demo password',{type:'password',value:'sewademo',pattern:'.{8,}'}),'Continue'),
  phone: () => title('Your mobile number','Preview phone verification.','signup') +
    form('phone',input('phone','Mobile number',{type:'tel',placeholder:'+94 77 000 0000',value:'0770000000',pattern:'[+0-9 ]{9,18}'}),'Continue') +
    notice('Demo verification','No SMS will be sent.'),
  'verify-phone': () => title('Verify your phone','Enter the six-digit sample code.','phone') +
    form('verify-phone',input('code','Verification code',{pattern:'[0-9]{6}',maxlength:6,hint:'Demo code: 123456'}),'Verify number'),
  'choose-role': () => title('How will you use Sewa?','Choose a role. You can switch in Account.','verify-phone') +
    '<div class="list">' + actionRow('Book a service','Find help for your home','home','choose-role','Buyer') +
    actionRow('Offer services','Get bookings from local customers','briefcase','choose-role','Seller') + '</div>',
  notifications: () => title('Stay on top of your bookings','Get reminders and updates about scheduled jobs.','choose-role') +
    notice('Notifications preview','In the app, this is where you can allow job updates.') +
    '<div class="actions">' + action('notifications','Allow in demo') + action('notifications','Maybe later','outline') + '</div>',
  forgot: () => title('Reset your password','Enter your account email.','login') +
    form('forgot',input('email','Email',{type:'email',value:'demo@example.test'}),'Send demo reset link'),
  'forgot-sent': () => title('Check your email','This screen previews the reset email confirmation.','forgot') +
    notice('Demo email','No email has been sent.') + link('reset','Open sample reset link','full'),
  reset: () => title('Choose a new password','Use a demo password to preview the final step.','forgot-sent') +
    form('reset',input('pass','New demo password',{type:'password',pattern:'.{8,}',hint:'8 characters or more.'}),'Save and sign in'),
  company: () => title('Company account','Manage bookings for your workplace.','account') +
    panel('Island Studio · Demo company','<p>Colombo 05 · Office operations</p><div class="compact">' + badge('Approved','good') + '</div>') +
    metrics([['Team members',String(3 + (state.invites?.length || 0))],['This month','LKR 24,150']]) +
    '<div class="list">' + row('Team members','Invite or review your team','user','company-team') +
    row('Monthly statement','December · Card payments','card','company-invoice') +
    row('Book for your company','Find workplace services','briefcase','browse') + '</div>',
  'company-team': () => title('Company team','Manage people who can book for your company.','company') +
    '<div class="list">' + row('Dinuka Silva','Owner','user') + row('Amani Jayasinghe','Admin','user') + row('Rehana Hamid','Member','user') +
    (state.invites || []).map(email => row(email,'Demo invitation','mail',null,badge('Invited','warn'))).join('') + '</div>' +
    '<div class="section">' + form('invite',input('email','Work email',{type:'email',placeholder:'name@example.test'}),'Add sample invite') + '</div>',
  'company-invoice': () => title('Monthly statement','Island Studio · December · STMT-0026','company') +
    panel('Total paid by card','<div class="big-number">LKR 24,150</div><p>Sample statement of individually paid bookings.</p>') +
    '<div class="list">' + row('Office cleaning','8 December','briefcase',null,'LKR 14,700') + row('AC maintenance','12 December','briefcase',null,'LKR 9,450') + '</div>',
  guide: () => title('Sewa brand and UI library','Visual rules and reusable patterns for the marketplace.','home') +
    panel('Brand and color',brand() + '<p>Use monochrome for navigation, forms and actions. Reserve stronger color for editorial art and semantic status.</p><div class="swatches">' +
      [['Ink','#111110'],['Paper','#FFFFFF'],['Surface','#F3F3F0'],['Lilac','#DEDBFC']].map(([name,color]) => '<div class="swatch"><i style="background:' + color + '"></i>' + name + '<br>' + color + '</div>').join('') + '</div>') +
    panel('Type and voice','<p>Use Manrope for concise English UI. Keep actions direct and prices in LKR. Pair Noto Sans Sinhala and Noto Sans Tamil in production and check copy with native speakers.</p>') +
    panel('Illustration',image('weekend','cover-wide') + '<p>Use original flat editorial scenes with distinct service palettes and recognizable Sri Lankan settings. Use portraits for provider identity and simple line icons for controls.</p>') +
    panel('Actions and status','<div class="toolbar compact">' + link('book','Primary action') + link('categories','Secondary','secondary') +
      badge('Confirmed','good','check') + badge('Waiting','warn','clock') + '</div>') +
    panel('Forms and feedback',input('sample','Example field',{placeholder:'Enter a sample value',required:false}) + notice('Payment pending','Keep payment and seller acceptance visibly separate.','warn')) +
    panel('Accessibility','<p>Keep a visible keyboard focus ring and use icon and text labels together. Text and layout should scale without horizontal page scrolling. Illustrated categories use adjacent text labels.</p>'),
});

const adminData = {
  'admin-nic': { title:'Identity review', subtitle:'Review submitted seller identity checks.', headers:['Seller','Submitted','Status','Action'], records:[
    ['Tharushi Silva','12 Dec · 09:18','Awaiting review','Review'],['Sameer Jaleel','11 Dec · 14:36','Awaiting review','Review'],['Malini Fernando','9 Dec · 10:21','Verified',null]] },
  'admin-refunds': { title:'Refund and dispute queue', subtitle:'Review reported issues and sample refunds.', headers:['Booking','Reason','Amount','Action'], records:[
    ['SEWA-1032','Work incomplete','LKR 3,675','Review'],['SEWA-1024','Seller declined','LKR 5,040','Review'],['SEWA-1007','Expired request','LKR 4,095',null]] },
  'admin-sellers': { title:'Sellers', subtitle:'Monitor seller status and reports.', headers:['Seller','Category','Status','Action'], records:[
    ['Nadeesha Perera','Cleaning','Active','View'],['Imran Farook','Plumbing','Active','View'],['Akila Dias','Painting','Reported','Review']] },
  'admin-companies': { title:'Company applications', subtitle:'Review company access requests.', headers:['Company','Area','Status','Action'], records:[
    ['Island Studio','Colombo 05','Approved',null],['Bayleaf Works','Rajagiriya','Pending','Review'],['Southline Office','Nugegoda','Pending','Review']] },
  'admin-boosts': { title:'Boosted listings', subtitle:'Track sponsored placement and paid campaigns.', headers:['Service','Budget','Status','Action'], records:[
    ['Home cleaning','LKR 900/day','Active','View'],['Single-room painting','LKR 1,500/day','Scheduled','View']] },
};
function dataTable(headers, records) {
  return '<div class="table-scroll" tabindex="0" aria-label="' + escape(headers[0] + ' table') + '"><table><thead><tr>' +
    headers.map(col => '<th scope="col">' + escape(col) + '</th>').join('') + '</tr></thead><tbody>' +
    records.map(record => '<tr>' + record.map(cell => '<td>' + cell + '</td>').join('') + '</tr>').join('') + '</tbody></table></div>';
}
function adminTable(id) {
  const data = adminData[id];
  return title(data.title,data.subtitle,'admin') + dataTable(data.headers,data.records.map((record,index) => {
    const resolved = state.adminResolved.has(id + ':' + index);
    return [escape(record[0]),escape(record[1]),escape(record[2]),resolved ? badge('Reviewed','good') : record[3] ?
      '<button class="text-link" data-action="admin-review" data-value="' + id + ':' + index + '">' + record[3] + '</button>' : '—'];
  }));
}
const features = ['New sign-ups','Bookings','Payments','Sponsored listings','Pro subscriptions','Maintenance mode'];
Object.assign(views,{
  admin: () => title('Marketplace overview','Sewa administration · Demo data') +
    metrics([['Seller balances','LKR 148,230'],['Refund buffer','LKR 32,000'],['Due payouts','LKR 79,600'],['Open disputes','3']]) +
    '<div class="admin-grid">' +
    panel('Review queues','<div class="list">' + row('Identity checks','2 awaiting review','shield','admin-nic') + row('Refund and dispute queue','3 sample cases','flag','admin-refunds') +
      row('Company requests','2 pending approvals','building','admin-companies') + '</div>') +
    panel('Marketplace operations','<div class="list">' + row('Payout runs','Next batch Monday','bank','admin-payouts') + row('Seller status','Listings and reports','user','admin-sellers') +
      row('Sponsored listings','Sample active campaigns','bolt','admin-boosts') + '</div>') +
    panel('Settings','<div class="list">' + row('Price guidance','Category ranges','card','admin-prices') + row('Marketplace switches','Manage availability','settings','admin-settings') +
      row('Audit log','Review admin actions','clock','admin-audit') + '</div>') + '</div>',
  'admin-nic': () => adminTable('admin-nic'),
  'admin-refunds': () => adminTable('admin-refunds'),
  'admin-sellers': () => adminTable('admin-sellers'),
  'admin-companies': () => adminTable('admin-companies'),
  'admin-boosts': () => adminTable('admin-boosts'),
  'admin-payouts': () => title('Payout runs','Review batches before exporting.','admin') +
    '<div class="list">' + row('Monday, 14 December','15 providers · LKR 79,600','bank','admin-run',badge('Draft','warn')) +
    row('Thursday, 10 December','12 providers · LKR 61,900','bank','admin-run',badge('Paid','good')) + '</div>',
  'admin-run': () => title('Payout run PAY-0126','Monday, 14 December · Sample batch','admin-payouts') +
    metrics([['Providers','15'],['Batch total','LKR 79,600']]) + dataTable(['Provider','Reference','Amount'],[
      ['Nadeesha Perera','SEWA-0821','LKR 12,600'],['Imran Farook','SEWA-0822','LKR 8,550'],['Akila Dias','SEWA-0823','LKR 15,300']]) +
    notice('Sample batch','Showing three representative transfers. The full batch is simulated.'),
  'admin-prices': () => title('Price guidance','Set a reference range per category.','admin') +
    form('admin-prices',input('category','Category',{options:categoryList.map(cat => cat.name),value:state.drafts.priceCategory}) +
      '<div class="field-grid">' + input('low','Low price (LKR)',{type:'number',value:state.drafts.low || '3500'}) +
      input('high','High price (LKR)',{type:'number',value:state.drafts.high || '6500'}) + '</div>','Save demo range'),
  'admin-settings': () => title('Marketplace switches','Toggle example settings.','admin') +
    '<div class="list">' + features.map(feature => actionRow(feature,state.switches.has(feature) ? 'Enabled' : 'Disabled','settings','feature',feature)).join('') + '</div>' +
    notice('Demo controls','These changes only affect this preview.'),
  'admin-audit': () => title('Audit log','Latest sample admin activity.','admin') +
    dataTable(['When','Actor','Action'],[
      ...state.adminActions.map(label => ['Just now','Demo admin',escape(label)]),['12 Dec, 09:21','Demo admin','Reviewed seller verification'],
      ['11 Dec, 16:08','Demo admin','Prepared payout batch'],['10 Dec, 12:41','Demo admin','Updated category guidance']]),
});

function route() {
  const [id,param = ''] = location.hash.slice(1).split('/');
  try { return [Object.hasOwn(screens,id) ? id : 'home',decodeURIComponent(param)]; }
  catch { return ['home','']; }
}
function go(id, param) {
  const destination = href(id,param);
  if (location.hash === destination) render();
  else location.hash = destination;
}
function renderCatalog(search = '') {
  const [current] = route();
  const term = search.trim().toLowerCase();
  const root = catalog.querySelector('.catalog-links');
  const groupFilter = catalog.querySelector('.catalog-filters');
  const activeGroup = screens[current].group;
  groupFilter.innerHTML = groups.filter(group => group.name !== 'Design').map(group => {
    const firstScreen = group.entries[0][0];
    const label = group.name === 'Account & support' ? 'Account' : group.name === 'Sign-in & onboarding' ? 'Sign-in' : group.name;
    return '<a href="' + href(firstScreen) + '" data-group="' + escape(group.name) + '"' +
      (activeGroup === group.name ? ' aria-current="true"' : '') + '>' + escape(label) + '</a>';
  }).join('');
  root.innerHTML = groups.filter(group => term || group.name === activeGroup).map(group => {
    const matches = group.entries.filter(entry => !term || [entry[1],entry[2],group.name].join(' ').toLowerCase().includes(term));
    if (!matches.length) return '';
    const open = term || group.entries.some(([id]) => id === current);
    return '<details' + (open ? ' open' : '') + '><summary>' + icon(group.symbol) + escape(group.name) + '</summary>' +
      matches.map(([id,label]) => '<a href="' + href(id) + '" data-screen="' + id + '"' + (current === id ? ' aria-current="page"' : '') + '>' + escape(label) + '</a>').join('') + '</details>';
  }).join('') || '<p class="catalog-empty">No screens match.</p>';
  paintIcons(root);
}
function initCatalog() {
  catalog.innerHTML = '<div class="catalog-head"><div class="catalog-title">' + brand() +
    '<button class="icon-button catalog-close" data-action="close-catalog" aria-label="Close screen library">' + icon('close') + '</button></div>' +
    '<p class="catalog-caption">' + Object.keys(screens).length + ' screens · Interactive prototype</p>' +
    '<label class="catalog-search">' + icon('search') + '<span class="sr-only">Find a screen</span><input type="search" id="screen-search" placeholder="Find a screen"></label></div>' +
    '<nav class="catalog-filters" aria-label="App areas"></nav><nav class="catalog-links" aria-label="Screen groups"></nav><div class="catalog-foot"><a href="#guide">' + icon('layers') + 'Brand and UI library</a><a href="#handoff">' + icon('book') + 'Development handover</a><span id="catalog-theme"></span></div>';
}
function renderJourney(item) {
  const root = document.querySelector('#journey');
  root.hidden = ['Admin','Design','Pilot'].includes(item.group) || ['dashboard','earnings'].includes(item.id);
  root.innerHTML = '<section class="journey-card"><h2>' + escape(item.title) + '</h2><p>' + escape(item.description) + '</p></section>' +
    '<section class="journey-card"><h2>' + escape(item.group) + ' flow</h2><ol>' + journeys[item.group].map((id,index) =>
      '<li><a href="' + href(id) + '"' + (id === item.id ? ' aria-current="page"' : '') + '><span>' + (index + 1) + '</span>' + escape(screens[id].title) + '</a></li>').join('') +
    '</ol></section><section class="journey-card"><a class="text-link" href="#guide">Brand and UI library</a></section>';
}
function render({focus = false, top = false} = {}) {
  const [id,param] = route();
  const item = screens[id];
  const admin = item.group === 'Admin';
  if (['service','provider','book','book-schedule'].includes(id) && param) state.seller = byId(param).id;
  if (['requested','confirmed','arrived','job','complete','expired'].includes(id)) state.bookingView = id;
  screen.classList.toggle('admin-shell',admin);
  screen.classList.toggle('analytics-shell',['dashboard','earnings'].includes(id));
  screen.classList.toggle('design-shell',item.group === 'Design');
  screen.classList.toggle('pilot-shell',item.group === 'Pilot');
  screen.dataset.route = id;
  document.querySelector('#stage-theme').innerHTML = themeSwitch(true);
  const catalogTheme = document.querySelector('#catalog-theme');
  if (catalogTheme) catalogTheme.innerHTML = themeSwitch(true);
  screen.innerHTML = '<header class="app-bar">' + brand(item.group === 'Seller' || state.role === 'Seller' ? 'dashboard' : 'home') + '<div class="app-tools">' +
    (admin ? link('admin','Admin home','secondary') : ['Design','Pilot'].includes(item.group) ? themeSwitch(true) : '<button class="area illustrated-chip" data-action="area">' + emptyIllustration('location') + '<span>' + escape(state.area) +
      '</span>' + icon('down') + '</button>' + square('saved','heart','Saved services')) +
    '<button class="icon-button mobile-catalog" data-action="open-catalog" aria-controls="catalog" aria-expanded="false" aria-label="Open screen library">' + icon('layers') + '</button></div></header>' +
    '<div class="app-body padded">' + views[id](param) + '</div>' + (admin || ['Sign-in & onboarding','Design','Pilot'].includes(item.group) ? '' : nav(id));
  document.querySelector('#breadcrumb').innerHTML = '<span>' + escape(item.group) + '</span>' + icon('right') + '<strong>' + escape(item.title) + '</strong>';
  renderJourney(item);
  const search = document.querySelector('#screen-search');
  renderCatalog(search.value);
  paintIcons(document);
  document.title = item.title + ' · Sewa prototype';
  if (top) window.scrollTo(0,0);
  if (focus) screen.focus({preventScroll:true});
}
let toastTimeout;
function notify(message, tone = 'info') {
  toast.dataset.tone = tone;
  toast.innerHTML = icon(({success:'check', error:'alert', info:'info'})[tone] || 'info') + '<span>' + escape(message) + '</span>' +
    '<button type="button" aria-label="Dismiss message" data-action="dismiss-toast">' + icon('close') + '</button>';
  paintIcons(toast);
  toast.classList.add('on');
  clearTimeout(toastTimeout);
  toastTimeout = setTimeout(() => toast.classList.remove('on'),2600);
}
let modalTrigger;
function openModal(heading, content, variant = 'modal') {
  modal.classList.toggle('bottom-sheet',variant === 'sheet');
  modalTrigger = document.activeElement;
  modal.innerHTML = '<div class="modal-head"><h2 id="modal-title">' + escape(heading) +
    '</h2><button class="icon-button" type="button" data-action="close-modal" aria-label="Close dialog">' + icon('close') +
    '</button></div>' + content;
  paintIcons(modal);
  modal.showModal();
  modal.querySelector('input, select')?.focus();
}
function refreshControl(name,value) {
  render();
  [...screen.querySelectorAll('[data-action]')].find(button => button.dataset.action === name && button.dataset.value === value)?.focus({preventScroll:true});
}
function openCatalog() {
  document.body.classList.add('catalog-open');
  screen.querySelector('.mobile-catalog')?.setAttribute('aria-expanded','true');
  document.querySelector('#screen-search').focus();
}
function closeCatalog(restoreFocus = false) {
  document.body.classList.remove('catalog-open');
  screen.querySelector('.mobile-catalog')?.setAttribute('aria-expanded','false');
  if (restoreFocus) screen.querySelector('.mobile-catalog')?.focus();
}
modal.addEventListener('close',() => modalTrigger?.isConnected && modalTrigger.focus());

function toggleSaved(id) {
  if (state.saved.has(id)) state.saved.delete(id);
  else state.saved.add(id);
  refreshControl('save',id);
  notify(state.saved.has(id) ? 'Added to saved services.' : 'Removed from saved services.');
}
function adminReview(value) {
  const [id,index] = value.split(':');
  const item = adminData[id]?.records[index];
  if (!item) return;
  openModal(item[0],notice(item[1],item[2] + ' · Demo record') + action('admin-resolve','Mark reviewed','full',value));
}
const actions = {
  area: () => openModal('Service area',form('area',input('area','Area',{options:['Colombo 05','Colombo 06','Nugegoda','Rajagiriya'],value:state.area}),'Save area')),
  save: toggleSaved,
  filter: value => { state.filter = value; refreshControl('filter',value); },
  campaign: value => { state.campaign = Number(value); refreshControl('campaign',value); },
  'show-pin': () => { state.showEnd = true; render(); screen.querySelector('.pin').setAttribute('tabindex','-1'); screen.querySelector('.pin').focus(); },
  rating: value => {
    state.drafts.review = screen.querySelector('#field-review').value;
    state.rating = Number(value[0]);
    refreshControl('rating',value);
  },
  'booking-filter': value => { state.bookingStatus = value; refreshControl('booking-filter',value); },
  'cancel-booking': () => { state.cancelled = true; state.bookingStatus = 'Past'; go('bookings'); notify('Sample booking cancelled.'); },
  'seller-accept': () => { state.jobStage = 0; state.declined = false; go('seller-job'); notify('Sample request accepted.'); },
  'seller-decline': () => { state.declined = true; render(); notify('Sample request declined.'); },
  'seller-arrive': () => { state.jobStage = 1; render({focus:true}); },
  purchase: value => { go(value); notify('Sample checkout complete.'); },
  mute: () => { state.muted = !state.muted; render(); notify(state.muted ? 'Conversation muted.' : 'Conversation unmuted.'); },
  'switch-role': () => { state.role = state.role === 'Buyer' ? 'Seller' : 'Buyer'; go(state.role === 'Seller' ? 'services' : 'home'); },
  'choose-role': value => { state.role = value; go('notifications'); },
  notifications: () => go(state.role === 'Seller' ? 'become' : 'home'),
  feature: value => {
    if (state.switches.has(value)) state.switches.delete(value);
    else state.switches.add(value);
    state.adminActions.unshift(value + (state.switches.has(value) ? ' enabled' : ' disabled'));
    refreshControl('feature',value);
  },
  'admin-review': adminReview,
  'admin-resolve': value => {
    state.adminResolved.add(value);
    state.adminActions.unshift('Reviewed a sample record');
    modal.close();
    render();
    notify('Sample record reviewed.');
  },
  'open-catalog': openCatalog,
  'close-catalog': () => closeCatalog(true),
  'close-modal': () => modal.close(),
};
function saveFields(data, fields) {
  fields.forEach(name => state.drafts[name] = data.get(name));
}
const submissions = {
  search: data => { state.query = data.get('query').trim(); state.filter = 'All'; go('browse'); },
  area: data => { state.area = data.get('area'); modal.close(); render(); screen.querySelector('.area')?.focus(); },
  book: data => {
    Object.assign(state.schedule,{day:data.get('day'),time:data.get('time'),address:data.get('address').trim()});
    state.cancelled = false;
    state.bookingStatus = 'Upcoming';
    state.rescheduleProposal = '';
    state.refundDrafted = false;
    state.showEnd = false;
    state.completedCelebration = false;
    go('pay');
  },
  reschedule: data => {
    state.rescheduleProposal = data.get('day') + ' · ' + data.get('time');
    go('confirmed');
    notify('Demo reschedule request saved.');
  },
  review: data => {
    state.review = state.rating + ' ★ · ' + data.get('review').trim();
    delete state.drafts.review;
    go('complete');
  },
  refund: () => { state.refundDrafted = true; render({focus:true}); },
  'seller-profile': data => { saveFields(data,['display','bio']); go('services'); notify('Seller profile saved in this demo.'); },
  'new-service': data => {
    if (Number(data.get('price')) <= 0) return 'Enter a price above zero.';
    state.customService = data.get('name').trim();
    saveFields(data,['price','detail']);
    go('services');
  },
  nic: () => { go('seller-profile'); notify('Sample verification submitted.'); },
  bank: data => { saveFields(data,['holder','bank','number']); go('earnings'); notify('Sample payout details saved.'); },
  boost: data => { state.boostWindow = data.get('budget'); go('boost-pay'); },
  'start-pin': data => {
    if (data.get('pin') !== '428607') return 'Enter the start PIN shown in this demo.';
    state.jobStage = 2;
    render({focus:true});
  },
  'end-pin': data => {
    if (data.get('pin') !== '795126') return 'Enter the end PIN shown in this demo.';
    state.jobStage = 3;
    render({focus:true});
  },
  account: data => { state.username = data.get('username').trim(); state.email = data.get('email'); go('account'); },
  delete: () => {
    state.username = 'Demo visitor';
    state.email = 'visitor@example.test';
    state.saved.clear();
    state.messages = [];
    go('welcome');
    notify('Sample account details cleared from this view.');
  },
  chat: data => {
    const message = data.get('message').trim();
    if (!message) return 'Write a message before sending.';
    state.messages.push(message);
    render();
    screen.querySelector('#field-message').focus();
  },
  language: data => { state.language = data.get('language'); go('settings'); notify('Sample language preference saved.'); },
  password: () => { go('settings'); notify('Demo password form submitted.'); },
  report: () => go('report-sent'),
  login: () => go('home'),
  signup: data => { state.username = data.get('name').trim(); state.email = data.get('email'); go('phone'); },
  phone: () => go('verify-phone'),
  'verify-phone': data => data.get('code') === '123456' ? go('choose-role') : 'Enter the sample code 123456.',
  forgot: () => go('forgot-sent'),
  reset: () => go('login'),
  invite: data => {
    const email = data.get('email');
    state.invites ||= [];
    if (state.invites.includes(email)) return 'That sample address is already on the list.';
    state.invites.push(email);
    render();
    screen.querySelector('#field-email').focus();
    notify('Demo invitation added.');
  },
  'admin-prices': data => {
    if (Number(data.get('low')) < 1 || Number(data.get('high')) < Number(data.get('low'))) return 'Enter a positive low price and a high price at or above it.';
    saveFields(data,['low','high']);
    state.drafts.priceCategory = data.get('category');
    state.adminActions.unshift('Updated sample price guidance');
    go('admin');
    notify('Sample range updated.');
  },
};

window.addEventListener('hashchange',() => {
  if (location.hash === '#screen') { screen.focus(); return; }
  closeCatalog();
  if (modal.open) modal.close();
  render({focus:true,top:true});
  if (route()[0] === 'complete') celebrate(false);
});
document.addEventListener('input',event => {
  if (event.target.id === 'screen-search') renderCatalog(event.target.value);
  if (event.target.id === 'icon-search') filterIcons(event.target.value);
});
document.addEventListener('keydown',event => {
  if (event.key === 'Escape' && document.body.classList.contains('catalog-open')) closeCatalog(true);
});
document.addEventListener('click',event => {
  const button = event.target.closest('[data-action]');
  if (button) actions[button.dataset.action]?.(button.dataset.value,button);
  if (event.target.closest('#catalog [data-group]')) {
    document.querySelector('#screen-search').value = '';
    if (event.target.closest('#catalog [data-group]').hash === location.hash) renderCatalog();
  }
  if (event.target.closest('#catalog a')) closeCatalog();
});
document.addEventListener('submit',event => {
  const handler = submissions[event.target.dataset.form];
  if (!handler) return;
  event.preventDefault();
  event.target.querySelector('.form-error')?.remove();
  const result = handler(new FormData(event.target));
  if (typeof result === 'string') {
    const error = document.createElement('p');
    error.className = 'form-error';
    error.setAttribute('role','alert');
    error.textContent = result;
    event.target.querySelector('button').before(error);
  }
});
