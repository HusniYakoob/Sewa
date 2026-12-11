const groups = [
  { name:'Pilot', symbol:'arrows', entries:[
    ['pilot-buyer','Buyer booking pilot',null,'Find a service, send a paid request and follow the booking or refund.'],
    ['pilot-seller','Seller booking pilot',null,'Verify, publish, accept a booking and complete work using the buyer PINs.'],
    ['pilot-ops','Operator booking pilot',null,'Review identity, handle disputes and record refunds and payouts.'],
  ]},
  { name:'Buyer', symbol:'home', entries:[
    ['home','Home','/home','Browse local services, sample promotions and featured sellers.'],
    ['categories','Service categories','/categories','Explore all service types.'],
    ['category','Category detail','/categories/[slug]','Read about a category and compare available services.'],
    ['browse','Search and results','/browse','Search by service or seller and filter the results.'],
    ['service','Service detail','/service/[id]','Review the service, scope, price and seller.'],
    ['provider','Seller profile',null,'A public profile with the seller’s services and sample reviews.'],
    ['saved','Saved services','/saved','Return to saved sellers and services.'],
    ['offer','Campaign detail',null,'An editorial landing page for a fictional ad.'],
    ['book-schedule','Schedule a service','/book/[id]','Choose a package, date and arrival time before review.'],
    ['book','Booking review','/book/[id]','Set the time and address and confirm the total.'],
    ['pay','Payment','/pay/[id]','Preview payment before submitting the request.'],
    ['payment-pending','Payment confirming','/booking/[id]/requested','A payment has returned and is waiting on confirmation.'],
    ['payment-failed','Payment failed','/booking/[id]/requested','Retry after a failed payment.'],
    ['requested','Request sent','/booking/[id]/requested','Payment accepted, seller response pending.'],
    ['confirmed','Booking confirmed','/booking/[id]','The seller accepted the request.'],
    ['arrived','Seller arrived','/booking/[id]','Share the start PIN when ready.'],
    ['job','Job in progress','/booking/[id]','Check the work before sharing the end PIN.'],
    ['complete','Job complete','/booking/[id]','Review the seller and view the receipt.'],
    ['expired','Booking expired','/booking/[id]/requested','The seller did not respond within 24 hours.'],
    ['declined','Seller declined','/booking/[id]','Show the refund after a seller declines a paid request.'],
    ['cancel','Cancel booking','/booking/[id]','Review the cancellation terms before confirming.'],
    ['refund','Request a refund','/booking/[id]','Report a problem with the completed work.'],
    ['review','Rate the service','/booking/[id]','Leave a rating and review.'],
    ['bookings','Booking history','/bookings','See upcoming and past bookings.'],
    ['receipt','Receipt','/bookings/[id]/receipt','See the paid amount and fee breakdown.'],
    ['reschedule','Reschedule booking','/bookings/[id]/reschedule','Propose a different date and time.'],
  ]},
  { name:'Seller', symbol:'briefcase', entries:[
    ['dashboard','Seller dashboard','/home','Weekly and monthly earnings, job activity and payouts.'],
    ['become','Become a seller','/become-seller','See how selling on Sewa works.'],
    ['nic','Verify identity','/verify-nic','Preview NIC and selfie submission.'],
    ['seller-profile','Edit seller profile','/seller-profile','Set the public bio and service area.'],
    ['services','My services','/services','Manage listings and view seller requests.'],
    ['new-service','Create a service','/services/new','Start the ad wizard with the service title and category.'],
    ['ad-photos','Ad photos','/services/new','Preview or add a cover image.'],
    ['ad-pricing','Ad pricing','/services/new','Set prices for Basic, Standard and Premium packages.'],
    ['ad-review','Preview and publish ad','/services/new','Review the title, cover and pricing before publishing.'],
    ['wallet-activity','Wallet activity','/earnings','Review a sample ledger entry and payout status.'],
    ['seller-request','Review a request','/booking/[id]','See the schedule and estimated payout before responding.'],
    ['seller-job','Manage a job','/booking/[id]','Mark arrival and enter the buyer’s PINs.'],
    ['earnings','Earnings','/earnings','View pending, available and paid earnings.'],
    ['bank','Bank account','/earnings/bank','Preview the payout account form.'],
    ['boost','Boost a listing','/boost/[serviceId]','Preview placement and boost options.'],
    ['boost-pay','Boost checkout','/boost/pay/[boostId]','Review the cost for sponsored placement.'],
    ['plans','Seller plans','/plans','Compare the available plans.'],
    ['plan-pay','Plan checkout','/plans/checkout/[purchaseId]','Review the sample Pro subscription.'],
  ]},
  { name:'Account & support', symbol:'user', entries:[
    ['account','Account','/account','Manage account, role, and support.'],
    ['edit-account','Edit account','/account/edit','Change display name and email.'],
    ['delete-account','Delete account','/account/delete','Review and confirm a sample deletion.'],
    ['chats','Messages','/chats','See booking conversation threads.'],
    ['chat','Conversation','/chats/[id]','Send a sample booking message.'],
    ['chat-options','Chat options','/chats/[id]/options','Mute or report a conversation.'],
    ['notifications-inbox','Notification inbox','/notifications','Booking updates, wallet notices and links to the related work.'],
    ['settings','Settings','/settings','Find language, security and notification preferences.'],
    ['notification-settings','Notification preferences','/settings','Choose booking, message and promotion alerts.'],
    ['language','Language','/settings/language','Preview the language preference selector.'],
    ['password','Change password','/settings/password','Preview password controls.'],
    ['help','Help centre','/help','Find common booking and payment answers.'],
    ['report','Report an issue','/help/report','Send a sample support report.'],
    ['report-sent','Report sent','/help/report/sent','Review the support confirmation.'],
  ]},
  { name:'Sign-in & onboarding', symbol:'login', entries:[
    ['splash','App splash',null,'The opening state before the welcome screen.'],
    ['landing','Landing','/','The public entry to Sewa.'],
    ['welcome','Welcome','/welcome','Choose how to get started.'],
    ['login','Sign in','/login','Preview the email sign-in form.'],
    ['signup','Create an account','/signup','Preview account registration.'],
    ['phone','Phone number','/phone','Enter a sample Sri Lankan mobile number.'],
    ['verify-phone','Verify phone','/verify-phone','Enter a six-digit demo code.'],
    ['choose-role','Choose a role','/choose-role','Choose between buying and selling services.'],
    ['notifications','Notification permission','/notifications-permission','Preview the permission prompt.'],
    ['forgot','Forgot password','/forgot-password','Preview the password reset request.'],
    ['forgot-sent','Reset email sent','/forgot-password/sent','See the reset email confirmation.'],
    ['reset','Reset password','/reset-password','Preview the reset form.'],
  ]},
  { name:'Company', symbol:'building', entries:[
    ['company','Company account','/company','Manage company services, the team and billing.'],
    ['company-team','Company team',null,'Preview team members and invitations.'],
    ['company-invoice','Company statement',null,'Review a sample statement of card-paid bookings.'],
  ]},
  { name:'Admin', symbol:'shield', entries:[
    ['admin','Admin overview','/admin','Monitor the marketplace queues and money summary.'],
    ['admin-nic','Identity review','/admin/nic','Review sample identity checks.'],
    ['admin-refunds','Refund queue','/admin/refunds','Review a sample refund or dispute.'],
    ['admin-payouts','Payout runs','/admin/payouts','Review available and previous batches.'],
    ['admin-run','Payout run detail','/admin/payouts/[runId]','Review the providers in a sample batch.'],
    ['admin-sellers','Sellers','/admin/sellers','Review seller status and reports.'],
    ['admin-companies','Companies','/admin/companies','Review company account applications.'],
    ['admin-prices','Price guidance','/admin/prices','Adjust example category price bands.'],
    ['admin-boosts','Boosts','/admin/boosts','Check paid listing placement.'],
    ['admin-settings','Marketplace switches','/admin/settings','Preview feature switches using demo state.'],
    ['admin-audit','Audit log','/admin/audit','Read example admin events.'],
  ]},
  { name:'Design', symbol:'layers', entries:[
    ['guide','Brand and UI library','/style-guide','Explore the visual rules and try reusable components.'],
    ['patterns','Components and states',null,'Try floating navigation, cards, fields, badges and system states.'],
    ['overlays','Sheets, modals and motion',null,'Open overlays, trigger feedback and replay motion.'],
    ['icons','Icon library',null,'Search and inspect the line icon set.'],
    ['coverage','Screen coverage',null,'See the repo routes and additional UI states included in the prototype.'],
    ['illustrations','Illustration gallery',null,'Review the Sewa service art, sign-in artwork, and email banners.'],
    ['handoff','Development handover',null,'Download the reviewed prototype, assets and development specifications.'],
  ]},
];
const screens = Object.fromEntries(groups.flatMap(group => group.entries.map(([id,title,path,description]) => [id,{ id,title,path,description,group:group.name }])));
const categoryList = [
  {id:'cleaning', name:'Cleaning', art:'cleaning', description:'Routine cleans, deep cleans and move-out help.'},
  {id:'plumbing', name:'Plumbing', art:'plumbing', description:'Leaking taps, sink fittings and minor plumbing repairs.'},
  {id:'electrical', name:'Electrical', art:'electrical', description:'Lights, fans and small electrical installations.'},
  {id:'painting', name:'Painting', art:'painting', description:'Interior painting and wall touch-ups.'},
  {id:'cooling', name:'AC service', art:'cooling', description:'Basic AC cleaning, servicing and diagnosis.'},
  {id:'garden', name:'Gardening', art:'garden', description:'Plant care, trimming and courtyard clean-up.'},
  {id:'moving', name:'Moving', art:'moving', description:'Help packing and moving furniture and boxes.'},
  {id:'carpentry', name:'Carpentry', art:'carpentry', description:'Furniture assembly and woodwork.'},
  {id:'appliance-repair', name:'Appliance repair', art:'appliance-repair', description:'Help with washers, fridges and other appliances.'},
  {id:'pest-control', name:'Pest control', art:'pest-control', description:'Inspection and treatment for common household pests.'},
  {id:'tutoring', name:'Tutoring', art:'tutoring', description:'Support with lessons and homework.'},
  {id:'beauty', name:'Beauty and salon', art:'beauty', description:'Hair, makeup and grooming services.'},
  {id:'cooking', name:'Cooking', art:'cooking', description:'Home chefs and catering.'},
  {id:'laundry', name:'Laundry', art:'laundry', description:'Washing, ironing and dry-cleaning help.'},
  {id:'car-wash', name:'Car wash', art:'car-wash', description:'Vehicle washing and detailing.'},
  {id:'photography', name:'Photography', art:'photography', description:'Photo and video coverage.'},
  {id:'events', name:'Event help', art:'events', description:'Setup and help during an event.'},
  {id:'elderly-care', name:'Elderly care', art:'elderly-care', description:'Companionship and everyday care.'},
  {id:'baby-care', name:'Baby care', art:'baby-care', description:'Babysitting and nanny services.'},
  {id:'pet-care', name:'Pet care', art:'pet-care', description:'Walking, sitting and grooming.'},
  {id:'masonry', name:'Masonry', art:'masonry', description:'Tiling, plastering and concrete work.'},
  {id:'welding', name:'Welding', art:'welding', description:'Metal and gate work.'},
  {id:'security', name:'CCTV and security', art:'security', description:'Camera and alarm installation.'},
  {id:'internet', name:'Internet and Wi-Fi', art:'internet', description:'Home network setup.'},
  {id:'handyman', name:'Handyman', art:'handyman', description:'Small installations and everyday repairs.'},
  {"id": "device-repair", "name": "Device Repair", "art": "device-repair", "description": "Phone repair and computer repair.", "proposed": true},
  {"id": "auto-repair", "name": "Auto Repair", "art": "auto-repair", "description": "Vehicle diagnostics and battery replacement.", "proposed": true},
  {"id": "tailoring", "name": "Tailoring & Alterations", "art": "tailoring", "description": "Clothing alterations and zipper repair.", "proposed": true},
  {"id": "home-organization", "name": "Home Organization", "art": "home-organization", "description": "Closet organization and decluttering.", "proposed": true},
  {"id": "fitness", "name": "Personal Fitness", "art": "fitness", "description": "Personal training and mobility sessions.", "proposed": true},
  {"id": "solar", "name": "Solar Services", "art": "solar", "description": "Solar installation and solar maintenance.", "proposed": true},
];
const subserviceIllustrations = {
  "cleaning": [
    {
      "name": "Regular cleaning",
      "art": "subservices/cleaning--regular-cleaning"
    },
    {
      "name": "Deep cleaning",
      "art": "subservices/cleaning--deep-cleaning"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "plumbing": [
    {
      "name": "Leak repair",
      "art": "subservices/plumbing--leak-repair"
    },
    {
      "name": "Drain unblocking",
      "art": "subservices/plumbing--drain-unblocking"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "electrical": [
    {
      "name": "Lighting installation",
      "art": "subservices/electrical--lighting-installation"
    },
    {
      "name": "Socket and switch repair",
      "art": "subservices/electrical--socket-repair"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "painting": [
    {
      "name": "Interior painting",
      "art": "subservices/painting--interior-painting"
    },
    {
      "name": "Exterior painting",
      "art": "subservices/painting--exterior-painting"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "carpentry": [
    {
      "name": "Furniture assembly",
      "art": "subservices/carpentry--furniture-assembly"
    },
    {
      "name": "Woodwork repairs",
      "art": "subservices/carpentry--woodwork-repairs"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "moving": [
    {
      "name": "Packing help",
      "art": "subservices/moving--packing-help"
    },
    {
      "name": "Furniture moving",
      "art": "subservices/moving--furniture-moving"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "garden": [
    {
      "name": "Garden maintenance",
      "art": "subservices/gardening--garden-maintenance"
    },
    {
      "name": "Lawn care",
      "art": "subservices/gardening--lawn-care"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "cooling": [
    {
      "name": "AC servicing",
      "art": "subservices/ac-repair--ac-servicing"
    },
    {
      "name": "AC installation",
      "art": "subservices/ac-repair--ac-installation"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "appliance-repair": [
    {
      "name": "Washing machine repair",
      "art": "subservices/appliance-repair--washer-repair"
    },
    {
      "name": "Fridge repair",
      "art": "subservices/appliance-repair--fridge-repair"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "pest-control": [
    {
      "name": "Termite treatment",
      "art": "subservices/pest-control--termite-treatment"
    },
    {
      "name": "Household pest control",
      "art": "subservices/pest-control--household-pest-control"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "tutoring": [
    {
      "name": "School subjects",
      "art": "subservices/tutoring--school-subjects"
    },
    {
      "name": "Language lessons",
      "art": "subservices/tutoring--language-lessons"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "beauty": [
    {
      "name": "Hair care",
      "art": "subservices/beauty--hair-care"
    },
    {
      "name": "Makeup",
      "art": "subservices/beauty--makeup"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "cooking": [
    {
      "name": "Home cooking",
      "art": "subservices/cooking--home-cooking"
    },
    {
      "name": "Catering",
      "art": "subservices/cooking--catering"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "laundry": [
    {
      "name": "Wash and fold",
      "art": "subservices/laundry--wash-and-fold"
    },
    {
      "name": "Ironing",
      "art": "subservices/laundry--ironing"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "car-wash": [
    {
      "name": "Exterior wash",
      "art": "subservices/car-wash--exterior-wash"
    },
    {
      "name": "Interior detailing",
      "art": "subservices/car-wash--interior-detailing"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "photography": [
    {
      "name": "Portrait photography",
      "art": "subservices/photography--portrait-photography"
    },
    {
      "name": "Event photography",
      "art": "subservices/photography--event-photography"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "events": [
    {
      "name": "Event setup",
      "art": "subservices/events--event-setup"
    },
    {
      "name": "Event staff",
      "art": "subservices/events--event-staff"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "elderly-care": [
    {
      "name": "Companionship",
      "art": "subservices/elderly-care--companionship"
    },
    {
      "name": "Daily living support",
      "art": "subservices/elderly-care--daily-living-support"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "baby-care": [
    {
      "name": "Babysitting",
      "art": "subservices/baby-care--babysitting"
    },
    {
      "name": "Nanny support",
      "art": "subservices/baby-care--nanny-support"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "pet-care": [
    {
      "name": "Dog walking",
      "art": "subservices/pet-care--dog-walking"
    },
    {
      "name": "Pet sitting",
      "art": "subservices/pet-care--pet-sitting"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "masonry": [
    {
      "name": "Tiling",
      "art": "subservices/masonry--tiling"
    },
    {
      "name": "Plastering",
      "art": "subservices/masonry--plastering"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "welding": [
    {
      "name": "Gate repair",
      "art": "subservices/welding--gate-repair"
    },
    {
      "name": "Metal fabrication",
      "art": "subservices/welding--metal-fabrication"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "security": [
    {
      "name": "CCTV installation",
      "art": "subservices/security--cctv-installation"
    },
    {
      "name": "Alarm installation",
      "art": "subservices/security--alarm-installation"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "internet": [
    {
      "name": "Wi-Fi setup",
      "art": "subservices/internet--wifi-setup"
    },
    {
      "name": "Network repairs",
      "art": "subservices/internet--network-repairs"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "handyman": [
    {
      "name": "Wall mounting",
      "art": "subservices/handyman--wall-mounting"
    },
    {
      "name": "Minor repairs",
      "art": "subservices/handyman--minor-repairs"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "device-repair": [
    {
      "name": "Phone repair",
      "art": "subservices/device-repair--phone-repair"
    },
    {
      "name": "Computer repair",
      "art": "subservices/device-repair--computer-repair"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "auto-repair": [
    {
      "name": "Vehicle diagnostics",
      "art": "subservices/auto-repair--vehicle-diagnostics"
    },
    {
      "name": "Battery replacement",
      "art": "subservices/auto-repair--battery-replacement"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "tailoring": [
    {
      "name": "Clothing alterations",
      "art": "subservices/tailoring--clothing-alterations"
    },
    {
      "name": "Zipper repair",
      "art": "subservices/tailoring--zipper-repair"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "home-organization": [
    {
      "name": "Closet organization",
      "art": "subservices/home-organization--closet-organization"
    },
    {
      "name": "Decluttering",
      "art": "subservices/home-organization--decluttering"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "fitness": [
    {
      "name": "Personal training",
      "art": "subservices/fitness--personal-training"
    },
    {
      "name": "Mobility sessions",
      "art": "subservices/fitness--mobility-sessions"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ],
  "solar": [
    {
      "name": "Solar installation",
      "art": "subservices/solar--solar-installation"
    },
    {
      "name": "Solar maintenance",
      "art": "subservices/solar--solar-maintenance"
    },
    {
      "name": "Other",
      "art": "subservices/other"
    }
  ]
};
const sellers = [
  {id:'nadeesha', name:'Nadeesha Perera', firm:'Bright Room Cleaning', service:'Home cleaning', category:'cleaning', price:4800, rating:'4.9', reviews:84, area:'Colombo 05', duration:'2 hours', avatar:'person1', featured:true, description:'A two-hour clean for a small apartment, including kitchen surfaces, bathrooms, floors and dusting.'},
  {id:'imran', name:'Imran Farook', firm:'Fix & Flow', service:'Tap and leak repair', category:'plumbing', price:3500, rating:'4.8', reviews:59, area:'Colombo 06', duration:'1 hour', avatar:'person2', featured:false, description:'Diagnose and repair a leaking tap or exposed connection. Replacement parts are discussed before work starts.'},
  {id:'tharushi', name:'Tharushi Silva', firm:'Daylight Electrical', service:'Light fixture installation', category:'electrical', price:4200, rating:'4.9', reviews:46, area:'Nugegoda', duration:'1 hour', avatar:'person3', featured:false, description:'Install one indoor light fixture on an existing fitting and test it before leaving.'},
  {id:'akila', name:'Akila Dias', firm:'Fresh Coat Colombo', service:'Single-room painting', category:'painting', price:8500, rating:'4.8', reviews:34, area:'Rajagiriya', duration:'4 hours', avatar:'person4', featured:true, description:'Prepare and repaint the walls of one standard room. Paint and materials are agreed in advance.'},
  {id:'sameer', name:'Sameer Jaleel', firm:'Cool Air Service', service:'AC maintenance', category:'cooling', price:5200, rating:'4.7', reviews:27, area:'Colombo 05', duration:'90 minutes', avatar:'person5', featured:false, description:'Clean the filters and check the performance of one wall-mounted split AC.'},
  {id:'malini', name:'Malini Fernando', firm:'Courtyard Garden Care', service:'Garden tidy-up', category:'garden', price:3900, rating:'4.9', reviews:38, area:'Nugegoda', duration:'2 hours', avatar:'person6', featured:false, description:'Pruning, repotting and general tidying for a small home garden or courtyard.'},
  {id:'ravin', name:'Ravin Jayasekara', firm:'Doorstep Moves', service:'Small move assistance', category:'moving', price:6800, rating:'4.8', reviews:23, area:'Colombo 06', duration:'2 hours', avatar:null, featured:false, description:'Two people to help carry boxed belongings and small furniture during a local move.'},
];
const campaigns = [
  {id:'campaign-marketplace', kicker:'On Sewa', title:'Local help, made easy', description:'Find and book local help for cleaning, repairs, moving and more.', action:'Explore services', art:'campaign-marketplace', route:'categories', theme:''},
  {id:'campaign-repair', kicker:'Home repairs', title:'Get home repairs done', description:'Find local help for the fixes you’ve been putting off.', action:'Find a pro', art:'campaign-repair', category:'handyman', theme:'orange'},
  {id:'campaign-payment', kicker:'Pay safely', title:'Pay through Sewa', description:'You pay through Sewa, and the pro is paid once the work is finished.', action:'How payment works', art:'campaign-payment', route:'help', theme:''},
  {id:'campaign-trusted', kicker:'Identity checks', title:'Look for NIC-verified sellers', description:'The verified badge means Sewa checked the seller’s National Identity Card.', action:'Explore services', art:'campaign-trusted', route:'categories', theme:'periwinkle'},
  {id:'campaign-seller', kicker:'For pros', title:'Be your own boss', description:'List your skills, set your availability and earn on your own schedule.', action:'Become a seller', art:'campaign-seller', route:'become', theme:''},
];
const journeys = {
  'Pilot':['pilot-buyer','pilot-seller','pilot-ops'],
  'Buyer':['home','categories','service','book-schedule','book','pay','requested','confirmed','arrived','job','complete'],
  'Seller':['dashboard','become','nic','seller-profile','new-service','ad-photos','ad-pricing','ad-review','seller-request','seller-job','earnings'],
  'Account & support':['account','settings','chats','chat','help','report','report-sent'],
  'Sign-in & onboarding':['welcome','signup','phone','verify-phone','choose-role','notifications','home'],
  'Company':['company','company-team','company-invoice'],
  'Admin':['admin','admin-nic','admin-refunds','admin-payouts','admin-run'],
  'Design':['guide','patterns','overlays','icons','illustrations','coverage','handoff'],
};
