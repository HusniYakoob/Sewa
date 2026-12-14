const illustrationAuth = [
  ['auth-welcome','Welcome','welcome','A tradesperson and a customer smiling as they finish setting up a shelf'],
  ['auth-welcome-desktop','Welcome on desktop','welcome','The same tradesperson and customer in a portrait composition'],
  ['auth-sign-in','Sign in','login','A customer checking a booking from home'],
  ['auth-sign-up','Create account','signup','People planning work on a shared device'],
  ['auth-code','Verify code','verify-phone','A customer confirming a booking on a phone'],
  ['auth-email','Check email','forgot-sent','A person reading a message at a home desk'],
  ['auth-password','Reset password','reset','A person returning to their account on a laptop'],
  ['auth-provider','Seller onboarding','choose-role','An independent provider planning work for the day'],
];
const emptyIllustrations = [
  ['search','No search results'],
  ['saved','No saved services'],
  ['bookings','No bookings'],
  ['messages','No messages'],
  ['notifications','No notifications'],
  ['listings','No listings'],
  ['earnings','No earnings activity'],
  ['marketplace','No services or categories'],
  ['providers','No matching sellers'],
  ['photos','No portfolio photos'],
  ['reviews','No reviews yet'],
  ['activity','No booking or account activity'],
  ['devices','No other signed-in devices'],
  ['error','Content couldn’t be loaded'],
];
const dialogIllustrations = [
  ['cancel','Cancel a booking'],
  ['report','Report an issue'],
  ['refund','Request a refund'],
  ['identity','NIC verified'],
  ['delete','Delete an account'],
  ['reschedule','Reschedule a booking'],
  ['location','Choose an area'],
  ['filters','Filter services'],
  ['language','Change language'],
  ['sort','Sort results'],
];
const illustrationEmails = [
  ['welcome','Welcome to Sewa','Start exploring services from local providers.','Explore services'],
  ['verification','Your verification code','Your verification code is 123456. Enter it in Sewa to verify your account.','Open Sewa'],
  ['reset-password','Reset your password','Your reset code is 123456. Return to the Sewa screen that asked for it.','Open Sewa'],
  ['booking-confirmed','Your booking is confirmed','Nadeesha accepted your home cleaning request for Saturday at 10:00 AM.','View booking'],
  ['job-completed','Your job is complete','Your provider marked your home cleaning job complete.','View completed job'],
  ['payout-sent','Your payout was sent','Your sample payout of LKR 4,320 has been sent to your bank.','View payout'],
];
const authScenes = {
  login:'auth-sign-in', signup:'auth-sign-up', phone:'auth-code', 'verify-phone':'auth-code',
  forgot:'auth-email', 'forgot-sent':'auth-email', reset:'auth-password', 'choose-role':'auth-provider',
};
Object.entries(authScenes).forEach(([id,artwork]) => {
  const view = views[id];
  views[id] = (...args) => image(artwork,'cover-wide auth-art') + view(...args);
});
function emailIllustration(asset) {
  return '<img class="email-art" src="media/email/' + asset + '.jpg" alt="" width="720" height="360" loading="lazy">';
}
function illustrationCard(asset,title,routeId,description = '') {
  return '<a class="illustration-tile" href="' + href(routeId, ['category','offer'].includes(routeId) ? asset.replace(/-wide$/, '') : null) + '">' +
    image(asset,'illustration-image',description) + '<span><b>' + escape(title) + '</b>' + icon('arrow') + '</span></a>';
}
function emptyIllustration(asset) {
  return '<img class="empty-art" src="media/empty/' + asset + '.png" alt="" width="160" height="160" loading="lazy">';
}
function stateSpecimens(items) {
  return '<div class="illustration-grid">' + items.map(([asset,label]) =>
    '<figure class="empty-specimen">' + emptyIllustration(asset) + '<figcaption>' + escape(label) + '</figcaption></figure>').join('') + '</div>';
}
function emailCard([asset,heading,body,cta]) {
  return '<details class="illustration-email"><summary>' + emailIllustration(asset) + '<span><b>' + escape(heading) +
    '</b><small>Open email sample</small>' + icon('down') + '</span></summary>' +
    '<div class="mail-preview"><table width="100%" cellspacing="0" cellpadding="0" role="presentation"><tr><td>' +
    '<div class="mail-wordmark">sewa</div><h3>' + escape(heading) + '</h3><p>' + escape(body) +
    '</p><strong class="mail-cta">' + escape(cta) + '</strong><small>Sample email · Sewa</small></td></tr></table></div></details>';
}
function subserviceArtCards(categoryId) {
  return '<div class="illustration-grid subservice-grid">' + (subserviceIllustrations[categoryId] || []).map(item =>
    '<figure class="subservice-specimen">' + image(item.art,'illustration-image') +
    '<figcaption>' + escape(item.name) + '</figcaption></figure>').join('') + '</div>';
}
function subserviceGallery() {
  return categoryList.map(item => '<details class="subservice-group"><summary><strong>' +
    escape(item.name) + '</strong>' + icon('down') + '</summary>' + subserviceArtCards(item.id) + '</details>').join('');
}
views.illustrations = () => guideHeader('Sewa illustrations','Service and subservice artwork, state icons, campaigns, and email banners.') +
  '<div class="art-swatches" aria-label="Illustration colors">' +
    ['#0B1D15','#103928','#237852','#94EA66','#FCFCFC','#E4A07A','#E8BE61','#A9AFE0'].map(color =>
      '<span style="--ink-sample:' + color + '"><i></i>' + color + '</span>').join('') + '</div>' +
  section('Welcome and authentication','<div class="illustration-grid auth-illustration-grid">' +
    illustrationAuth.map(([asset,title,id,description]) => illustrationCard(asset,title,id,description)).join('') + '</div>') +
  section('Home carousel artwork','<div class="illustration-grid">' + campaigns.map(item =>
    illustrationCard(item.art,item.title,'offer')).join('') + '</div>') +
  section('Desktop campaign artwork','<div class="illustration-grid">' + campaigns.map(item =>
    illustrationCard(item.wide,item.title,'offer')).join('') + '</div>') +
  section('Service categories','<div class="illustration-grid">' + categoryList.map(item =>
    illustrationCard(item.art,item.name,'category')).join('') + '</div>') +
  section('Service and subservice artwork',subserviceGallery()) +
  section('Empty-state illustrations',stateSpecimens(emptyIllustrations)) +
  section('Dialogs and confirmations',stateSpecimens(dialogIllustrations)) +
  section('Email banners','<div class="illustration-grid">' + illustrationEmails.map(emailCard).join('') + '</div>');
