-- ============================================================================
-- Tripzy — Automatic Data Migration from data.json
-- Run after supabase/schema.sql in the Supabase SQL Editor.
-- ============================================================================

-- 1. DESTINATIONS (All 9 curated packages from data.json)
INSERT INTO public.destinations (
  id, slug, category, title, location, date_range, rating, rating_label,
  price_display, price_value, duration, duration_days, note, description,
  images, highlights, inclusions, exclusions, itinerary
)
VALUES
(
  1,
  'kashmir-serene-valley',
  'mountains',
  'Serene Valley & Snowy Peaks Stay in Kashmir',
  'Kashmir',
  'Aug 15 to 20',
  5.0,
  '5.0 Rating',
  '₹13,999',
  13999,
  '5 Days / 4 Nights',
  5,
  '*including meals & exclusive guide',
  'Experience the breathtaking beauty of Kashmir with snow-capped mountains, pristine valleys, and serene houseboats. This carefully curated package takes you through Srinagar, Gulmarg, Pahalgam, and Sonmarg.',
  '["./images/kashmir-1.jpg","./images/kashmir-2.jpg","./images/kashmir-3.jpg","./images/kashmir-4.jpg"]'::jsonb,
  '["Shikara ride on Dal Lake","Gondola ride in Gulmarg","Visit to Betaab Valley","Traditional Kashmiri cuisine experience"]'::jsonb,
  '["4 nights accommodation","Daily breakfast & dinner","Airport transfers","Sightseeing by private cab","Experienced local guide"]'::jsonb,
  '["Airfare","Travel insurance","Personal expenses","Monument entry fees","Tips & gratuities"]'::jsonb,
  '["Day 1: Arrival in Srinagar, Dal Lake Shikara ride","Day 2: Gulmarg day trip — Gondola & snow activities","Day 3: Pahalgam — Betaab Valley & Lidder River","Day 4: Sonmarg — Thajiwas Glacier trek","Day 5: Local market visit & departure"]'::jsonb
),
(
  2,
  'goa-culinary-journey',
  'beaches',
  'Culinary Journey Through the Streets of Goa',
  'Goa',
  'Sep 10 to 17',
  4.9,
  '4.9 Rating',
  '₹8,500',
  8500,
  '7 Days / 6 Nights',
  7,
  '*including breakfast & airport pickup',
  'Discover Goa beyond the beaches — explore vibrant nightlife, Portuguese heritage, spice plantations, and an incredible culinary scene from street food to fine dining.',
  '["./images/goa-1.jpg","./images/goa-2.jpg","./images/goa-3.jpg","./images/goa-4.jpg"]'::jsonb,
  '["North & South Goa beach tours","Spice plantation visit","Old Goa heritage walk","Sunset cruise on Mandovi River"]'::jsonb,
  '["6 nights beachside hotel","Daily breakfast","Airport pickup & drop","Guided heritage tour","Sunset cruise tickets"]'::jsonb,
  '["Airfare","Lunch & dinner","Water sports","Travel insurance","Personal shopping"]'::jsonb,
  '["Day 1: Arrival, check-in, evening beach walk","Day 2: North Goa — Baga, Calangute, Aguada Fort","Day 3: South Goa — Palolem, Colva beaches","Day 4: Old Goa churches & spice plantation","Day 5: Water sports & Mandovi sunset cruise","Day 6: Free day for shopping & relaxation","Day 7: Departure"]'::jsonb
),
(
  3,
  'ladakh-stargazing-safari',
  'mountains',
  'Stargazing Camps & High Altitude Safari in Ladakh',
  'Ladakh',
  'Oct 01 to 07',
  4.8,
  '4.8 Rating',
  '₹16,200',
  16200,
  '6 Days / 5 Nights',
  6,
  '*including park permits & transport',
  'Adventure through the dramatic landscapes of Ladakh — from the magnetic hills to the pristine Pangong Lake. Experience high-altitude camping, ancient monasteries, and star-filled skies.',
  '["./images/ladakh-1.jpg","./images/ladakh-2.jpg","./images/ladakh-3.jpg","./images/ladakh-4.jpg"]'::jsonb,
  '["Pangong Lake camping","Nubra Valley sand dunes","Magnetic Hill experience","Thiksey & Hemis monastery visits"]'::jsonb,
  '["5 nights camping/hotel","All meals included","Permits & entry fees","Transport by SUV","Oxygen cylinders & first aid"]'::jsonb,
  '["Airfare to Leh","Travel insurance","Personal gear","Tips","Emergency evacuation costs"]'::jsonb,
  '["Day 1: Arrival in Leh, acclimatization day","Day 2: Leh local sightseeing — monasteries & markets","Day 3: Nubra Valley via Khardung La pass","Day 4: Pangong Lake day & camping","Day 5: Return to Leh via Chang La pass","Day 6: Departure"]'::jsonb
),
(
  4,
  'manali-backpackers-trek',
  'budget',
  'Cozy Backpackers Hostel & Hill Trekking in Manali',
  'Manali',
  'Nov 12 to 18',
  4.6,
  '4.6 Rating',
  '₹2,499',
  2499,
  '5 Days / 4 Nights',
  5,
  '*including breakfast & trek guide',
  'A budget-friendly adventure in Manali perfect for backpackers and solo travelers. Trek through pine forests, visit ancient temples, and experience the vibrant Mall Road culture.',
  '["./images/manali-1.jpg","./images/manali-2.jpg","./images/manali-3.jpg","./images/manali-4.jpg"]'::jsonb,
  '["Solang Valley adventure sports","Jogini Waterfall trek","Old Manali cafés & culture","Hadimba Temple visit"]'::jsonb,
  '["4 nights hostel stay","Daily breakfast","Trek guide","Local bus passes","Welcome dinner"]'::jsonb,
  '["Travel to Manali","Adventure sports fees","Lunch & dinner","Travel insurance","Personal expenses"]'::jsonb,
  '["Day 1: Arrival, Old Manali walk & café hopping","Day 2: Jogini Waterfall trek","Day 3: Solang Valley — paragliding & zorbing","Day 4: Hadimba Temple, Mall Road & shopping","Day 5: Departure"]'::jsonb
),
(
  5,
  'udaipur-infinity-villa',
  'luxury',
  'Private Infinity Pool Villa & Yacht Experience in Udaipur',
  'Udaipur',
  'Dec 20 to 25',
  5.0,
  '5.0 Rating',
  '₹45,000',
  45000,
  '5 Days / 4 Nights',
  5,
  '*including butler service & dinner',
  'Indulge in the royal luxury of Udaipur — the City of Lakes. Stay in a private villa with infinity pool, enjoy a yacht ride on Lake Pichola, and dine under the stars at a heritage palace.',
  '["./images/udaipur-1.jpg","./images/udaipur-2.jpg","./images/udaipur-3.jpg","./images/udaipur-4.jpg"]'::jsonb,
  '["Private infinity pool villa","Yacht cruise on Lake Pichola","Royal dinner at City Palace","Spa & wellness session"]'::jsonb,
  '["4 nights luxury villa","All meals (gourmet dining)","Personal butler","Yacht cruise","Airport transfers by luxury sedan"]'::jsonb,
  '["Airfare","Shopping","Additional spa treatments","Gratuities","Travel insurance"]'::jsonb,
  '["Day 1: Arrival, villa check-in, welcome dinner","Day 2: City Palace & Jagdish Temple tour","Day 3: Lake Pichola yacht cruise & spa day","Day 4: Saheliyon Ki Bari & vintage car museum","Day 5: Brunch & departure"]'::jsonb
),
(
  6,
  'corbett-jungle-safari',
  'wildlife',
  'Jungle Safari & Luxury Treehouse Stay in Jim Corbett',
  'Corbett',
  'Jan 05 to 10',
  4.9,
  '4.9 Rating',
  '₹11,500',
  11500,
  '5 Days / 4 Nights',
  5,
  '*including two jeep safaris & meals',
  'Immerse yourself in the wilderness of India''s oldest national park. Spot Bengal tigers, elephants, and exotic birds while staying in luxury treehouse accommodations surrounded by nature.',
  '["./images/corbett-1.jpg","./images/corbett-2.jpg","./images/corbett-3.jpg","./images/corbett-4.jpg"]'::jsonb,
  '["Two jeep safaris in core zone","Luxury treehouse stay","Bird watching trail","Corbett waterfall visit"]'::jsonb,
  '["4 nights treehouse resort","All meals","2 jeep safaris","Naturalist guide","Park entry permits"]'::jsonb,
  '["Travel to Corbett","Additional safaris","Travel insurance","Camera fees","Personal expenses"]'::jsonb,
  '["Day 1: Arrival, resort check-in, nature walk","Day 2: Morning jeep safari & bird watching","Day 3: Corbett waterfall & second safari","Day 4: Buffer zone trek & campfire evening","Day 5: Departure"]'::jsonb
),
(
  7,
  'jaisalmer-heritage-fort',
  'heritage',
  'Royal Heritage Fort Tour & Folk Evening in Jaisalmer',
  'Jaisalmer',
  'Feb 14 to 19',
  4.8,
  '4.8 Rating',
  '₹9,200',
  9200,
  '5 Days / 4 Nights',
  5,
  '*including camel safari & desert camp',
  'Step into the golden sands of Jaisalmer — the Golden City. Explore the living Jaisalmer Fort, ride camels through the Thar Desert, and enjoy a magical folk music evening under the stars.',
  '["./images/jaisalmer-1.jpg","./images/jaisalmer-2.jpg","./images/jaisalmer-3.jpg","./images/jaisalmer-4.jpg"]'::jsonb,
  '["Jaisalmer Fort walking tour","Thar Desert camel safari","Sam Sand Dunes sunset","Rajasthani folk music & dance night"]'::jsonb,
  '["4 nights heritage hotel","Daily breakfast & dinner","Camel safari","Desert camp stay (1 night)","Guided fort tour"]'::jsonb,
  '["Travel to Jaisalmer","Lunch","Shopping","Travel insurance","Camera fees at monuments"]'::jsonb,
  '["Day 1: Arrival, heritage hotel check-in, fort walk","Day 2: Patwon Ki Haveli & Gadisar Lake","Day 3: Desert safari — camel ride & camp dinner","Day 4: Local craft market & folk evening","Day 5: Departure"]'::jsonb
),
(
  8,
  'rishikesh-rafting-camp',
  'adventure',
  'White Water Rafting & Cliff Jumping Camp in Rishikesh',
  'Rishikesh',
  'Mar 01 to 05',
  4.9,
  '4.9 Rating',
  '₹5,500',
  5500,
  '4 Days / 3 Nights',
  4,
  '*including 16km rafting & bonfire',
  'Feel the adrenaline rush in Rishikesh — the adventure capital of India. Navigate Grade III-IV rapids on the Ganges, try cliff jumping, bungee jumping, and enjoy riverside camping.',
  '["./images/rishikesh-1.jpg","./images/rishikesh-2.jpg","./images/rishikesh-3.jpg","./images/rishikesh-4.jpg"]'::jsonb,
  '["16km white water rafting","Cliff jumping at Jumpin Heights","Bungee jumping option","Ganga Aarti at Triveni Ghat"]'::jsonb,
  '["3 nights riverside camp","All meals","16km rafting session","Safety gear & instructors","Bonfire evenings"]'::jsonb,
  '["Travel to Rishikesh","Bungee jumping fees","Travel insurance","Personal expenses","Additional activities"]'::jsonb,
  '["Day 1: Arrival, camp setup, evening Ganga Aarti","Day 2: White water rafting (16km) & cliff jumping","Day 3: Trekking & waterfall visit","Day 4: Departure"]'::jsonb
),
(
  9,
  'alleppey-luxury-houseboat',
  'backwaters',
  'Luxury Houseboat Cruise & Ayurvedic Spa in Alleppey',
  'Alleppey',
  'Apr 10 to 15',
  5.0,
  '5.0 Rating',
  '₹14,000',
  14000,
  '5 Days / 4 Nights',
  5,
  '*including all meals on boat',
  'Drift through the tranquil backwaters of Kerala on a luxury houseboat. Enjoy traditional Kerala cuisine, Ayurvedic spa treatments, and the serene beauty of coconut-lined waterways.',
  '["./images/alleppey-1.jpg","./images/alleppey-2.jpg","./images/alleppey-3.jpg","./images/alleppey-4.jpg"]'::jsonb,
  '["Private luxury houseboat cruise","Traditional Kerala sadhya feast","Ayurvedic spa session","Village canoe ride"]'::jsonb,
  '["2 nights houseboat + 2 nights resort","All meals (Kerala cuisine)","Ayurvedic spa (1 session)","Canoe ride","Airport transfers"]'::jsonb,
  '["Airfare","Additional spa sessions","Travel insurance","Personal expenses","Tips"]'::jsonb,
  '["Day 1: Arrival in Kochi, transfer to Alleppey","Day 2: Board luxury houseboat — backwater cruise","Day 3: Continue cruise, village walks","Day 4: Resort day — Ayurvedic spa & relaxation","Day 5: Departure"]'::jsonb
)
ON CONFLICT (slug) DO UPDATE SET
  category = EXCLUDED.category,
  title = EXCLUDED.title,
  location = EXCLUDED.location,
  date_range = EXCLUDED.date_range,
  rating = EXCLUDED.rating,
  rating_label = EXCLUDED.rating_label,
  price_display = EXCLUDED.price_display,
  price_value = EXCLUDED.price_value,
  duration = EXCLUDED.duration,
  duration_days = EXCLUDED.duration_days,
  note = EXCLUDED.note,
  description = EXCLUDED.description,
  images = EXCLUDED.images,
  highlights = EXCLUDED.highlights,
  inclusions = EXCLUDED.inclusions,
  exclusions = EXCLUDED.exclusions,
  itinerary = EXCLUDED.itinerary;

SELECT setval(pg_get_serial_sequence('public.destinations', 'id'), COALESCE((SELECT MAX(id) FROM public.destinations), 1));

-- 2. TRAVEL DEALS (All 6 exclusive offers from data.json)
INSERT INTO public.travel_deals (id, tagline, discount, discount_percent, description, validity, bg_image, destination_id)
VALUES
(1, 'Winter Escape Offer', '25%', 25, 'Off on handpicked luxury hotels', 'Valid only on 28 Nov - 10 Dec', './images/deals-1.jpg', 5),
(2, 'Early Bird Flight Deal', '15%', 15, 'Off on premium international flights', 'Valid only on 01 Dec - 25 Dec', './images/deals-2.jpg', 2),
(3, 'Mountain Magic Getaway', '30%', 30, 'Off on Kashmir valley packages', 'Valid only on 15 Dec - 31 Dec', './images/kashmir-1.jpg', 1),
(4, 'Beachside Bliss Deal', '20%', 20, 'Off on all Goa beach resorts', 'Valid only on 01 Jan - 15 Jan', './images/goa-1.jpg', 2),
(5, 'Royal Luxury Escape', '35%', 35, 'Off on premium heritage stays', 'Valid only on 20 Jan - 10 Feb', './images/udaipur-1.jpg', 5),
(6, 'Adventure Rush Offer', '18%', 18, 'Off on adventure sport packages', 'Valid only on 01 Mar - 20 Mar', './images/rishikesh-1.jpg', 8)
ON CONFLICT (id) DO UPDATE SET
  tagline = EXCLUDED.tagline,
  discount = EXCLUDED.discount,
  discount_percent = EXCLUDED.discount_percent,
  description = EXCLUDED.description,
  validity = EXCLUDED.validity,
  bg_image = EXCLUDED.bg_image,
  destination_id = EXCLUDED.destination_id;

SELECT setval(pg_get_serial_sequence('public.travel_deals', 'id'), COALESCE((SELECT MAX(id) FROM public.travel_deals), 1));

-- 3. TESTIMONIALS (Featured video + customer reviews from data.json)
INSERT INTO public.testimonials (id, is_featured, heading, comment, author_name, author_role, avatar_url, rating)
VALUES
(
  1,
  TRUE,
  'Corporate Retreats & Reporting',
  'Our team uses Tripzy for seamless corporate retreats & reporting',
  'Michael Thompson',
  'Content Marketing Specialist',
  './images/testimonial-1.jpg',
  5
),
(
  2,
  FALSE,
  'Traveler From New York',
  'Booking through this agency was so smooth. They helped us plan every detail of our trip, from flights to hotel stays, and everything was exactly as promised. I felt stress-free the entire time and enjoyed every moment of my vacation.',
  'Jonathan Johnson',
  'Adventure Traveler',
  './images/testimonial-2.jpg',
  5
),
(
  3,
  FALSE,
  'Family Vacation in Bali',
  'We wanted our honeymoon to be unforgettable, and the team made it happen. From choosing the perfect destination to arranging special experiences, everything exceeded our expectations. We''ll definitely book our next trip with them.',
  'Sarah Williams',
  'Family Traveler',
  './images/testimonial-3.jpg',
  5
)
ON CONFLICT (id) DO UPDATE SET
  is_featured = EXCLUDED.is_featured,
  heading = EXCLUDED.heading,
  comment = EXCLUDED.comment,
  author_name = EXCLUDED.author_name,
  author_role = EXCLUDED.author_role,
  avatar_url = EXCLUDED.avatar_url,
  rating = EXCLUDED.rating;

SELECT setval(pg_get_serial_sequence('public.testimonials', 'id'), COALESCE((SELECT MAX(id) FROM public.testimonials), 1));
