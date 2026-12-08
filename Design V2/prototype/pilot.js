const pilotRules = globalThis.SewaPilot;
const pilotKey = 'sewa-handoff-pilot-v1';
const pilotRoles = [['buyer','Buyer','user'],['seller','Seller','briefcase'],['ops','Operator','shield']];
function loadPilot() {
  try {
    const saved = JSON.parse(sessionStorage.getItem(pilotKey));
    if (saved?.version === 1 && Array.isArray(saved.events) && Object.hasOwn(pilotRules.titles,saved.stage)) return saved;
  } catch {}
  return pilotRules.fixture();
}
let pilot = loadPilot();
let pilotNotice = '';
function storePilot() {
  try { sessionStorage.setItem(pilotKey,JSON.stringify(pilot)); } catch {}
}
function currentPilotRole() { return route()[0].slice('pilot-'.length); }
function pilotButton(event,label,type = '',value = '') {
  return action('pilot-event',label,type,value ? event + ':' + value : event);
}
function pilotPanel(heading,body,wide = false) {
  return '<section class="pilot-panel' + (wide ? ' full-panel' : '') + '"><h2>' + escape(heading) + '</h2>' + body + '</section>';
}
function pilotPill() {
  const tone = ['completed','accepted'].includes(pilot.stage) ? 'good' :
    ['declined','expired','cancelled','paymentFailed'].includes(pilot.stage) ? 'bad' : 'warn';
  return badge(pilotRules.titles[pilot.stage],tone);
}
function pilotStatus() {
  const descriptions = {
    underReview:['Dispute under review','The operator is considering your evidence. Seller funds remain held.','warn'],
    owed:['Refund approved',money(pilot.refundAmount) + ' is due. The operator still needs to send it in PayHere.','warn'],
    sent:['Refund sent',money(pilot.refundAmount) + ' was sent. PayHere reference ' + pilot.refundRef + '. Your bank may take longer to show it.','good'],
    rejected:['Dispute closed','The operator closed the dispute without a refund.',''],
  };
  if (!pilot.refund) return '';
  const [heading,note,tone] = descriptions[pilot.refund];
  return notice(heading,note,tone) + (pilot.refundNote ? '<p class="small shade">' + escape(pilot.refundNote) + '</p>' : '');
}
function payoutStatus() {
  if (pilot.payout === 'paid') return ['Paid','Bank reference ' + pilot.payoutRef];
  if (pilot.payout === 'batched') return ['In payout batch','Waiting for transfer confirmation'];
  if (pilot.released) return ['Available',pilot.sellerNet >= 1000 ? 'Eligible for the next Monday or Thursday batch' : 'Below the LKR 1,000 payout minimum'];
  if (pilot.stage === 'disputed') return ['Held for dispute','Release waits for a decision'];
  if (pilot.releaseAt && pilot.sellerNet > 0) return ['On hold','Release after ' + pilotRules.labelDate(pilot.releaseAt)];
  if (pilot.stage === 'completed' && pilot.sellerNet === 0) return ['Adjusted to LKR 0','Full refund approved'];
  return ['Not yet earned','The job must be completed'];
}
function pilotCosts() {
  return '<dl class="price"><div><dt>Standard cleaning package</dt><dd>' + money(pilotRules.BASE) +
    '</dd></div><div><dt>Sewa service fee (5%)</dt><dd>' + money(pilotRules.FEE) +
    '</dd></div><div class="total"><dt>Total buyer pays</dt><dd>' + money(pilotRules.TOTAL) + '</dd></div></dl>';
}
function pilotCancel() {
  const quote = pilotRules.cancelQuote(pilot);
  return '<details class="pilot-disclosure"><summary>' + (pilot.stage === 'requested' ? 'Withdraw request' : 'Review cancellation') +
    '</summary><dl class="price"><div><dt>Cancellation fee</dt><dd>' + money(quote.fee) +
    '</dd></div><div class="total"><dt>Refund due</dt><dd>' + money(quote.refund) + '</dd></div></dl>' +
    '<p class="shade small">Review the amount before confirming. A PayHere reference will appear after the refund is sent.</p><div class="compact">' +
    pilotButton('cancel','Confirm cancellation','danger') + '</div></details>';
}
function pilotDiscovery() {
  const areaPicker = '<div class="segmented" aria-label="Service area">' + [pilotRules.AREA,'Colombo 07'].map(area =>
    '<button type="button" data-action="pilot-event" data-value="area:' + area + '" aria-pressed="' + (pilot.area === area) + '">' + area + '</button>').join('') + '</div>';
  if (pilot.area !== pilotRules.AREA) return pilotPanel('Find a service',areaPicker +
    empty('No sample sellers in Colombo 07','This pilot covers Colombo 05. Choose that area to see available appointments.'));
  if (!pilot.listing) return pilotPanel('Find a service',areaPicker +
    empty('No service published yet','Use the Seller and Operator tabs to verify the seller and publish their ad. The listing will then appear here.'));
  return pilotPanel('Home cleaning',areaPicker +
    '<div class="pilot-service">' + image('cleaning','pilot-service-art','Illustration of a home cleaning professional') +
    '<div>' + profile(byId('nadeesha'),'Verified identity · Colombo 05') +
    '<p>Two hours for one small apartment. Includes dusting, floors, bathroom and kitchen surfaces. Exterior windows and deep stain removal require a separate quote.</p>' +
    '<strong>' + money(pilotRules.TOTAL) + ' <small>including the Sewa fee</small></strong></div></div>' +
    '<h3>Available appointments</h3><div class="pilot-slots">' + Object.entries(pilotRules.SLOTS).map(([key,slot]) =>
      pilotButton('select',pilotRules.labelDate(slot),'outline',key)).join('') + '</div>');
}
function pilotBuyer() {
  switch(pilot.stage) {
    case 'discovery': return pilotDiscovery();
    case 'review': return pilotPanel('Review your booking','<div class="list">' +
      row('Appointment',pilotRules.labelDate(pilot.slot),'calendar') + row('Service address','Sample address · Colombo 05','pin') + '</div>' + pilotCosts() +
      '<p class="shade small compact">The seller must accept within 24 hours of payment or by the job time, whichever comes first.</p>' +
      '<div class="actions compact">' + pilotButton('pay','Pay ' + money(pilotRules.TOTAL)) + pilotButton('edit','Change appointment','outline') + '</div>');
    case 'paymentPending': return pilotPanel('Confirming payment',
      notice('Waiting for PayHere','Stay on this booking while the payment status is checked. The seller only receives a paid request.','warn') +
      '<div class="actions">' + pilotButton('payment-ok','Simulate confirmed payment') + pilotButton('payment-failed','Simulate failed payment','outline') + '</div>');
    case 'paymentFailed': return pilotPanel('Payment failed',
      notice('Request still unsent','Retry the same booking or choose another appointment.','bad') +
      '<div class="actions">' + pilotButton('pay','Retry payment') + pilotButton('edit','Change appointment','outline') + '</div>');
    case 'requested': return pilotPanel('Waiting for the seller',
      notice('Payment confirmed','Nadeesha must respond by ' + pilotRules.labelDate(pilot.deadline) + '. A decline or timeout means a full refund.','warn') +
      '<div class="actions">' + link('pilot-seller','Open seller request') + link('pilot-ops','View expiry controls','outline') + '</div>' + pilotCancel());
    case 'accepted': return pilotPanel('Booking confirmed','<p>Your appointment is ' + escape(pilotRules.labelDate(pilot.slot)) + '.</p>' +
      (pilot.proposal ? notice('Change requested','Proposed ' + pilotRules.labelDate(pilot.proposal) + '. Your current booking stays confirmed until the seller responds.','warn') :
        pilotRules.SLOTS.tomorrow > pilot.slot ? '<div class="compact">' + pilotButton('reschedule','Request ' + pilotRules.labelDate(pilotRules.SLOTS.tomorrow),'outline') + '</div>' : '') +
      '<div class="actions compact">' + link('pilot-seller','Open seller job') + '</div>' + pilotCancel());
    case 'arrived': return pilotPanel('Confirm the job can start',
      '<p>Share the start PIN in person when you are ready for work to begin.</p>' + pin('428607') + link('pilot-seller','Enter PIN as seller') + pilotCancel());
    case 'working': return pilotPanel('Check the finished work',
      '<p>Share the end PIN only once the agreed work is complete.</p>' + pin('795126') + link('pilot-seller','Enter PIN as seller'));
    case 'completed': return pilotPanel('Job complete',
      '<p>Completed ' + escape(pilotRules.labelDate(pilot.completedAt)) + '.</p>' + pilotStatus() +
      (!pilot.refund && !pilot.released ?
        '<details class="pilot-disclosure"><summary>Report a problem</summary><p class="shade small">The 72-hour dispute window ends ' + escape(pilotRules.labelDate(pilot.releaseAt)) +
        '.</p>' + form('pilot-dispute',input('reason','Describe the issue',{type:'textarea',maxlength:300,placeholder:'Example: The agreed bathroom clean was incomplete.'}) +
        input('evidence','Sample evidence (optional)',{type:'file',required:false,hint:'Use a dummy file. Only its filename is shown in the demo.'}),'Open dispute') + '</details>' : '') +
      '<div class="compact">' + link('pilot-ops','View payout and refund') + '</div>');
    case 'disputed': return pilotPanel('Dispute open',pilotStatus() +
      '<p class="shade small">Booking ' + pilot.id + ' · ' + escape(pilot.reason) + '</p><div class="compact">' + link('pilot-ops','Open operator case') + '</div>');
    default: return pilotPanel(pilotRules.titles[pilot.stage],
      pilotStatus() + (pilot.cancelFee ? '<p>Cancellation fee ' + money(pilot.cancelFee) + '.</p>' : '') +
      '<div class="compact">' + link('pilot-ops','View refund queue') + '</div>');
  }
}
function pilotSeller() {
  if (!pilot.listing) {
    const checklist = '<div class="list">' + row('Identity check',pilot.identity,'shield') + row('Colombo 05 listing','Draft · Standard home cleaning','briefcase') + '</div>';
    const cta = pilot.identity === 'Under review' ? link('pilot-ops','Open identity queue') :
      pilot.identity === 'Verified' ? pilotButton('publish','Publish sample listing') : pilotButton('submit-nic','Submit sample identity check');
    return pilotPanel('Get ready to take jobs',checklist +
      (pilot.identityNote ? notice('Resubmission needed',pilot.identityNote,'warn') : '') + '<div class="compact">' + cta + '</div>');
  }
  if (pilot.stage === 'requested') return pilotPanel('New paid request',
    '<div class="list">' + row('Respond by',pilotRules.labelDate(pilot.deadline),'clock') +
    row('Appointment',pilotRules.labelDate(pilot.slot),'calendar') +
    row('Estimated net after Sewa commission',money(pilotRules.NET),'bank') + '</div>' +
    '<div class="actions compact">' + pilotButton('accept','Accept booking') + pilotButton('decline','Decline','outline') + '</div>');
  if (pilot.stage === 'accepted') return pilotPanel('Upcoming job','<p>' + escape(pilotRules.labelDate(pilot.slot)) + ' · Colombo 05</p>' +
    (pilot.proposal ? notice('Schedule change requested','Proposed ' + pilotRules.labelDate(pilot.proposal) + '. Keep the original time until you accept.','warn') +
      '<div class="actions">' + pilotButton('reschedule-accept','Accept new time','secondary') + pilotButton('reschedule-decline','Keep original time','outline') + '</div>' : '') +
    '<div class="actions compact">' + pilotButton('arrive','Mark arrived') + '</div>' +
    '<details class="pilot-disclosure"><summary>Cancel accepted job</summary><p class="shade small">The buyer receives a full refund. A seller strike is recorded.</p>' +
    pilotButton('cancel','Confirm seller cancellation','danger') + '</details>');
  if (pilot.stage === 'arrived' || pilot.stage === 'working') {
    const start = pilot.stage === 'arrived';
    return pilotPanel(start ? 'Start the job' : 'Complete the job',
      '<p>Ask the buyer for the ' + (start ? 'start' : 'end') + ' PIN in person.</p>' +
      form(start ? 'pilot-start' : 'pilot-finish',input('pin',start ? 'Start PIN' : 'End PIN',{pattern:'[0-9]{6}',maxlength:6}),
        start ? 'Verify start PIN' : 'Verify end PIN') + '<div class="compact">' + link('pilot-buyer','View buyer PIN','outline') + '</div>');
  }
  if (['completed','disputed','cancelled'].includes(pilot.stage)) {
    const [title,note] = payoutStatus();
    return pilotPanel('Wallet and job status',notice(title,note,pilot.payout === 'paid' ? 'good' : 'warn') +
      '<dl class="price"><div><dt>Original job net</dt><dd>' + money(pilotRules.NET) + '</dd></div><div class="total"><dt>Eligible net for this record</dt><dd>' +
      money(pilot.sellerNet) + '</dd></div></dl>' +
      (pilot.refund === 'underReview' ? '<p class="shade small">The dispute must be resolved before the hold can release.</p>' : '') +
      '<div class="actions compact">' + link('pilot-ops','View operator queue','outline') + '</div>');
  }
  return pilotPanel('Your job queue',empty('No open request','The listing is visible in Colombo 05. Use the Buyer tab to send a paid request.') +
    link('pilot-buyer','Open buyer view','outline'));
}
function pilotOps() {
  const tasks = [];
  if (pilot.identity === 'Under review') {
    tasks.push(pilotPanel('Identity review',row('Nadeesha Perera','Sample identity document and selfie · awaiting review','shield') +
      '<div class="actions compact">' + pilotButton('verify-nic','Approve identity') + pilotButton('reject-nic','Request resubmission','outline') + '</div>'));
  }
  if (pilot.stage === 'requested') {
    tasks.push(pilotPanel('Acceptance clock','<p>Deadline ' + escape(pilotRules.labelDate(pilot.deadline)) + '. The seller can still accept or decline until then.</p>' +
      '<div class="compact">' + pilotButton('expire','Advance to request expiry','outline') + '</div>'));
  }
  if (pilot.stage === 'accepted' && pilot.slot - pilot.now > 3600000) {
    tasks.push(pilotPanel('Late cancellation preview','<p>Advance the sample clock to one hour before the appointment. The buyer can then review the exact fee.</p>' +
      '<div class="compact">' + pilotButton('advance-late','Advance demo clock','outline') + '</div>'));
  }
  if (pilot.refund === 'underReview') {
    tasks.push(pilotPanel('Decide the dispute','<div class="list">' + row('Buyer’s reason',pilot.reason,'flag') +
      row('Evidence',pilot.evidence || 'No sample file attached','camera') + row('Paid amount',money(pilotRules.TOTAL),'card') + '</div>' +
      form('pilot-decision',input('amount','Refund amount (LKR)',{type:'number',value:'1200',hint:'Use 0 to close without a refund, or 5,040 for a full refund.'}) +
        input('decision-note','Decision note',{type:'textarea',maxlength:250,placeholder:'Explain the decision for the audit record.'}),'Record decision')));
  }
  if (pilot.refund === 'owed') {
    tasks.push(pilotPanel('Send the refund',notice('Awaiting PayHere',money(pilot.refundAmount) + ' is approved and still owed. Record the reference after sending it in PayHere.','warn') +
      form('pilot-refund-send',input('payhere-reference','PayHere reference',{value:'DEMO-PH-1042'}),'Mark refund sent')));
  }
  if (pilot.refund === 'sent') tasks.push(pilotPanel('Refund record',pilotStatus()));
  if (pilot.releaseAt || pilot.payout) {
    const [title,note] = payoutStatus();
    const payoutAction = pilot.payout === 'batched' ?
      form('pilot-mark-paid',input('bank-reference','Bank transfer reference',{value:'DEMO-BANK-1042'}),'Confirm transfer paid') :
      !pilot.released && pilot.stage !== 'disputed' && pilot.sellerNet > 0 ? pilotButton('release','Advance to hold release') :
      pilot.released && !pilot.payout && pilot.sellerNet >= 1000 ? pilotButton('batch','Add to payout batch') : '';
    tasks.push(pilotPanel('Payout queue',notice(title,note,pilot.payout === 'paid' ? 'good' : 'warn') +
      '<p class="money-line">' + money(pilot.sellerNet) + '</p>' + payoutAction));
  }
  return tasks.join('') || pilotPanel('Operations queue',empty('No action due','Identity submissions, due refunds and eligible payouts appear here when the shared record changes.'));
}
function pilotActivity() {
  return '<aside class="pilot-aside" aria-label="Booking and history">' + pilotPanel('Shared record','<div class="list">' +
    row('Booking',pilot.id,'briefcase',null,pilotPill()) +
    row('Appointment',pilot.slot ? pilotRules.labelDate(pilot.slot) : 'Choose an available time','calendar') +
    row('Sample clock',pilotRules.labelDate(pilot.now),'clock') + '</div>') +
    pilotPanel('Activity',pilot.events.length ? '<ol class="pilot-events">' + pilot.events.slice().reverse().map(event =>
      '<li><strong>' + escape(event.message) + '</strong><small>' + escape(pilotRules.labelDate(event.time)) + ' · ' +
      escape(pilotRoles.find(role => role[0] === event.role)?.[1] || 'Demo') + '</small></li>').join('') + '</ol>' :
      '<p class="shade small">The buyer, seller and operator will see updates from the same sample booking.</p>') + '</aside>';
}
function pilotView(role) {
  const label = pilotRoles.find(item => item[0] === role)[1];
  const roleNav = '<nav class="pilot-nav" aria-label="Pilot roles">' + pilotRoles.map(([key,name,symbol]) =>
    '<a href="' + href('pilot-' + key) + '"' + (key === role ? ' aria-current="page"' : '') + '>' + icon(symbol) + escape(name) + '</a>').join('') + '</nav>';
  return '<header class="pilot-header"><div><span class="kicker">Colombo 05 · Sample booking</span><h1>' + escape(label) + ' workspace</h1></div>' +
    '<details class="pilot-reset"><summary>Reset demo</summary><div class="actions">' + action('pilot-reset','Start fresh booking','secondary','ready') +
    action('pilot-reset','Start with seller setup','outline','setup') + '</div></details></header>' +
    roleNav + (pilotNotice ? '<div class="form-error pilot-warning" role="alert">' + escape(pilotNotice) + '</div>' : '') +
    '<div class="pilot-layout"><div class="pilot-work">' + ({buyer:pilotBuyer,seller:pilotSeller,ops:pilotOps})[role]() + '</div>' + pilotActivity() + '</div>';
}
function dispatchPilot(event,payload) {
  try {
    pilot = pilotRules.reduce(pilot,currentPilotRole(),event,payload);
    pilotNotice = '';
    storePilot();
    render({focus:true});
  } catch (error) {
    return error.message;
  }
}
views['pilot-buyer'] = () => pilotView('buyer');
views['pilot-seller'] = () => pilotView('seller');
views['pilot-ops'] = () => pilotView('ops');
Object.assign(actions,{
  'pilot-event': value => {
    const [event,argument] = value.split(':');
    const failure = dispatchPilot(event,{area:argument,slot:argument});
    if (failure) { pilotNotice = failure; render({focus:true}); }
  },
  'pilot-reset': value => {
    pilot = pilotRules.fixture(value === 'setup');
    pilotNotice = '';
    storePilot();
    go(value === 'setup' ? 'pilot-seller' : 'pilot-buyer');
  },
});
Object.assign(submissions,{
  'pilot-start': data => dispatchPilot('start',{pin:data.get('pin')}),
  'pilot-finish': data => dispatchPilot('finish',{pin:data.get('pin')}),
  'pilot-dispute': data => dispatchPilot('dispute',{reason:data.get('reason'),evidence:data.get('evidence')?.name}),
  'pilot-decision': data => dispatchPilot('decision',{amount:data.get('amount'),note:data.get('decision-note')}),
  'pilot-refund-send': data => dispatchPilot('refund-send',{reference:data.get('payhere-reference')}),
  'pilot-mark-paid': data => dispatchPilot('mark-paid',{reference:data.get('bank-reference')}),
});

let seenNotifications = false;
views['notifications-inbox'] = () => {
  const examples = [
    ['Booking accepted','SEWA-1042 · Nadeesha accepted your cleaning request','calendar','pilot-buyer'],
    ['Your payout was sent','Sample wallet ledger · View the transaction','bank','wallet-activity'],
    ['Seller identity verified','Your sample seller account is ready','shield','pilot-seller'],
  ];
  return title('Notifications','Booking, payout and account updates.','account') +
    '<div class="toolbar">' + (seenNotifications ? badge('All read','good') : action('notifications-read','Mark all read','secondary')) + '</div>' +
    '<div class="list">' + examples.map(([title,description,symbol,target]) =>
      row(title,description,symbol,target,seenNotifications ? '' : badge('New','info'))).join('') + '</div>' +
    '<div class="compact">' + link('notification-settings','Manage notifications','outline') + '</div>';
};
actions['notifications-read'] = () => { seenNotifications = true; render({focus:true}); };

function handoffLink(path,label,classes = 'outline') {
  return '<a class="button ' + classes + '" href="' + escape(path) + '">' + escape(label) + '</a>';
}
function handoffDoc(name,heading,description) {
  return '<a class="handoff-doc" href="handoff-docs/' + name + '.html">' + icon('book') + '<span><strong>' + escape(heading) +
    '</strong><small>' + escape(description) + '</small></span>' + icon('arrow') + '</a>';
}
views.handoff = () => guideHeader('Development handover','Review the full screen gallery, run the shared booking and open the specifications for the live app implementation.') +
  '<div class="handoff-intro"><div>' + badge(Object.keys(screens).length + ' preview views') + ' ' + badge('61 reviewed repo routes') +
  '<p>Editable source, tokens, SVG icons, artwork, reference captures and development notes in one package.</p></div>' +
  '<div class="actions">' + (window.SEWA_PACKAGED ? '' : handoffLink('sewa-development-handoff.zip','Download handover ZIP','')) + link('pilot-buyer','Run booking pilot','outline') + '</div></div>' +
  '<div class="handoff-docs">' +
  handoffDoc('SCREEN_INVENTORY','Screen inventory','All current repo pages and the corresponding preview views.') +
  handoffDoc('JOURNEY_STATES','Booking and payments','Role, state, user copy, actions and acceptance criteria.') +
  handoffDoc('DESIGN_SYSTEM','Design system','Tokens, responsive components, behavior and accessibility.') +
  handoffDoc('DEVELOPMENT','Implementation and sign-off','Repo anchors, integration order, testing and owners.') +
  handoffDoc('ARTWORK','Illustration and media','Source masters, focal-point treatment and crops.') +
  '</div><div class="compact">' + handoffLink('handoff-docs/REFERENCE.html','Screen capture references') + '</div>' +
  section('Review sequence','<div class="list">' + row('1. Review the screens','Use buyer, seller, company and admin views.','grid','coverage') +
    row('2. Play the same booking as three roles','Finish normally or open a dispute and follow the refund.','arrows','pilot-buyer') +
    row('3. Inspect reusable components','Tokens, overlays, icons and both themes.','layers','guide') + '</div>');

applyTheme(state.theme);
initCatalog();
render();
