/* Standalone demonstration state. Production entitlements and writes stay on the server. */
globalThis.SewaPilot = (() => {
  const HOUR = 3600000;
  const START = Date.parse('2026-12-11T14:00:00+05:30');
  const AREA = 'Colombo 05';
  const SLOTS = {
    morning: Date.parse('2026-12-12T10:00:00+05:30'),
    afternoon: Date.parse('2026-12-12T14:00:00+05:30'),
    tomorrow: Date.parse('2026-12-13T10:00:00+05:30'),
  };
  const BASE = 4800;
  const FEE = 240;
  const TOTAL = BASE + FEE;
  const NET = 4320;
  const titles = {
    discovery:'Find a service', review:'Review booking', paymentPending:'Payment confirming',
    paymentFailed:'Payment failed', requested:'Awaiting seller', accepted:'Booked', arrived:'Seller arrived',
    working:'In progress', completed:'Completed', disputed:'Dispute open', declined:'Seller declined',
    expired:'Request expired', cancelled:'Cancelled',
  };
  function fixture(setup = false) {
    return {
      version:1, stage:'discovery', area:AREA, id:'SEWA-1042', now:START, slot:null, proposal:null, deadline:null,
      listing:!setup, identity:setup ? 'Needed' : 'Verified', identityNote:'', paid:false,
      sellerNet:NET, released:false, payout:'', payoutRef:'', completedAt:null, releaseAt:null,
      refund:'', refundAmount:0, refundRef:'', refundNote:'', cancelFee:0, reason:'', evidence:'',
      events:[],
    };
  }
  function labelDate(timestamp) {
    return new Intl.DateTimeFormat('en-LK',{timeZone:'Asia/Colombo',weekday:'short',month:'short',day:'numeric',hour:'numeric',minute:'2-digit'}).format(timestamp);
  }
  function cancelQuote(session) {
    if (!session.paid || !['accepted','arrived'].includes(session.stage)) return {fee:0,refund:session.paid ? TOTAL : 0};
    const hours = (session.slot - session.now) / HOUR;
    const fee = session.stage === 'arrived' ? TOTAL * .5 : hours >= 24 ? 0 : TOTAL * (hours >= 2 ? .25 : .5);
    return {fee,refund:TOTAL-fee};
  }
  function reduce(current, role, event, payload = {}) {
    const s = {...current};
    const isBuyer = role === 'buyer';
    const isSeller = role === 'seller';
    const isOperator = role === 'ops';
    const log = message => {
      s.events = [...current.events,{role,message,time:s.now}];
      return s;
    };
    const queueRefund = amount => { s.refundAmount = amount; s.refund = 'owed'; };
    switch(event){
      case 'area':
        if (isBuyer && s.stage === 'discovery' && [AREA,'Colombo 07'].includes(payload.area)) { s.area = payload.area; return s; }
        break;
      case 'select':
        if (isBuyer && s.stage === 'discovery' && s.area === AREA && s.listing && Object.hasOwn(SLOTS,payload.slot) && SLOTS[payload.slot] > s.now) {
          s.slot = SLOTS[payload.slot]; s.stage = 'review'; return s;
        }
        break;
      case 'edit':
        if (isBuyer && ['review','paymentFailed'].includes(s.stage)) { s.stage = 'discovery'; return s; }
        break;
      case 'pay':
        if (isBuyer && ['review','paymentFailed'].includes(s.stage)) { s.stage = 'paymentPending'; return log('Buyer started demo payment'); }
        break;
      case 'payment-ok':
        if (isBuyer && s.stage === 'paymentPending') {
          s.paid = true; s.stage = 'requested'; s.deadline = Math.min(s.now + 24 * HOUR,s.slot); return log('Payment confirmed and request sent');
        }
        break;
      case 'payment-failed':
        if (isBuyer && s.stage === 'paymentPending') { s.stage = 'paymentFailed'; return log('Payment failed before the request was sent'); }
        break;
      case 'submit-nic':
        if (isSeller && ['Needed','Retry'].includes(s.identity)) { s.identity = 'Under review'; s.identityNote = ''; return log('Seller submitted sample identity documents'); }
        break;
      case 'verify-nic':
        if (isOperator && s.identity === 'Under review') { s.identity = 'Verified'; return log('Operator approved seller identity'); }
        break;
      case 'reject-nic':
        if (isOperator && s.identity === 'Under review') {
          s.identity = 'Retry'; s.identityNote = 'The sample document is unreadable. Retake it in even light.'; return log('Operator returned identity check for resubmission');
        }
        break;
      case 'publish':
        if (isSeller && s.identity === 'Verified' && !s.listing) { s.listing = true; return log('Seller published the Colombo 05 listing'); }
        break;
      case 'accept':
        if (isSeller && s.stage === 'requested' && s.now < s.deadline) { s.stage = 'accepted'; return log('Seller accepted the paid booking'); }
        break;
      case 'decline':
        if (isSeller && s.stage === 'requested' && s.now < s.deadline) { s.stage = 'declined'; queueRefund(TOTAL); return log('Seller declined. Full refund queued'); }
        break;
      case 'expire':
        if (isOperator && s.stage === 'requested') { s.now = s.deadline; s.stage = 'expired'; queueRefund(TOTAL); return log('Acceptance deadline passed. Full refund queued'); }
        break;
      case 'reschedule':
        if (isBuyer && s.stage === 'accepted' && !s.proposal && SLOTS.tomorrow > s.slot) { s.proposal = SLOTS.tomorrow; return log('Buyer proposed a new time. Original booking remains active'); }
        break;
      case 'reschedule-accept':
      case 'reschedule-decline':
        if (isSeller && s.stage === 'accepted' && s.proposal) {
          if (event === 'reschedule-accept') s.slot = s.proposal;
          s.proposal = null;
          return log(event === 'reschedule-accept' ? 'Seller accepted the proposed appointment' : 'Seller declined. Original appointment remains active');
        }
        break;
      case 'cancel': {
        const buyerCanCancel = isBuyer && ['requested','accepted','arrived'].includes(s.stage);
        const sellerCanCancel = isSeller && s.stage === 'accepted';
        if (!buyerCanCancel && !sellerCanCancel) break;
        const {fee,refund} = sellerCanCancel ? {fee:0,refund:TOTAL} : cancelQuote(s);
        s.cancelFee = fee; s.proposal = null; s.stage = 'cancelled'; queueRefund(refund);
        s.sellerNet = Math.round(fee * NET / TOTAL * 100)/100;
        if (s.sellerNet) s.releaseAt = s.now + 72 * HOUR;
        return log(sellerCanCancel ? 'Seller cancelled. Full refund queued and strike recorded' : 'Buyer cancelled. Refund queued less any cancellation fee');
      }
      case 'arrive':
        if (isSeller && s.stage === 'accepted') { s.now = Math.max(s.now,s.slot); s.proposal = null; s.stage = 'arrived'; return log('Seller marked arrived'); }
        break;
      case 'advance-late':
        if (isOperator && s.stage === 'accepted' && s.slot - s.now > HOUR) { s.now = s.slot - HOUR; return log('Demo clock advanced to one hour before the job'); }
        break;
      case 'start':
        if (isSeller && s.stage === 'arrived') {
          if (payload.pin !== '428607') throw Error('Start PIN doesn’t match. Ask the buyer to check the current start PIN.');
          s.stage = 'working'; return log('Buyer’s start PIN verified');
        }
        break;
      case 'finish':
        if (isSeller && s.stage === 'working') {
          if (payload.pin !== '795126') throw Error('End PIN doesn’t match. Ask the buyer to check the current end PIN.');
          s.now += HOUR; s.stage = 'completed'; s.completedAt = s.now; s.releaseAt = s.now + 72 * HOUR; return log('End PIN verified. Earnings placed on 72-hour hold');
        }
        break;
      case 'dispute':
        if (isBuyer && s.stage === 'completed' && !s.refund && !s.released && s.now < s.releaseAt) {
          s.reason = String(payload.reason || '').trim().slice(0,300);
          if (!s.reason) throw Error('Describe the issue before sending the dispute.');
          s.evidence = String(payload.evidence || '').slice(0,100);
          s.stage = 'disputed'; s.refund = 'underReview';
          return log('Buyer opened a dispute. Seller funds remain held');
        }
        break;
      case 'decision':
        if (isOperator && s.stage === 'disputed' && s.refund === 'underReview') {
          const amount = Number(payload.amount);
          const note = String(payload.note || '').trim().slice(0,250);
          if (!note) throw Error('Add a decision note for the audit record.');
          if (!Number.isInteger(amount) || amount < 0 || amount > TOTAL) throw Error('Enter a refund amount from LKR 0 to LKR 5,040.');
          s.refundNote = note; s.stage = 'completed';
          if (amount) {
            queueRefund(amount); s.sellerNet = Math.round(NET * (1 - amount / TOTAL) * 100) / 100;
            return log((amount === TOTAL ? 'Full' : 'Partial') + ' refund approved. Awaiting PayHere');
          }
          s.refund = 'rejected'; return log('Dispute closed without a refund');
        }
        break;
      case 'refund-send':
        if (isOperator && s.refund === 'owed') {
          const ref = String(payload.reference || '').trim();
          if (!ref) throw Error('Enter the sample PayHere reference.');
          s.refund = 'sent'; s.refundRef = ref.slice(0,40); return log('Refund marked sent in PayHere');
        }
        break;
      case 'release':
        if (isOperator && s.releaseAt && !s.released && s.stage !== 'disputed' && s.sellerNet > 0) {
          s.now = Math.max(s.now,s.releaseAt); s.released = true; return log('Hold elapsed. Seller balance available');
        }
        break;
      case 'batch':
        if (isOperator && s.released && !s.payout && s.sellerNet >= 1000) { s.payout = 'batched'; return log('Seller balance added to sample payout batch'); }
        break;
      case 'mark-paid':
        if (isOperator && s.payout === 'batched') {
          const ref = String(payload.reference || '').trim();
          if (!ref) throw Error('Enter a sample bank transfer reference.');
          s.payout = 'paid'; s.payoutRef = ref.slice(0,40); return log('Bank transfer recorded and seller marked paid');
        }
        break;
    }
    throw Error('This action isn’t available at the current step. Check the booking status and active role.');
  }
  return {AREA,SLOTS,BASE,FEE,TOTAL,NET,titles,fixture,labelDate,cancelQuote,reduce};
})();
