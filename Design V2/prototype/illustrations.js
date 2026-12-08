const illustrationAuth = [
  ['auth-welcome','Welcome','welcome','A hand opening a forest-green front door'],
  ['auth-sign-in','Sign in','login','A hand holding a phone with a keyhole on its screen'],
  ['auth-sign-up','Create account','signup','Two hands holding a house-shaped keyring'],
  ['auth-code','Verify code','verify-phone','A hand holding a phone with code-entry dots'],
  ['auth-email','Check email','forgot-sent','Hands passing a sealed envelope'],
  ['auth-password','Reset password','reset','A hand turning a key in a door lock'],
];
const illustrationEmails = [
  ['welcome','Welcome to Sewa','Start exploring services from local providers.','Explore services'],
  ['verification','Your verification code','Your verification code is 123456. Enter it in Sewa to verify your account.','Open Sewa'],
  ['reset-password','Reset your password','Use the link below to choose a new password.','Reset password'],
  ['booking-confirmed','Your booking is confirmed','Nadeesha accepted your home cleaning request for Saturday at 10:00 AM.','View booking'],
  ['job-completed','Your job is complete','Your provider marked your home cleaning job complete.','View completed job'],
  ['payout-sent','Your payout was sent','Your sample payout of LKR 4,320 has been sent to your bank.','View payout'],
];
const authScenes = {
  login:'auth-sign-in', signup:'auth-sign-up', phone:'auth-code', 'verify-phone':'auth-code',
  forgot:'auth-email', 'forgot-sent':'auth-email', reset:'auth-password',
};
Object.entries(authScenes).forEach(([id,artwork]) => {
  const view = views[id];
  views[id] = (...args) => image(artwork,'cover-wide auth-art') + view(...args);
});
function emailIllustration(asset) {
  return '<img class="email-art" src="media/email/' + asset + '.jpg" alt="" width="720" height="360" loading="lazy">';
}
function illustrationCard(asset,title,routeId,description = '') {
  return '<a class="illustration-tile" href="' + href(routeId, ['category','offer'].includes(routeId) ? asset : null) + '">' +
    image(asset,'illustration-image',description) + '<span><b>' + escape(title) + '</b>' + icon('arrow') + '</span></a>';
}
function emailCard([asset,heading,body,cta]) {
  return '<details class="illustration-email"><summary>' + emailIllustration(asset) + '<span><b>' + escape(heading) +
    '</b><small>Open email sample</small>' + icon('down') + '</span></summary>' +
    '<div class="mail-preview"><table width="100%" cellspacing="0" cellpadding="0" role="presentation"><tr><td>' +
    '<div class="mail-wordmark">sewa</div><h3>' + escape(heading) + '</h3><p>' + escape(body) +
    '</p><strong class="mail-cta">' + escape(cta) + '</strong><small>Sample email · Sewa</small></td></tr></table></div></details>';
}
views.illustrations = () => guideHeader('Sewa illustrations','Service and campaign artwork, auth screen crops, and separate transactional email banners.') +
  '<div class="art-swatches" aria-label="Illustration colors">' +
    ['#0B1D15','#103928','#237852','#94EA66','#FCFCFC'].map(color =>
      '<span style="--ink-sample:' + color + '"><i></i>' + color + '</span>').join('') + '</div>' +
  section('Service and campaign artwork','<div class="illustration-grid">' + categoryList.map(item =>
    illustrationCard(item.art,item.name,'category')).join('') + illustrationCard('weekend','Weekend campaign','offer') +
    illustrationCard('guest','Guest-ready campaign','offer') + '</div>') +
  section('Authentication screens','<div class="illustration-grid">' +
    illustrationAuth.map(([asset,title,id,description])=>illustrationCard(asset,title,id,description)).join('') + '</div>') +
  section('Email banners','<div class="illustration-grid">' + illustrationEmails.map(emailCard).join('') + '</div>');
