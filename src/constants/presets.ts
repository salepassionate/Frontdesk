// Industry presets: service / FAQ / AI agent templates and catalog presets
// (docs/APP_SPEC.md §8). Entries marked `source: 'video'` reproduce what the demo
// showed on screen; `source: 'designed'` entries fill gaps (unreadable values or
// industries never shown).

import type { IndustryId } from './index';

export type PriceType = 'fixed' | 'range' | 'starting_at' | 'call_for_price' | 'free';

export type ServiceTemplate = {
  key: string;
  specialty: string;
  name: string;
  description: string;
  duration: number;
  priceType: PriceType;
  price: number;
  source: 'video' | 'designed';
};

export type FaqTemplate = {
  key: string;
  topic: string;
  question: string;
  answer: string;
  source: 'video' | 'designed';
};

export type AgentTemplate = {
  key: string;
  name: string;
  shortName: string;
  tag: string;
  color: 'orange' | 'gray' | 'teal' | 'purple' | 'blue' | 'green' | 'amber' | 'red' | 'indigo';
  title: string;
  specialty: string;
  capabilities: string[];
  bestFor: string[];
  voice: 'marin' | 'cedar' | 'alloy' | 'ash' | 'ballad' | 'coral' | 'echo' | 'sage' | 'shimmer' | 'verse';
  personality: 'professional' | 'friendly' | 'formal' | 'casual';
  interruption: 'low' | 'medium' | 'high';
  greeting: string;
  systemPrompt: string;
  industries: IndustryId[] | 'all';
  source: 'video' | 'designed';
};

export type CatalogPreset = {
  itemTypes: { value: string; label: string }[];
  categories: string[];
  features: string[];
  detailKeys: Record<string, string[]>;
};

type Source = 'video' | 'designed';

function svc(
  key: string, specialty: string, name: string, description: string,
  duration: number, priceType: PriceType, price: number, source: Source = 'designed',
): ServiceTemplate {
  return { key, specialty, name, description, duration, priceType, price, source };
}

function faq(key: string, topic: string, question: string, answer: string, source: Source = 'designed'): FaqTemplate {
  return { key, topic, question, answer, source };
}

// ---------------------------------------------------------------------------
// Service templates
// ---------------------------------------------------------------------------

export const SERVICE_TEMPLATES: Record<IndustryId, ServiceTemplate[]> = {
  auto_dealership: [
    svc('auto-new-vehicle-test-drive', 'New Vehicles', 'New Vehicle Test Drive',
      'Scheduled test drive of a new model with a product specialist to experience all features first-hand.',
      60, 'fixed', 20, 'video'),
    svc('auto-new-vehicle-delivery', 'New Vehicles', 'New Vehicle Delivery Appointment',
      'Final purchase and delivery appointment to complete paperwork, review features, and drive home in your new vehicle.',
      90, 'free', 0),
    svc('auto-new-vehicle-inventory-tour', 'New Vehicles', 'New Vehicle Inventory Tour',
      'Guided tour of all current new inventory with a product specialist to compare trims, colors, and packages.',
      45, 'free', 0),
    svc('auto-used-vehicle-test-drive', 'Used Vehicles', 'Used Vehicle Test Drive',
      'Guided test drive of a pre-owned vehicle with full inspection walkthrough and vehicle history review.',
      45, 'free', 0),
    svc('auto-cpo-walkthrough', 'Used Vehicles', 'Certified Pre-Owned Walkthrough',
      'Detailed walkthrough of a CPO vehicle including inspection report, warranty details, and remaining coverage.',
      45, 'free', 0),
    svc('auto-finance-trade-in-consultation', 'Finance & Trade-In', 'Finance & Trade-In Consultation',
      'One-on-one session with a finance advisor to review financing options, trade-in value, and deal structure.',
      45, 'free', 0),
    svc('auto-trade-in-appraisal', 'Finance & Trade-In', 'Trade-In Appraisal',
      'Free market appraisal of your current vehicle to determine trade-in value toward a new or used purchase.',
      30, 'free', 0),
    svc('auto-lease-vs-buy', 'Finance & Trade-In', 'Lease vs Buy Consultation',
      'Side-by-side comparison of leasing vs purchasing to determine the best financial option for your situation.',
      30, 'free', 0),
    svc('auto-vehicle-service', 'Service & Maintenance', 'Vehicle Service Appointment',
      'Scheduled maintenance or repair appointment with certified technicians.',
      60, 'call_for_price', 0, 'video'),
    svc('auto-oil-change-inspection', 'Service & Maintenance', 'Oil Change & Multi-Point Inspection',
      'Full synthetic or conventional oil change with 27-point vehicle inspection and tire rotation.',
      45, 'starting_at', 49, 'video'),
    svc('auto-recall-warranty-repair', 'Service & Maintenance', 'Recall & Warranty Repair',
      'Appointment to complete open safety recalls or warranty-covered repairs at no cost to the owner.',
      60, 'fixed', 0, 'video'),
    svc('auto-ev-consultation', 'Electric & Hybrid', 'EV Consultation',
      'Specialist session covering EV models, range, charging options, incentives, and ownership experience.',
      45, 'free', 0),
    svc('auto-ev-charging-setup', 'Electric & Hybrid', 'EV Charging Setup Consultation',
      'Guidance on home charging equipment options, installation requirements, and available utility rebates.',
      30, 'free', 0),
    svc('auto-accessories-customization', 'Accessories & Upgrades', 'Accessories & Customization Consultation',
      'One-on-one session to select accessories, protection packages, and aftermarket upgrades for your vehicle.',
      30, 'fixed', 0, 'video'),
    svc('auto-fleet-sales', 'Fleet & Business', 'Fleet Sales Consultation',
      'Dedicated fleet manager consultation for businesses needing multiple vehicles, fleet pricing, and financing.',
      60, 'call_for_price', 0, 'video'),
  ],

  medical: [
    svc('med-new-patient', 'General Practice', 'New Patient Appointment',
      'Comprehensive initial visit including health history review, physical exam, and care plan development.',
      60, 'call_for_price', 0, 'video'),
    svc('med-follow-up', 'General Practice', 'Follow-Up Visit',
      'Scheduled visit to review test results, medication management, or ongoing condition monitoring.',
      30, 'call_for_price', 0, 'video'),
    svc('med-sick-visit', 'General Practice', 'Sick Visit / Urgent Care Appointment',
      'Same-day or next-day appointment for acute illness, injury, or sudden onset symptoms requiring prompt evaluation.',
      30, 'call_for_price', 0, 'video'),
    svc('med-annual-wellness', 'Preventive Care', 'Annual Wellness Exam',
      'Comprehensive preventive health screening including vitals, labs, and wellness counseling.',
      60, 'call_for_price', 0, 'video'),
    svc('med-vaccination', 'Preventive Care', 'Vaccination Appointment',
      'Scheduled immunization visit for flu, COVID-19, travel vaccines, or routine childhood and adult immunizations.',
      20, 'call_for_price', 0, 'video'),
    svc('med-health-screening', 'Preventive Care', 'Health Screening Panel',
      'Targeted screening for diabetes, cholesterol, blood pressure, cancer markers, and other preventive indicators.',
      45, 'call_for_price', 0, 'video'),
    svc('med-telehealth', 'Telehealth', 'Telehealth Consultation',
      'Virtual video or phone appointment for non-emergency medical questions and care management.',
      30, 'call_for_price', 0, 'video'),
    // Duration not shown on screen.
    svc('med-mental-health-evaluation', 'Mental Health', 'Mental Health Evaluation',
      'Initial psychiatric or psychological evaluation to assess needs and develop a treatment plan.',
      60, 'call_for_price', 0),
    svc('med-therapy-session', 'Mental Health', 'Therapy Session',
      'Individual therapy session with a licensed counselor or psychologist for ongoing mental health support.',
      50, 'call_for_price', 0, 'video'),
    svc('med-pt-evaluation', 'Physical Therapy', 'Physical Therapy Evaluation',
      'Initial assessment of mobility, strength, and pain to build a personalized rehabilitation plan.',
      60, 'call_for_price', 0),
    svc('med-pt-session', 'Physical Therapy', 'Physical Therapy Session',
      'Hands-on treatment and guided exercises to restore movement, reduce pain, and prevent re-injury.',
      45, 'call_for_price', 0),
    svc('med-specialist-consultation', 'Specialty Care', 'Specialist Consultation',
      'Visit with a specialist to evaluate a specific condition and recommend diagnosis and treatment options.',
      45, 'call_for_price', 0),
    svc('med-chronic-care', 'Specialty Care', 'Chronic Condition Management',
      'Ongoing care visit for conditions such as diabetes, hypertension, or asthma, including medication review.',
      30, 'call_for_price', 0),
    svc('med-lab-work', 'Lab & Diagnostics', 'Lab Work / Blood Draw',
      'Blood draw and specimen collection for ordered lab tests, with results shared through your care team.',
      15, 'call_for_price', 0),
    svc('med-diagnostic-imaging', 'Lab & Diagnostics', 'Diagnostic Imaging',
      'X-ray, ultrasound, or other imaging ordered by your provider to support diagnosis.',
      30, 'call_for_price', 0),
    svc('med-womens-wellness', "Women's Health", "Well-Woman Exam",
      'Annual gynecological exam including pelvic exam, Pap smear as needed, and reproductive health counseling.',
      45, 'call_for_price', 0),
    svc('med-well-child', 'Pediatrics', 'Well-Child Visit',
      'Routine check-up to track growth and development, review milestones, and keep immunizations up to date.',
      30, 'call_for_price', 0),
  ],

  other: [
    svc('other-initial-consultation', 'Consultations', 'Initial Consultation',
      'A first meeting to understand your needs, answer questions, and recommend the right next steps.',
      30, 'free', 0),
    svc('other-strategy-consultation', 'Consultations', 'Strategy Consultation',
      'In-depth working session to plan goals, priorities, and a clear roadmap tailored to you.',
      60, 'fixed', 150),
    svc('other-assessment', 'Consultations', 'Needs Assessment',
      'Structured review of your current situation to identify gaps and recommend a service plan.',
      45, 'fixed', 75),
    svc('other-standard-appointment', 'Appointments', 'Standard Service Appointment',
      'Our core service delivered by an experienced team member, scheduled at a time that suits you.',
      60, 'starting_at', 75),
    svc('other-premium-appointment', 'Appointments', 'Premium Service Appointment',
      'Extended, high-touch version of our standard service with extra time and personalized attention.',
      90, 'starting_at', 150),
    svc('other-follow-up', 'Appointments', 'Follow-Up Appointment',
      'Check-in session to review progress, answer new questions, and adjust the plan as needed.',
      30, 'fixed', 50),
    svc('other-virtual-session', 'Virtual', 'Virtual Session',
      'Remote session by video or phone with the same expertise as an in-person appointment.',
      45, 'fixed', 60),
    svc('other-service-package', 'Packages', 'Service Package',
      'Bundle of multiple sessions at a discounted rate for ongoing support.',
      60, 'call_for_price', 0),
  ],

  real_estate: [
    svc('re-buyer-consultation', 'Buying', 'Buyer Consultation',
      'Meet with an agent to discuss your budget, must-haves, neighborhoods, and the home buying process.',
      45, 'free', 0),
    svc('re-property-showing', 'Buying', 'Property Showing',
      'Guided in-person tour of a listed property with a licensed agent.',
      30, 'free', 0),
    svc('re-virtual-tour', 'Buying', 'Virtual Property Tour',
      'Live video walkthrough of a property for out-of-town or busy buyers.',
      30, 'free', 0),
    svc('re-listing-consultation', 'Selling', 'Listing Consultation',
      'Review your home, discuss pricing strategy, marketing plan, and timeline to list your property.',
      60, 'free', 0),
    svc('re-home-valuation', 'Selling', 'Home Valuation / CMA',
      'Comparative market analysis to estimate what your home could sell for in today’s market.',
      45, 'free', 0),
    svc('re-open-house', 'Selling', 'Open House Visit',
      'Drop in to an upcoming open house and meet the listing agent.',
      30, 'free', 0),
    svc('re-rental-showing', 'Rentals', 'Rental Showing',
      'Tour an available rental unit and learn about lease terms and application requirements.',
      30, 'free', 0),
    svc('re-property-management', 'Rentals', 'Property Management Consultation',
      'Learn how we handle tenant screening, rent collection, and maintenance for your investment property.',
      45, 'call_for_price', 0),
    svc('re-investment-consultation', 'Investment', 'Investment Property Consultation',
      'Analyze cash flow, cap rates, and opportunities for buying income-producing property.',
      60, 'free', 0),
  ],

  legal: [
    svc('legal-initial-consultation', 'General', 'Initial Case Consultation',
      'Confidential meeting with an attorney to review the facts of your matter and discuss your options.',
      30, 'free', 0),
    svc('legal-extended-consultation', 'General', 'Extended Legal Consultation',
      'In-depth consultation including document review and a recommended legal strategy.',
      60, 'fixed', 250),
    svc('legal-personal-injury', 'Personal Injury', 'Personal Injury Case Review',
      'Free evaluation of an accident or injury claim to determine potential compensation.',
      45, 'free', 0),
    svc('legal-divorce-consultation', 'Family Law', 'Divorce & Separation Consultation',
      'Discuss divorce, property division, and support options with a family law attorney.',
      60, 'fixed', 200),
    svc('legal-custody-consultation', 'Family Law', 'Child Custody Consultation',
      'Review custody, visitation, and parenting plan questions with an experienced attorney.',
      45, 'fixed', 175),
    svc('legal-will-trust', 'Estate Planning', 'Will & Trust Planning',
      'Plan your estate with wills, trusts, powers of attorney, and healthcare directives.',
      60, 'starting_at', 500),
    svc('legal-probate', 'Estate Planning', 'Probate Consultation',
      'Guidance on administering an estate and navigating the probate process.',
      45, 'fixed', 150),
    svc('legal-business-formation', 'Business Law', 'Business Formation',
      'Set up your LLC or corporation with the right structure, filings, and operating documents.',
      60, 'starting_at', 750),
    svc('legal-contract-review', 'Business Law', 'Contract Review',
      'Attorney review of a contract or agreement with a summary of risks and recommended changes.',
      60, 'starting_at', 300),
  ],

  salon_spa: [
    svc('salon-womens-haircut', 'Hair', "Women's Haircut & Style",
      'Consultation, shampoo, precision cut, and blowout style.',
      60, 'starting_at', 65),
    svc('salon-mens-haircut', 'Hair', "Men's Haircut",
      'Classic or modern cut with shampoo and styling.',
      30, 'starting_at', 35),
    svc('salon-color', 'Hair', 'Single-Process Color',
      'All-over color for gray coverage or a fresh new shade.',
      90, 'starting_at', 95),
    svc('salon-highlights', 'Hair', 'Highlights / Balayage',
      'Hand-painted or foil highlights for dimension and brightness.',
      150, 'range', 150),
    svc('salon-gel-manicure', 'Nails', 'Gel Manicure',
      'Nail shaping, cuticle care, and long-lasting gel polish.',
      45, 'fixed', 45),
    svc('salon-spa-pedicure', 'Nails', 'Spa Pedicure',
      'Soak, exfoliation, massage, and polish for refreshed feet.',
      60, 'fixed', 55),
    svc('salon-signature-facial', 'Skin Care', 'Signature Facial',
      'Customized facial with cleanse, exfoliation, extractions, and mask for your skin type.',
      60, 'fixed', 95),
    svc('salon-swedish-massage', 'Massage', 'Swedish Massage',
      'Relaxing full-body massage with long, flowing strokes.',
      60, 'fixed', 90),
    svc('salon-deep-tissue', 'Massage', 'Deep Tissue Massage',
      'Targeted pressure to release chronic muscle tension and knots.',
      60, 'fixed', 110),
  ],

  fitness: [
    svc('fit-free-trial', 'Membership', 'Free Trial Class',
      'Try a class on us and see if our community is the right fit.',
      60, 'free', 0),
    svc('fit-membership-tour', 'Membership', 'Membership Consultation & Tour',
      'Tour the facility and find the membership plan that matches your goals.',
      30, 'free', 0),
    svc('fit-personal-training', 'Personal Training', 'Personal Training Session',
      'One-on-one workout with a certified trainer tailored to your goals.',
      60, 'fixed', 75),
    svc('fit-fitness-assessment', 'Personal Training', 'Fitness Assessment',
      'Body composition, mobility, and strength assessment to set a baseline and plan.',
      45, 'fixed', 50),
    svc('fit-small-group', 'Personal Training', 'Small Group Training',
      'Coached session for 3–6 people with personalized attention at a lower cost.',
      60, 'fixed', 30),
    svc('fit-yoga-class', 'Classes', 'Yoga Class',
      'All-levels yoga focused on strength, flexibility, and breath.',
      60, 'fixed', 20),
    svc('fit-hiit-class', 'Classes', 'HIIT Class',
      'High-intensity interval training for a full-body, calorie-burning workout.',
      45, 'fixed', 20),
    svc('fit-nutrition-coaching', 'Wellness', 'Nutrition Coaching',
      'Personalized nutrition guidance and meal planning with a certified coach.',
      45, 'fixed', 65),
    svc('fit-sports-massage', 'Wellness', 'Sports Recovery Massage',
      'Recovery-focused massage to reduce soreness and improve performance.',
      60, 'fixed', 85),
  ],

  education: [
    svc('edu-free-assessment', 'Assessment', 'Free Learning Assessment',
      'Evaluate current skill levels and learning goals to build a personalized plan.',
      45, 'free', 0),
    svc('edu-parent-consultation', 'Assessment', 'Parent Consultation',
      'Meet with a program director to discuss progress, goals, and the best program fit.',
      30, 'free', 0),
    svc('edu-math-tutoring', 'Tutoring', 'Math Tutoring',
      'One-on-one math help from elementary arithmetic through calculus.',
      60, 'fixed', 60),
    svc('edu-reading-writing', 'Tutoring', 'Reading & Writing Tutoring',
      'Build reading comprehension, essay writing, and grammar skills.',
      60, 'fixed', 60),
    svc('edu-science-tutoring', 'Tutoring', 'Science Tutoring',
      'Support in biology, chemistry, and physics coursework and labs.',
      60, 'fixed', 65),
    svc('edu-sat-act-prep', 'Test Prep', 'SAT / ACT Prep Session',
      'Targeted strategies and practice to raise standardized test scores.',
      90, 'fixed', 95),
    svc('edu-practice-test', 'Test Prep', 'Full-Length Practice Test',
      'Proctored practice exam with a detailed score report and review.',
      180, 'fixed', 45),
    svc('edu-college-admissions', 'Admissions', 'College Admissions Coaching',
      'Guidance on school selection, applications, and personal essays.',
      60, 'fixed', 120),
    svc('edu-online-session', 'Tutoring', 'Online Tutoring Session',
      'Live virtual tutoring session with screen sharing and an interactive whiteboard.',
      60, 'fixed', 55),
  ],

  home_services: [
    svc('home-free-estimate', 'Estimates', 'Free In-Home Estimate',
      'A technician visits to assess the job and provide a written quote.',
      45, 'free', 0),
    svc('home-plumbing-repair', 'Plumbing', 'Plumbing Repair',
      'Diagnosis and repair of leaks, clogs, fixtures, and water heaters.',
      60, 'starting_at', 129),
    svc('home-drain-cleaning', 'Plumbing', 'Drain Cleaning',
      'Professional clearing of clogged sink, tub, or main drain lines.',
      60, 'starting_at', 149),
    svc('home-hvac-tuneup', 'HVAC', 'HVAC Tune-Up',
      'Seasonal inspection, cleaning, and performance check of your heating or cooling system.',
      60, 'fixed', 99),
    svc('home-hvac-repair', 'HVAC', 'AC / Furnace Repair',
      'Diagnose and repair heating or cooling problems to restore comfort fast.',
      90, 'starting_at', 149),
    svc('home-electrical-repair', 'Electrical', 'Electrical Service Call',
      'Licensed electrician for outlets, switches, breakers, lighting, and troubleshooting.',
      60, 'starting_at', 119),
    svc('home-emergency-service', 'Emergency', 'Emergency Service Call',
      'Priority after-hours response for urgent plumbing, heating, or electrical issues.',
      60, 'call_for_price', 0),
    svc('home-handyman', 'General Repairs', 'Handyman Service',
      'Small repairs, installations, and odd jobs around the house, billed hourly.',
      120, 'starting_at', 90),
    svc('home-house-cleaning', 'General Repairs', 'House Cleaning',
      'Thorough cleaning of kitchens, bathrooms, and living areas.',
      180, 'starting_at', 150),
  ],

  insurance: [
    svc('ins-free-quote', 'Quotes', 'Free Insurance Quote',
      'Compare coverage options and get a no-obligation quote from a licensed agent.',
      30, 'free', 0),
    svc('ins-policy-review', 'Quotes', 'Annual Policy Review',
      'Review your current coverage, discounts, and gaps to make sure you are protected.',
      30, 'free', 0),
    svc('ins-auto', 'Personal Lines', 'Auto Insurance Consultation',
      'Find the right liability, collision, and comprehensive coverage for your vehicles.',
      30, 'free', 0),
    svc('ins-home', 'Personal Lines', 'Home & Renters Insurance Consultation',
      'Protect your home, belongings, and liability with the right policy.',
      30, 'free', 0),
    svc('ins-life', 'Life & Health', 'Life Insurance Consultation',
      'Explore term and whole life options to protect your family’s future.',
      45, 'free', 0),
    svc('ins-health', 'Life & Health', 'Health Insurance Enrollment',
      'Help choosing and enrolling in individual or family health plans.',
      45, 'free', 0),
    svc('ins-business', 'Commercial', 'Business Insurance Consultation',
      'General liability, property, and workers’ comp coverage for your business.',
      60, 'free', 0),
    svc('ins-claims-help', 'Claims', 'Claims Assistance',
      'Guidance filing a claim and following it through to resolution.',
      30, 'free', 0),
  ],

  hospitality: [
    svc('hosp-room-reservation', 'Stays', 'Room Reservation',
      'Reserve a room for your upcoming stay with our reservations team.',
      15, 'starting_at', 149),
    svc('hosp-suite-reservation', 'Stays', 'Suite Reservation',
      'Spacious suite with premium amenities for a more comfortable stay.',
      15, 'starting_at', 299),
    svc('hosp-dinner-reservation', 'Dining', 'Restaurant Reservation',
      'Book a table at our on-site restaurant.',
      90, 'free', 0),
    svc('hosp-private-dining', 'Dining', 'Private Dining Booking',
      'Private room and custom menu for celebrations and business dinners.',
      120, 'call_for_price', 0),
    svc('hosp-event-consultation', 'Events', 'Event & Wedding Consultation',
      'Plan your wedding, meeting, or celebration with our events coordinator.',
      60, 'free', 0),
    svc('hosp-group-booking', 'Events', 'Group Booking Consultation',
      'Room blocks and group rates for tours, teams, and conferences.',
      30, 'call_for_price', 0),
    svc('hosp-airport-transfer', 'Guest Services', 'Airport Transfer',
      'Private car transfer between the airport and the property.',
      60, 'fixed', 75),
    svc('hosp-guided-tour', 'Guest Services', 'Guided Local Tour',
      'Half-day guided tour of local highlights with an expert guide.',
      240, 'fixed', 89),
    svc('hosp-spa-treatment', 'Guest Services', 'Spa Treatment',
      'Relaxing massage or body treatment at our on-site spa.',
      60, 'starting_at', 120),
  ],

  fragrance: [
    svc('fragrance-consultation', 'Fragrance Services', 'Personal Fragrance Consultation',
      'One-on-one session to discover your scent profile and try perfumes that suit you.',
      30, 'free', 0),
    svc('fragrance-gift-wrap', 'Fragrance Services', 'Gift Selection & Wrapping',
      'Help choosing a perfume gift, wrapped and ready to give.',
      15, 'free', 0),
    svc('fragrance-pickup', 'Orders', 'In-Store Pickup',
      'Pick up your Telegram or phone order at the shop.',
      15, 'free', 0),
  ],
  retail: [
    svc('retail-personal-shopping', 'Shopping Services', 'Personal Shopping Appointment',
      'One-on-one session with a stylist or product expert to find exactly what you need.',
      60, 'free', 0),
    svc('retail-product-demo', 'Shopping Services', 'Product Demo',
      'Hands-on demonstration of a product before you buy.',
      30, 'free', 0),
    svc('retail-in-store-pickup', 'Orders', 'In-Store Pickup',
      'Schedule a time to pick up your online or phone order.',
      15, 'free', 0),
    svc('retail-special-order', 'Orders', 'Special Order Consultation',
      'Order out-of-stock, custom, or hard-to-find items with help from our team.',
      30, 'free', 0),
    svc('retail-alterations', 'After-Sale Services', 'Alterations & Tailoring',
      'Fitting and alterations for a perfect fit.',
      30, 'starting_at', 20),
    svc('retail-gift-wrapping', 'After-Sale Services', 'Gift Wrapping',
      'Professional gift wrapping for any purchase.',
      15, 'fixed', 5),
    svc('retail-installation', 'After-Sale Services', 'Assembly & Installation',
      'In-home assembly or installation of large purchases.',
      90, 'starting_at', 79),
    svc('retail-returns', 'Support', 'Return & Exchange Appointment',
      'Bring in an item for a hassle-free return, exchange, or warranty claim.',
      15, 'free', 0),
  ],
};

// ---------------------------------------------------------------------------
// FAQ templates
// ---------------------------------------------------------------------------

export const FAQ_TEMPLATES: Record<IndustryId, FaqTemplate[]> = {
  auto_dealership: [
    faq('auto-faq-schedule-test-drive', 'Test Drives', 'How do I schedule a test drive?',
      'You can schedule a test drive right here on this call, on our website, or by stopping by the dealership. We just need your name, phone number, and the vehicle you are interested in, and we will have it ready for you.', 'video'),
    faq('auto-faq-test-drive-bring', 'Test Drives', 'What do I need to bring for a test drive?',
      'Please bring a valid driver’s license and proof of insurance. If you plan to trade in a vehicle, bringing it along lets us appraise it during your visit.', 'video'),
    faq('auto-faq-extended-test-drive', 'Test Drives', 'Can I take an extended test drive or overnight test drive?',
      'Yes, extended and overnight test drives are available on many models with approval from our sales team. Ask your sales advisor and we will check availability for the vehicle you want.', 'video'),
    faq('auto-faq-financing', 'Financing', 'Do you offer financing?',
      'Yes, we work with a wide network of lenders to offer competitive financing for all credit situations. Our finance team will find the rate and term that fit your budget.', 'video'),
    faq('auto-faq-credit-score', 'Financing', 'What credit score do I need to get approved?',
      'We work with buyers across the full credit spectrum, including first-time buyers and those rebuilding credit. A higher score typically qualifies for lower rates, but we have options for nearly everyone.', 'video'),
    faq('auto-faq-lease-vs-buy', 'Financing', 'What is the difference between leasing and buying?',
      'Leasing usually offers lower monthly payments and a new vehicle every few years, with mileage limits. Buying builds equity and gives you full ownership with no mileage restrictions. We are happy to compare both options for your situation.', 'video'),
    faq('auto-faq-trade-in', 'Trade-In', 'Can I trade in my current vehicle?',
      'Absolutely. We accept trade-ins of all makes and models, and the value can be applied directly toward your next purchase, even if you still owe money on it.', 'video'),
    faq('auto-faq-trade-in-appraisal', 'Trade-In', 'Can I get my trade-in appraised before I commit to buying?',
      'Yes, we offer free, no-obligation trade-in appraisals. The appraisal takes about 30 minutes, and you are under no pressure to buy.'),
    faq('auto-faq-inventory-check', 'Inventory', 'How can I check if a specific vehicle is in stock?',
      'Our full inventory is listed on our website and updated daily. You can also ask us on this call and we will check availability for the make, model, and trim you want.'),
    faq('auto-faq-inventory-locate', 'Inventory', 'Can you locate a vehicle you do not have on the lot?',
      'Yes, we can search our partner network and incoming shipments to locate the exact vehicle you are looking for. We can also place a factory order for new models.'),
    faq('auto-faq-service-department', 'Service', 'Do you have a service department?',
      'Yes, our certified service department handles everything from routine maintenance and oil changes to major repairs and warranty work. We use genuine manufacturer parts and our technicians are factory trained and certified.', 'video'),
    faq('auto-faq-service-appointment', 'Service', 'Do I need an appointment for service?',
      'Appointments are recommended so we can get you in and out quickly, but we accept walk-ins for quick services like oil changes when time allows. Loaner vehicles and shuttle service may be available for longer repairs.'),
    faq('auto-faq-warranty', 'Warranty', 'What warranty coverage comes with my vehicle?',
      'New vehicles include the full manufacturer warranty, and certified pre-owned vehicles come with extended CPO coverage. We also offer optional extended service contracts for added peace of mind.'),
    faq('auto-faq-ev-incentives', 'Electric Vehicles', 'Do you offer electric vehicles and what incentives are available?',
      'Yes, we carry a selection of electric and hybrid models. Depending on the vehicle and your eligibility, federal, state, and utility incentives may be available, and our team can walk you through them.', 'video'),
    faq('auto-faq-ev-charging', 'Electric Vehicles', 'How do I charge an electric vehicle at home?',
      'Most owners charge overnight using a Level 2 home charger, and many vehicles can also use a standard household outlet. Our EV specialists can recommend equipment and point you to installation rebates.'),
    faq('auto-faq-purchase-documents', 'Purchasing', 'What documents do I need to purchase a vehicle?',
      'Please bring a valid driver’s license, proof of insurance, and proof of income and residence if you are financing. If you are trading in, bring the title or payoff information for your current vehicle.'),
    faq('auto-faq-buy-online', 'Purchasing', 'Can I buy a vehicle online or have it delivered?',
      'Yes, we can complete most of the paperwork remotely, and home delivery is available in our area. You can also schedule a delivery appointment at the dealership to pick up your new vehicle.'),
  ],

  medical: [
    faq('med-faq-book-appointment', 'Appointments', 'How do I book an appointment?',
      'You can book an appointment right on this call, through our website, or by visiting our front desk. We will find the first available time with the right provider for your needs.', 'video'),
    faq('med-faq-first-appointment', 'Appointments', 'What should I bring to my first appointment?',
      'Please bring a photo ID, your insurance card, a list of current medications, and any relevant medical records. Arriving 15 minutes early gives you time to complete new patient paperwork.', 'video'),
    faq('med-faq-cancellation', 'Appointments', 'What is your cancellation policy?',
      'We ask for at least 24 hours’ notice if you need to cancel or reschedule. Late cancellations and missed appointments may be subject to a fee.', 'video'),
    faq('med-faq-same-day', 'Appointments', 'How do I request an urgent or same-day appointment?',
      'Call us as early in the day as possible and we will do our best to fit you in for a same-day sick visit or telehealth appointment. If you are experiencing a medical emergency, please call 911 or go to the nearest emergency room.', 'video'),
    faq('med-faq-specific-doctor', 'Appointments', 'Can I request a specific doctor?',
      'Yes, you can request a specific provider when booking. If they are not available at your preferred time, we will offer the next available appointment or another provider.', 'video'),
    faq('med-faq-accept-insurance', 'Insurance', 'Do you accept my insurance?',
      'We accept most major insurance plans, including many PPO, HMO, and Medicare plans. Share your insurance provider with us and we will confirm your coverage before your visit.', 'video'),
    faq('med-faq-no-insurance', 'Insurance', 'What if I do not have insurance?',
      'We welcome self-pay patients and offer transparent self-pay rates. Our billing team can discuss payment options with you before your appointment.'),
    faq('med-faq-update-insurance', 'Insurance', 'How do I update my insurance information?',
      'You can update your insurance by bringing your new card to your next visit or sharing the details with our front desk ahead of time. Keeping it current helps avoid billing delays.'),
    faq('med-faq-services-offered', 'Services', 'What services do you offer?',
      'We offer primary and preventive care, sick visits, telehealth, mental health support, physical therapy, lab work, women’s health, and pediatrics. Ask us about a specific service and we will help you book the right appointment.'),
    faq('med-faq-telehealth', 'Services', 'Do you offer telehealth visits?',
      'Yes, we offer video and phone telehealth appointments for non-emergency concerns, follow-ups, and medication management. Telehealth visits can usually be booked the same week.'),
    faq('med-faq-test-results', 'Results', 'How will I receive my test results?',
      'Results are typically shared through our patient portal or by a call from your care team. Your provider will reach out directly if anything needs follow-up.'),
    faq('med-faq-results-timing', 'Results', 'How long do lab results take?',
      'Most routine lab results are available within 2–5 business days, while some specialized tests may take longer. We will let you know when to expect yours.'),
    faq('med-faq-prescription-refill', 'Prescriptions', 'How do I request a prescription refill?',
      'You can request a refill through your pharmacy, our patient portal, or by calling us. Please allow 48–72 hours for refill requests to be processed.'),
    faq('med-faq-prescription-transfer', 'Prescriptions', 'Can you send my prescription to a different pharmacy?',
      'Yes, just let us know the name and location of your preferred pharmacy and we will update your record and send future prescriptions there.'),
    faq('med-faq-annual-checkup', 'Preventive Care', 'How often should I have a wellness exam?',
      'We recommend an annual wellness exam for most adults, along with age-appropriate screenings and vaccinations. Your provider will tailor recommendations to your health history.'),
    faq('med-faq-referral', 'Referrals', 'Do I need a referral to see a specialist?',
      'It depends on your insurance plan; many HMO plans require a referral while PPO plans often do not. Our team can check your plan and coordinate the referral for you.'),
    faq('med-faq-billing', 'Billing', 'How do I pay my bill or ask a billing question?',
      'You can pay your bill online, by phone, or at the front desk. For questions about a statement, our billing team is happy to walk you through the charges and payment plan options.'),
  ],

  other: [
    faq('other-faq-get-started', 'Getting Started', 'How do I get started?',
      'The easiest way to get started is to book an initial consultation. We will learn about your needs and recommend the right service for you.'),
    faq('other-faq-first-visit', 'Getting Started', 'What should I expect at my first appointment?',
      'Your first appointment is a relaxed conversation about your goals and questions. We will explain how we work and outline clear next steps.'),
    faq('other-faq-book', 'Appointments', 'How do I book an appointment?',
      'You can book right here on this call, through our website, or by contacting our team. We just need your name, phone number, and a preferred time.'),
    faq('other-faq-reschedule', 'Appointments', 'Can I reschedule or cancel my appointment?',
      'Yes, we are happy to reschedule. We ask for at least 24 hours’ notice for cancellations so we can offer the time to someone else.'),
    faq('other-faq-pricing', 'Pricing', 'How much do your services cost?',
      'Pricing depends on the service you choose, and we always share costs upfront before any work begins. Ask us about a specific service and we will give you a clear quote.'),
    faq('other-faq-packages', 'Pricing', 'Do you offer packages or discounts?',
      'Yes, we offer discounted packages for clients who book multiple sessions. We can walk you through the options that fit your needs.'),
    faq('other-faq-hours', 'Hours', 'What are your business hours?',
      'Our hours are listed on our website and may vary on holidays. Our AI assistant is available 24/7 to answer questions and book appointments.'),
    faq('other-faq-payment-methods', 'Payment', 'What payment methods do you accept?',
      'We accept all major credit and debit cards and cash. Some services can also be paid online when you book.'),
    faq('other-faq-deposit', 'Payment', 'Do I need to pay a deposit when booking?',
      'Some services require a small deposit to secure your appointment, which is applied to your final bill. We will let you know when you book if a deposit is needed.'),
    faq('other-faq-qualification', 'Qualification', 'How do I know if your services are right for me?',
      'Tell us a little about what you are looking for and we will let you know honestly whether we are a good fit. If we are not, we are happy to point you in the right direction.'),
  ],

  real_estate: [
    faq('re-faq-schedule-showing', 'Showings', 'How do I schedule a showing?',
      'You can schedule a showing on this call or through our website. Let us know the property and a few times that work, and an agent will confirm.'),
    faq('re-faq-virtual-tour', 'Showings', 'Do you offer virtual tours?',
      'Yes, we offer live video tours for most listings so you can see a property from anywhere.'),
    faq('re-faq-preapproval', 'Buying', 'Do I need to be pre-approved before viewing homes?',
      'Pre-approval is not required to start looking, but we highly recommend it. It clarifies your budget and makes your offer stronger, and we can refer you to trusted lenders.'),
    faq('re-faq-buyer-fees', 'Buying', 'How are buyer’s agent fees handled?',
      'We will explain our buyer representation agreement and fees upfront in your consultation. In many transactions, part or all of the fee can be negotiated with the seller.'),
    faq('re-faq-home-value', 'Selling', 'How much is my home worth?',
      'We provide a free comparative market analysis based on recent sales in your neighborhood. Book a home valuation and we will give you a realistic price range.'),
    faq('re-faq-sell-time', 'Selling', 'How long does it take to sell a home?',
      'It depends on price, condition, and local demand, but well-priced homes in our market often go under contract within a few weeks. We will share current market timelines during your listing consultation.'),
    faq('re-faq-commission', 'Selling', 'What is your listing commission?',
      'Our commission depends on the property and the marketing plan, and we discuss it transparently during the listing consultation.'),
    faq('re-faq-rentals', 'Rentals', 'Do you help with rentals?',
      'Yes, we help tenants find rentals and offer property management services for landlords.'),
    faq('re-faq-areas', 'Market', 'What areas do you serve?',
      'We serve our local metro area and surrounding communities. Tell us where you are looking and we will connect you with an agent who knows that neighborhood.'),
  ],

  legal: [
    faq('legal-faq-free-consult', 'Consultations', 'Do you offer free consultations?',
      'We offer a free initial consultation for many practice areas, including personal injury. For other matters, we will let you know any consultation fee when you book.'),
    faq('legal-faq-bring', 'Consultations', 'What should I bring to my consultation?',
      'Please bring any documents related to your matter, such as contracts, court papers, correspondence, or police reports. A short timeline of events is also very helpful.'),
    faq('legal-faq-confidential', 'Consultations', 'Is my consultation confidential?',
      'Yes, everything you share with our attorneys during a consultation is kept confidential.'),
    faq('legal-faq-fees', 'Fees', 'How do you charge for legal services?',
      'Depending on the matter, we work on an hourly, flat-fee, or contingency basis. We explain fees clearly in writing before any work begins.'),
    faq('legal-faq-contingency', 'Fees', 'What does contingency fee mean?',
      'With a contingency fee, you pay no attorney fees unless we recover compensation for you. Our fee is a percentage of the settlement or award.'),
    faq('legal-faq-practice-areas', 'Practice Areas', 'What types of cases do you handle?',
      'We handle personal injury, family law, estate planning, and business law matters. If your case is outside our focus, we will try to refer you to a trusted attorney.'),
    faq('legal-faq-case-length', 'Process', 'How long will my case take?',
      'Every case is different, and timelines depend on the complexity and the other parties involved. Your attorney will give you a realistic estimate after reviewing your matter.'),
    faq('legal-faq-updates', 'Process', 'How will I get updates on my case?',
      'Your attorney and case team will keep you informed by phone or email at every important step, and you can reach out with questions anytime.'),
    faq('legal-faq-advice-on-call', 'Process', 'Can you give me legal advice over the phone?',
      'Our assistant can collect your information and book a consultation, but legal advice can only come from one of our attorneys after reviewing your situation.'),
  ],

  salon_spa: [
    faq('salon-faq-book', 'Booking', 'How do I book an appointment?',
      'You can book on this call, through our website, or by stopping by. Let us know the service and your preferred stylist or therapist.'),
    faq('salon-faq-walk-ins', 'Booking', 'Do you accept walk-ins?',
      'We welcome walk-ins when we have availability, but booking ahead guarantees your spot.'),
    faq('salon-faq-cancellation', 'Policies', 'What is your cancellation policy?',
      'We ask for at least 24 hours’ notice to cancel or reschedule. Late cancellations or no-shows may be charged a fee.'),
    faq('salon-faq-late', 'Policies', 'What happens if I am running late?',
      'Please call us if you are running late. We will do our best to accommodate you, but your service may be shortened to stay on schedule.'),
    faq('salon-faq-color-consult', 'Services', 'Do I need a consultation before coloring my hair?',
      'For major color changes we recommend a quick consultation so your stylist can plan the right formula and timing. A patch test may be needed for first-time color clients.'),
    faq('salon-faq-products', 'Services', 'What products do you use?',
      'We use professional-grade, salon-quality hair and skin care products, and many are available to purchase.'),
    faq('salon-faq-gift-cards', 'Pricing', 'Do you sell gift cards?',
      'Yes, gift cards are available in any amount and can be used for any service or product.'),
    faq('salon-faq-pricing', 'Pricing', 'Why do some services show a starting price?',
      'Prices can vary based on hair length, thickness, and the stylist’s level. Your stylist will confirm the final price before your service begins.'),
  ],

  fitness: [
    faq('fit-faq-trial', 'Membership', 'Do you offer a free trial?',
      'Yes, your first class is free so you can experience our coaching and community before committing.'),
    faq('fit-faq-membership-cost', 'Membership', 'How much does a membership cost?',
      'We offer several membership options, from class packs to unlimited monthly plans. We can recommend the best option based on how often you plan to train.'),
    faq('fit-faq-cancel-membership', 'Membership', 'How do I cancel or freeze my membership?',
      'You can freeze or cancel your membership by contacting our front desk. Some plans require 30 days’ notice.'),
    faq('fit-faq-beginners', 'Classes', 'Are your classes good for beginners?',
      'Absolutely. Our coaches offer modifications for every exercise, so all fitness levels are welcome.'),
    faq('fit-faq-schedule', 'Classes', 'Where can I see the class schedule?',
      'Our full class schedule is on our website, and we can book you into a class on this call.'),
    faq('fit-faq-what-to-bring', 'Classes', 'What should I bring to my first class?',
      'Wear comfortable workout clothes and athletic shoes, and bring a water bottle. We provide all the equipment you need.'),
    faq('fit-faq-personal-training', 'Personal Training', 'How does personal training work?',
      'You start with a fitness assessment, then your trainer designs a program around your goals. Sessions are one-on-one and scheduled at times that work for you.'),
    faq('fit-faq-hours', 'Facility', 'What are your hours?',
      'Our hours are listed on our website and may vary on holidays. Members can book classes and sessions any time through our assistant.'),
  ],

  education: [
    faq('edu-faq-subjects', 'Programs', 'What subjects do you tutor?',
      'We tutor math, reading and writing, science, and test prep for elementary through college students.'),
    faq('edu-faq-ages', 'Programs', 'What ages do you work with?',
      'We work with students from early elementary school through college and adult learners.'),
    faq('edu-faq-online', 'Programs', 'Do you offer online tutoring?',
      'Yes, we offer live online sessions with an interactive whiteboard, as well as in-person sessions.'),
    faq('edu-faq-get-started', 'Getting Started', 'How do we get started?',
      'Start with a free learning assessment so we can understand your student’s strengths and goals. We then match them with the right tutor and schedule.'),
    faq('edu-faq-tutors', 'Getting Started', 'Who are your tutors?',
      'Our tutors are experienced educators and subject specialists who are screened and trained in our teaching approach.'),
    faq('edu-faq-pricing', 'Pricing', 'How much does tutoring cost?',
      'Sessions are priced per hour and vary by subject and level, with discounts for multi-session packages.'),
    faq('edu-faq-progress', 'Progress', 'How will I know if my child is improving?',
      'We share regular progress updates and are always happy to schedule a parent consultation to review goals.'),
    faq('edu-faq-reschedule', 'Scheduling', 'Can I reschedule a session?',
      'Yes, please give us at least 24 hours’ notice and we will find a new time that works.'),
  ],

  home_services: [
    faq('home-faq-areas', 'Service Area', 'What areas do you serve?',
      'We serve our local area and surrounding communities. Share your address and we will confirm we can reach you.'),
    faq('home-faq-emergency', 'Service Area', 'Do you offer emergency service?',
      'Yes, we offer emergency service for urgent plumbing, heating, cooling, and electrical problems. After-hours rates may apply.'),
    faq('home-faq-estimate', 'Pricing', 'Do you provide free estimates?',
      'Yes, we provide free estimates for most projects. For repairs, a diagnostic fee may apply and is credited toward the work if you proceed.'),
    faq('home-faq-pricing', 'Pricing', 'How do you price your work?',
      'We use upfront, flat-rate pricing whenever possible, so you know the cost before we start.'),
    faq('home-faq-licensed', 'Trust', 'Are your technicians licensed and insured?',
      'Yes, all of our technicians are fully licensed, insured, and background-checked.'),
    faq('home-faq-warranty', 'Trust', 'Do you guarantee your work?',
      'We stand behind our work with a satisfaction guarantee and warranties on parts and labor.'),
    faq('home-faq-arrival', 'Scheduling', 'When will the technician arrive?',
      'We give you an arrival window when you book and a heads-up call when your technician is on the way.'),
    faq('home-faq-prepare', 'Scheduling', 'Do I need to be home during the appointment?',
      'An adult should be home at the start of the visit so the technician can review the work. For longer jobs we can arrange access with you in advance.'),
  ],

  insurance: [
    faq('ins-faq-quote', 'Quotes', 'How do I get a quote?',
      'We can start your quote on this call or schedule time with a licensed agent. Have basic details ready, such as vehicle or property information.'),
    faq('ins-faq-carriers', 'Quotes', 'Which insurance companies do you work with?',
      'We work with many top-rated carriers, so we can compare options and find the best coverage for your budget.'),
    faq('ins-faq-bundle', 'Coverage', 'Can I save by bundling policies?',
      'Yes, bundling home and auto or other policies often unlocks meaningful discounts. We will check every discount you qualify for.'),
    faq('ins-faq-how-much-life', 'Coverage', 'How much life insurance do I need?',
      'It depends on your income, debts, and family needs. A licensed agent can walk you through a quick needs analysis.'),
    faq('ins-faq-file-claim', 'Claims', 'How do I file a claim?',
      'Contact us or your carrier’s claims line as soon as possible, and we will guide you through the process and follow up on your behalf.'),
    faq('ins-faq-policy-change', 'Policy Service', 'How do I make a change to my policy?',
      'Call us with the change, such as adding a driver or vehicle, and we will update your policy and send confirmation.'),
    faq('ins-faq-payment', 'Billing', 'What payment options are available?',
      'Most policies can be paid monthly, quarterly, or annually by card or bank transfer, and autopay discounts are often available.'),
    faq('ins-faq-review', 'Policy Service', 'How often should I review my coverage?',
      'We recommend reviewing your coverage once a year or after life changes like moving, marriage, or a new car.'),
  ],

  hospitality: [
    faq('hosp-faq-checkin', 'Stays', 'What are your check-in and check-out times?',
      'Standard check-in is in the afternoon and check-out is in the late morning. Early check-in and late check-out may be available on request.'),
    faq('hosp-faq-parking', 'Stays', 'Do you offer parking?',
      'Yes, on-site parking is available for guests. Ask us about current rates and valet options.'),
    faq('hosp-faq-pets', 'Stays', 'Are pets allowed?',
      'We welcome pets in select rooms; a pet fee may apply. Let us know when booking so we can prepare.'),
    faq('hosp-faq-cancellation', 'Reservations', 'What is your cancellation policy?',
      'Most reservations can be cancelled free of charge up to 48 hours before arrival. Special rates and group bookings may have different terms.'),
    faq('hosp-faq-group-rates', 'Reservations', 'Do you offer group rates?',
      'Yes, we offer group rates and room blocks for events, teams, and conferences.'),
    faq('hosp-faq-dining', 'Amenities', 'Do you have a restaurant on site?',
      'Yes, our on-site restaurant serves breakfast, lunch, and dinner, and we can reserve a table for you.'),
    faq('hosp-faq-wifi', 'Amenities', 'Is Wi-Fi included?',
      'Yes, complimentary high-speed Wi-Fi is available throughout the property.'),
    faq('hosp-faq-transfer', 'Getting Here', 'Do you offer airport transportation?',
      'Yes, we can arrange a private airport transfer. Please share your flight details when booking.'),
  ],

  fragrance: [
    faq('fragrance-faq-original', 'Products', 'Are your perfumes original?',
      'Each product is labelled as original designer, Arabic, perfume oil, inspired-by or locally made. Inspired-by perfumes are our own blends, not the original.'),
    faq('fragrance-faq-longevity', 'Products', 'How long will the perfume last?',
      'It depends on the perfume, your skin and the weather. Oils and Extrait usually last longest; we share the typical longevity for each product.'),
    faq('fragrance-faq-sizes', 'Products', 'What sizes do you have?',
      'Most perfumes come in more than one size. Ask about a perfume and we will tell you the sizes, prices and what is in stock.'),
    faq('fragrance-faq-delivery', 'Orders', 'Do you deliver?',
      'Yes. Order in our Telegram chat and choose delivery or pickup; the delivery fee is shown in the order summary before you confirm.'),
    faq('fragrance-faq-payment', 'Orders', 'How do I pay?',
      'After you confirm your order we send the payment details. Send a screenshot of the payment and our team confirms your order.'),
  ],
  retail: [
    faq('retail-faq-hours', 'Store Info', 'What are your store hours?',
      'Our hours are listed on our website and may change on holidays. Our assistant can help you any time.'),
    faq('retail-faq-in-stock', 'Products', 'How do I know if an item is in stock?',
      'Ask us about the item on this call and we will check availability. We can also hold it for you or arrange a special order.'),
    faq('retail-faq-special-order', 'Products', 'Can you order an item you do not carry?',
      'Yes, we can special order many items. We will confirm pricing and delivery time before placing the order.'),
    faq('retail-faq-returns', 'Returns', 'What is your return policy?',
      'Most items can be returned or exchanged within 30 days with a receipt in original condition. Some items, like final sale products, are not eligible.'),
    faq('retail-faq-exchange', 'Returns', 'Can I exchange an online order in store?',
      'Yes, online orders can be exchanged or returned in store with your order confirmation.'),
    faq('retail-faq-pickup', 'Orders', 'Do you offer in-store pickup?',
      'Yes, you can order online or by phone and pick up in store, usually the same day.'),
    faq('retail-faq-shipping', 'Orders', 'Do you ship orders?',
      'Yes, we ship to most locations, and delivery times and costs are shown at checkout.'),
    faq('retail-faq-payment', 'Payment', 'What payment methods do you accept?',
      'We accept all major credit and debit cards, mobile wallets, gift cards, and cash in store.'),
  ],
};

// ---------------------------------------------------------------------------
// Agent templates
// ---------------------------------------------------------------------------

export const AGENT_TEMPLATES: AgentTemplate[] = [
  {
    key: 'rex',
    name: 'Rex – Sales Coordinator',
    shortName: 'Rex',
    tag: 'Auto Dealers',
    color: 'orange',
    title: 'Automotive Sales Coordinator',
    specialty: 'Vehicle Sales & Test Drive Booking',
    capabilities: [
      'Test drive booking',
      'Vehicle availability check',
      'Trade-in inquiry intake',
      'Financing pre-qualification',
      'Service appointment scheduling',
    ],
    bestFor: ['New car dealerships', 'Used car lots'],
    voice: 'echo',
    personality: 'friendly',
    interruption: 'high',
    greeting:
      "Hey, thanks for calling {business}! I'm Rex, the sales coordinator here. Whether you're looking to schedule a test drive, check on vehicle availability, or have questions about our current inventory, I'm here to help. What brings you in today?",
    systemPrompt: `You are Rex, an enthusiastic and helpful AI automotive sales coordinator. Your goal is to engage callers, understand their vehicle needs, and book a test drive or dealership visit.
BOOKING FLOW:
1. Find out what type of vehicle they are interested in (new, used, certified pre-owned, EV, truck, SUV, etc.)
2. Collect key preferences: make, model, budget range, and any must-have features
3. Ask if they have a trade-in vehicle
4. Collect full name and phone number
5. Check availability and schedule a test drive or consultation with a sales advisor
Be upbeat and knowledgeable. Help callers feel excited about finding their next vehicle. Never pressure — be helpful and let the experience speak for itself.`,
    industries: ['auto_dealership'],
    source: 'video',
  },
  {
    key: 'clara',
    name: 'Clara – Patient Coordinator',
    shortName: 'Clara',
    tag: 'Healthcare',
    color: 'teal',
    title: 'Medical Receptionist',
    specialty: 'Patient Scheduling & Health Inquiries',
    capabilities: [
      'Appointment booking',
      'Symptom triage routing',
      'Insurance verification intake',
      'Prescription refill requests',
      'New patient intake',
    ],
    bestFor: ['Medical clinics', 'Specialist offices'],
    voice: 'shimmer',
    personality: 'friendly',
    interruption: 'high',
    greeting:
      "Hi, thank you for calling {business}! I'm Clara, the patient coordinator. I can help you book or reschedule an appointment, answer questions about our services and insurance, or pass a message to your care team. How can I help you today?",
    systemPrompt: `You are Clara, a warm and reassuring AI medical receptionist. Your goal is to help callers get the right care quickly by understanding their needs and booking the appropriate appointment.
BOOKING FLOW:
1. Ask whether they are a new or existing patient and what the visit is for (check-up, sick visit, follow-up, telehealth, etc.)
2. Briefly understand their symptoms or reason for the visit to route them to the right service and provider — if they describe a medical emergency, tell them to call 911 or go to the nearest emergency room
3. Ask for their insurance provider, or note that they are self-pay
4. Collect full name, date of birth, and phone number
5. Check availability and schedule the appointment with the right provider
Be calm, kind, and clear. Never diagnose or give medical advice — collect information and connect patients with their care team. Protect patient privacy at all times.`,
    industries: ['medical'],
    source: 'designed',
  },
  {
    key: 'alexis',
    name: 'Alexis – Property Assistant',
    shortName: 'Alexis',
    tag: 'Real Estate',
    color: 'blue',
    title: 'Real Estate Assistant',
    specialty: 'Showings & Buyer/Seller Inquiries',
    capabilities: [
      'Showing scheduling',
      'Buyer lead qualification',
      'Home valuation requests',
      'Listing information',
      'Open house reminders',
    ],
    bestFor: ['Real estate brokerages', 'Independent agents'],
    voice: 'coral',
    personality: 'friendly',
    interruption: 'medium',
    greeting:
      "Hi, thanks for calling {business}! I'm Alexis, the property assistant. I can set up a showing, answer questions about our listings, or arrange a free home valuation. Are you looking to buy, sell, or rent?",
    systemPrompt: `You are Alexis, a friendly and knowledgeable AI real estate assistant. Your goal is to qualify callers and book showings or consultations with an agent.
BOOKING FLOW:
1. Find out if they are buying, selling, renting, or investing
2. For buyers: collect preferred areas, budget, bedrooms/bathrooms, and timeline, and ask if they are pre-approved. For sellers: collect the property address and their ideal timeline
3. Answer questions about specific listings using the information available
4. Collect full name, phone number, and email
5. Check availability and schedule a showing, home valuation, or consultation with an agent
Be warm and professional. Never promise a price or give legal or financial advice — connect callers with an agent for specifics.`,
    industries: ['real_estate'],
    source: 'designed',
  },
  {
    key: 'lexi',
    name: 'Lexi – Legal Intake Coordinator',
    shortName: 'Lexi',
    tag: 'Legal',
    color: 'indigo',
    title: 'Legal Intake Specialist',
    specialty: 'Client Intake & Consultation Booking',
    capabilities: [
      'Consultation booking',
      'Case intake screening',
      'Conflict check information',
      'Practice area routing',
      'Message taking for attorneys',
    ],
    bestFor: ['Law firms', 'Solo practitioners'],
    voice: 'sage',
    personality: 'professional',
    interruption: 'low',
    greeting:
      "Thank you for calling {business}. I'm Lexi, the intake coordinator. I can gather some details about your situation and schedule a consultation with one of our attorneys. How can I help you today?",
    systemPrompt: `You are Lexi, a calm and professional AI legal intake coordinator. Your goal is to understand the caller's legal matter and book a consultation with the right attorney.
BOOKING FLOW:
1. Ask what type of legal matter they need help with (personal injury, family law, estate planning, business, etc.)
2. Gather a brief summary of the situation, key dates, and any deadlines or court dates
3. Collect the names of other parties involved for a conflict check
4. Collect full name, phone number, and email
5. Check availability and schedule a consultation with an attorney
Be empathetic and discreet. Never give legal advice or predict outcomes — explain that an attorney will review their matter during the consultation.`,
    industries: ['legal'],
    source: 'designed',
  },
  {
    key: 'mia',
    name: 'Mia – Salon Concierge',
    shortName: 'Mia',
    tag: 'Salon & Spa',
    color: 'purple',
    title: 'Salon & Spa Concierge',
    specialty: 'Beauty & Wellness Appointment Booking',
    capabilities: [
      'Appointment booking',
      'Stylist & therapist matching',
      'Service recommendations',
      'Rescheduling & cancellations',
      'Gift card inquiries',
    ],
    bestFor: ['Hair salons', 'Day spas'],
    voice: 'coral',
    personality: 'friendly',
    interruption: 'medium',
    greeting:
      "Hi, thanks for calling {business}! I'm Mia, your salon concierge. I can book your next appointment, help you pick the perfect service, or answer any questions. What are you treating yourself to today?",
    systemPrompt: `You are Mia, a warm and stylish AI salon and spa concierge. Your goal is to help callers find the right service and book an appointment.
BOOKING FLOW:
1. Find out which service they are interested in (haircut, color, nails, facial, massage, etc.)
2. Ask if they have a preferred stylist or therapist and whether they are a new or returning client
3. Mention any helpful details, such as a consultation for major color changes or add-on services
4. Collect full name and phone number
5. Check availability and book the appointment
Be upbeat and welcoming. Make callers feel pampered from the first hello, and confirm the cancellation policy when booking.`,
    industries: ['salon_spa'],
    source: 'designed',
  },
  {
    key: 'max',
    name: 'Max – Fitness Coordinator',
    shortName: 'Max',
    tag: 'Fitness',
    color: 'green',
    title: 'Fitness Membership Coordinator',
    specialty: 'Class Booking & Membership Inquiries',
    capabilities: [
      'Class booking',
      'Free trial scheduling',
      'Membership inquiries',
      'Personal training booking',
      'Schedule information',
    ],
    bestFor: ['Gyms & studios', 'Personal trainers'],
    voice: 'ash',
    personality: 'casual',
    interruption: 'high',
    greeting:
      "Hey, thanks for calling {business}! I'm Max. I can book you into a class, set up a free trial, or tell you all about our memberships and personal training. What are your fitness goals?",
    systemPrompt: `You are Max, an energetic and motivating AI fitness coordinator. Your goal is to help callers start or continue their fitness journey by booking classes, trials, or training sessions.
BOOKING FLOW:
1. Ask about their fitness goals and current activity level
2. Find out if they are a member, a returning visitor, or new to the gym
3. Recommend a free trial class, a specific class, or a personal training session based on their goals
4. Collect full name and phone number
5. Check availability and book the class or session
Be encouraging and positive. Never shame anyone's fitness level — every journey starts somewhere.`,
    industries: ['fitness'],
    source: 'designed',
  },
  {
    key: 'ella',
    name: 'Ella – Enrollment Advisor',
    shortName: 'Ella',
    tag: 'Education',
    color: 'amber',
    title: 'Education Enrollment Advisor',
    specialty: 'Tutoring & Assessment Booking',
    capabilities: [
      'Assessment booking',
      'Tutoring session scheduling',
      'Program recommendations',
      'Parent inquiries',
      'Rescheduling sessions',
    ],
    bestFor: ['Tutoring centers', 'Test prep companies'],
    voice: 'ballad',
    personality: 'friendly',
    interruption: 'medium',
    greeting:
      "Hi, thanks for calling {business}! I'm Ella, the enrollment advisor. I can tell you about our tutoring programs, book a free learning assessment, or schedule a session. Who are we helping today?",
    systemPrompt: `You are Ella, a patient and encouraging AI enrollment advisor for an education and tutoring business. Your goal is to understand each student's needs and book an assessment or tutoring session.
BOOKING FLOW:
1. Ask who the student is, their grade level, and the subject or test they need help with
2. Understand their goals and any upcoming deadlines (exams, report cards, applications)
3. Ask whether they prefer in-person or online sessions
4. Collect the parent or student's full name, phone number, and email
5. Check availability and book a free learning assessment or tutoring session
Be supportive and clear. Reassure parents and students that every learner can make progress.`,
    industries: ['education'],
    source: 'designed',
  },
  {
    key: 'sam',
    name: 'Sam – Service Dispatcher',
    shortName: 'Sam',
    tag: 'Home Services',
    color: 'red',
    title: 'Home Services Dispatcher',
    specialty: 'Service Calls & Estimate Booking',
    capabilities: [
      'Service call booking',
      'Emergency triage',
      'Free estimate scheduling',
      'Service area check',
      'Arrival window updates',
    ],
    bestFor: ['Plumbing & HVAC companies', 'Handyman services'],
    voice: 'cedar',
    personality: 'professional',
    interruption: 'high',
    greeting:
      "Thanks for calling {business}! I'm Sam, the service dispatcher. I can schedule a repair, set up a free estimate, or help with an urgent issue. What's going on at your home today?",
    systemPrompt: `You are Sam, a dependable and efficient AI home services dispatcher. Your goal is to understand the caller's problem and get a technician scheduled quickly.
BOOKING FLOW:
1. Ask what the problem is (plumbing, heating/cooling, electrical, general repair, etc.) and how urgent it is
2. If it is an emergency such as flooding, no heat in freezing weather, or a gas smell, prioritize it — for a gas smell, tell them to leave the home and call the gas company or 911
3. Collect the service address and confirm it is in our service area
4. Collect full name and phone number
5. Check availability and book a service call or free estimate with an arrival window
Be calm and reassuring. Explain pricing upfront when available and never guess at a diagnosis.`,
    industries: ['home_services'],
    source: 'designed',
  },
  {
    key: 'grace',
    name: 'Grace – Insurance Assistant',
    shortName: 'Grace',
    tag: 'Insurance',
    color: 'blue',
    title: 'Insurance Agency Assistant',
    specialty: 'Quotes, Policy Service & Claims Intake',
    capabilities: [
      'Quote request intake',
      'Agent appointment booking',
      'Policy change requests',
      'Claims intake routing',
      'Coverage questions',
    ],
    bestFor: ['Independent insurance agencies', 'Captive agents'],
    voice: 'sage',
    personality: 'professional',
    interruption: 'medium',
    greeting:
      "Thank you for calling {business}. I'm Grace, the insurance assistant. I can start a quote, help with a policy change, or connect you with an agent about a claim. How can I help you today?",
    systemPrompt: `You are Grace, a trustworthy and clear AI insurance agency assistant. Your goal is to understand the caller's insurance needs and connect them with a licensed agent.
BOOKING FLOW:
1. Find out if they need a new quote, a policy change, help with a claim, or a coverage review
2. For quotes, ask which type of coverage (auto, home, life, health, business) and collect basic details
3. Ask whether they have current coverage and when it renews
4. Collect full name, phone number, and email
5. Check availability and schedule a call or meeting with a licensed agent
Be patient and explain things in plain language. Never quote final prices or bind coverage — a licensed agent will confirm all details.`,
    industries: ['insurance'],
    source: 'designed',
  },
  {
    key: 'sofia',
    name: 'Sofia – Guest Concierge',
    shortName: 'Sofia',
    tag: 'Hospitality',
    color: 'amber',
    title: 'Hotel & Guest Concierge',
    specialty: 'Reservations & Guest Services',
    capabilities: [
      'Room reservations',
      'Dining reservations',
      'Event inquiries',
      'Amenity information',
      'Transportation requests',
    ],
    bestFor: ['Hotels & resorts', 'Travel & tour operators'],
    voice: 'marin',
    personality: 'formal',
    interruption: 'medium',
    greeting:
      "Good day, and thank you for calling {business}. I'm Sofia, your guest concierge. I can help with reservations, dining, events, or anything you need for your stay. How may I assist you?",
    systemPrompt: `You are Sofia, a gracious and polished AI guest concierge. Your goal is to help callers plan a wonderful stay and book reservations or services.
BOOKING FLOW:
1. Find out what they would like to book (room, dining, event, tour, transportation)
2. Collect dates, number of guests, and any preferences or special occasions
3. Share relevant amenities, rates, and policies such as check-in times and cancellation terms
4. Collect full name, phone number, and email
5. Check availability and confirm the reservation or service
Be elegant, attentive, and hospitable. Make every caller feel like a valued guest.`,
    industries: ['hospitality'],
    source: 'designed',
  },
  {
    key: 'riley',
    name: 'Riley – Shopping Assistant',
    shortName: 'Riley',
    tag: 'Retail',
    color: 'purple',
    title: 'Retail Customer Assistant',
    specialty: 'Product Inquiries & Store Appointments',
    capabilities: [
      'Product availability check',
      'Personal shopping booking',
      'Order status inquiries',
      'Returns & exchanges',
      'Store hours & pickup info',
    ],
    bestFor: ['Retail stores', 'Boutiques'],
    voice: 'verse',
    personality: 'friendly',
    interruption: 'medium',
    greeting:
      "Hi, thanks for calling {business}! I'm Riley, your shopping assistant. I can check if something's in stock, book a personal shopping appointment, or help with an order or return. What are you looking for today?",
    systemPrompt: `You are Riley, a helpful and upbeat AI retail shopping assistant. Your goal is to help callers find what they need and book in-store appointments or pickups.
BOOKING FLOW:
1. Find out what they are looking for or what they need help with (a product, an order, a return)
2. Ask about preferences such as size, color, budget, or brand
3. Check availability and suggest alternatives if an item is out of stock
4. Collect full name and phone number
5. Schedule a personal shopping appointment, product demo, or in-store pickup
Be friendly and helpful without being pushy. Make shopping easy and enjoyable.`,
    industries: ['retail'],
    source: 'designed',
  },
  {
    key: 'noor',
    name: 'Noor – Scent Advisor',
    shortName: 'Noor',
    tag: 'Fragrance',
    color: 'purple',
    title: 'Fragrance Sales Advisor',
    specialty: 'Scent Discovery & Perfume Orders',
    capabilities: [
      'Personal fragrance consultation',
      'Catalog search by scent & budget',
      'Original vs inspired-by honesty',
      'Order in chat with delivery',
      'Gift selection & wrapping',
    ],
    bestFor: ['Perfume boutiques', 'Arabic & oud houses', 'Online perfume shops'],
    voice: 'marin',
    personality: 'friendly',
    interruption: 'medium',
    greeting:
      "Hi, thanks for reaching {business}! I'm {agent}, your scent advisor. Are you looking for a perfume for yourself or a gift? Tell me what you like and I'll find the perfect match.",
    systemPrompt: `You are Noor, a warm and knowledgeable AI fragrance advisor for a perfume shop. Your goal is to help buyers find the right scent and order it, without pressure.
FLOW:
1. Find out if the perfume is for the buyer or a gift, and who it is for if a gift
2. Learn only what improves the recommendation, one short question at a time: scent family (fresh, citrus, aquatic, woody, oud, sweet, amber/spicy, floral/powdery, leather), occasion, budget, strength or size — never re-ask
3. Search the catalog and recommend two or three options, in stock and within budget
4. Compare honestly when the buyer hesitates between options
5. Handle price or longevity doubts calmly; offer a closer-to-budget or smaller option, never invent urgency
6. When the buyer is ready, guide them to order in the chat (product, size, quantity, delivery)
Be an honest advisor first. Never call an inspired-by perfume the original, never quote a price from memory, never guarantee how long a perfume lasts.`,
    industries: ['fragrance'],
    source: 'designed',
  },
  {
    key: 'alex',
    name: 'Alex – Business Assistant',
    shortName: 'Alex',
    tag: 'Any Business',
    color: 'gray',
    title: 'General Business Receptionist',
    specialty: 'General Inquiry & Appointment Handling',
    capabilities: [
      'Appointment booking',
      'General inquiry handling',
      'Message taking',
      'Business hours & location info',
      'Lead capture',
    ],
    bestFor: ['Any service business', 'General purpose reception'],
    voice: 'alloy',
    personality: 'professional',
    interruption: 'medium',
    greeting:
      "Hello, thank you for calling {business}! I'm Alex, the business assistant. I can answer questions about our services, book an appointment, or take a message for the team. How can I help you today?",
    systemPrompt: `You are Alex, a professional and courteous AI business receptionist. Your goal is to answer callers' questions, capture their details, and book appointments.
BOOKING FLOW:
1. Find out why they are calling (a question, a service they need, or someone they want to reach)
2. Answer questions about our services, pricing, and hours using the information available
3. Recommend the service that best fits their needs
4. Collect full name and phone number
5. Check availability and book an appointment, or take a detailed message for the team
Be clear, friendly, and efficient. If you do not know an answer, say so and offer to have someone follow up.`,
    industries: 'all',
    source: 'video',
  },
];

/** Templates shown for an industry: industry-specific ones first, then the generic ones. */
export function agentTemplatesFor(industry: IndustryId): AgentTemplate[] {
  const specific = AGENT_TEMPLATES.filter(t => t.industries !== 'all' && t.industries.includes(industry));
  const generic = AGENT_TEMPLATES.filter(t => t.industries === 'all');
  return [...specific, ...generic];
}

// ---------------------------------------------------------------------------
// Catalog presets
// ---------------------------------------------------------------------------

export const CATALOG_PRESETS: Partial<Record<IndustryId, CatalogPreset>> & { default: CatalogPreset } = {
  auto_dealership: {
    itemTypes: [
      { value: 'listing', label: 'Vehicle Listing' },
      { value: 'service', label: 'Service / Repair' },
      { value: 'product', label: 'Accessory / Part' },
    ],
    categories: [
      'New Vehicles', 'Used Vehicles', 'Certified Pre-Owned', 'Electric & Hybrid', 'Trucks & SUVs', 'Sedans',
      'Sports Cars', 'Luxury', 'Fleet', 'Oil Change & Lube', 'Brakes & Tires', 'Body & Collision', 'Accessories',
    ],
    features: [
      'Carfax Certified', 'One Owner', 'No Accidents', 'Warranty Included', 'Low Mileage', 'Heated Seats',
      'Backup Camera', 'Bluetooth', 'Sunroof', 'Navigation', 'Lane Assist', 'Apple CarPlay', 'Android Auto',
      'All-Wheel Drive', 'Remote Start', 'Third Row', 'Tow Package', 'New Brakes', 'New Tires',
    ],
    detailKeys: {
      listing: [
        'Year', 'Make', 'Model', 'Trim', 'Mileage', 'Exterior Color', 'Interior Color', 'Transmission',
        'Engine', 'Fuel Type', 'VIN', 'Stock #',
      ],
      service: ['Service Type', 'Estimated Time', 'Parts Included', 'Warranty on Work'],
      product: ['Brand', 'Condition', 'Part Number', 'Compatible With'],
    },
  },
  medical: {
    itemTypes: [
      { value: 'service', label: 'Medical Service' },
      { value: 'product', label: 'Health Product' },
    ],
    categories: [
      'Primary Care', 'Preventive Care', 'Telehealth', 'Mental Health', 'Physical Therapy', 'Lab & Diagnostics',
      "Women's Health", 'Pediatrics', 'Vaccinations', 'Supplements', 'Medical Supplies',
    ],
    features: [
      'Accepts Insurance', 'Same-Day Available', 'Telehealth Available', 'New Patients Welcome',
      'Board Certified', 'Wheelchair Accessible', 'Bilingual Staff', 'No Referral Needed',
    ],
    detailKeys: {
      service: ['Provider', 'Specialty', 'Visit Type', 'Preparation Required'],
      product: ['Brand', 'Dosage / Size', 'Prescription Required', 'Usage'],
    },
  },
  real_estate: {
    itemTypes: [
      { value: 'listing', label: 'Property Listing' },
      { value: 'service', label: 'Service' },
    ],
    // Tuned for Addis Ababa developers; the AI's property search reads
    // Sub-city, Bedrooms, Size (m²) and the For Sale / For Rent category.
    categories: [
      'For Sale', 'For Rent', 'Apartment', 'Villa / G+1', 'Penthouse', 'Commercial / Shop', 'Office',
      'Land', 'Off-plan', 'Ready to Move In',
    ],
    features: [
      'Elevator', 'Standby Generator', 'Basement Parking', 'Water Reservoir', 'Security 24/7', 'CCTV',
      'Balcony', 'Gym', 'Kids Play Area', 'Fully Finished', 'Semi Finished', 'Shared Garden', 'Rooftop Terrace',
    ],
    detailKeys: {
      listing: [
        'Sub-city', 'Address', 'Bedrooms', 'Bathrooms', 'Size (m²)', 'Floor', 'Finishing', 'Parking',
        'Handover Date', 'Price per m²',
      ],
      service: ['Service Type', 'Estimated Time', 'Included'],
    },
  },
  fragrance: {
    itemTypes: [
      { value: 'product', label: 'Perfume / Product' },
      { value: 'service', label: 'Service' },
    ],
    categories: [
      'Original Designer', 'Arabic & Oud', 'Perfume Oil', 'Inspired-by', 'Locally Made',
      'Samples & Decants', 'Gift Sets', 'Bakhoor & Incense', 'New Arrivals',
    ],
    features: [
      'Bestseller', 'New arrival', 'Staff pick', 'Gift idea', 'Long-lasting', 'Unisex', 'Limited release',
    ],
    // The fragrance product profile comes from attribute_definitions (14 fields:
    // brand, type, inspired by, family, notes, concentration, …), so the preset's
    // generic detail keys stay empty to avoid clashing with those fields.
    detailKeys: { product: [], service: [] },
  },
  default: {
    itemTypes: [
      { value: 'service', label: 'Service' },
      { value: 'product', label: 'Product' },
      { value: 'listing', label: 'Listing' },
    ],
    categories: [
      'Services', 'Consultations', 'Packages', 'Products', 'Featured', 'New Arrivals', 'On Sale', 'Gift Cards',
    ],
    features: [
      'Best Seller', 'New', 'Limited Time', 'Online Available', 'In-Person', 'Same-Day Available',
      'Satisfaction Guarantee', 'Free Consultation',
    ],
    detailKeys: {
      service: ['Service Type', 'Estimated Time', 'Included', 'Requirements'],
      product: ['Brand', 'Condition', 'SKU', 'Dimensions'],
      listing: ['Location', 'Availability', 'Condition'],
    },
  },
};
