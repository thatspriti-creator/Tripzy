-- ============================================================================
-- Tripzy — Transport Seed Data (Indian Flights, Trains & Station Route Stops)
-- Run AFTER supabase/transport_schema.sql in Supabase SQL Editor.
-- ============================================================================

-- 1. Seed Indian Domestic Flights
insert into public.flights (
  id, airline, airline_code, flight_number,
  from_code, from_city, from_airport,
  to_code, to_city, to_airport,
  departure_time, arrival_time, duration_mins, stops, stop_info,
  cabin_classes, base_fare, baggage_checkin, baggage_cabin, seats_left, aircraft
) values
(1, 'IndiGo', '6E', '6E-2045', 'DEL', 'New Delhi', 'Indira Gandhi Intl (T3)', 'BOM', 'Mumbai', 'Chhatrapati Shivaji Intl (T2)', '06:15', '08:25', 130, 0, 'Non-stop', '["Economy","Premium Economy","Business"]'::jsonb, 4899, '15kg Check-in', '7kg Cabin', 14, 'Airbus A320neo'),
(2, 'Air India', 'AI', 'AI-865', 'DEL', 'New Delhi', 'Indira Gandhi Intl (T3)', 'BOM', 'Mumbai', 'Chhatrapati Shivaji Intl (T2)', '09:30', '11:45', 135, 0, 'Non-stop', '["Economy","Premium Economy","Business"]'::jsonb, 5650, '20kg Check-in', '7kg Cabin', 9, 'Airbus A321neo'),
(3, 'Akasa Air', 'QP', 'QP-1124', 'DEL', 'New Delhi', 'Indira Gandhi Intl (T2)', 'BOM', 'Mumbai', 'Chhatrapati Shivaji Intl (T1)', '14:20', '16:35', 135, 0, 'Non-stop', '["Economy","Premium Economy"]'::jsonb, 4499, '15kg Check-in', '7kg Cabin', 19, 'Boeing 737 MAX'),
(4, 'Vistara', 'UK', 'UK-945', 'DEL', 'New Delhi', 'Indira Gandhi Intl (T3)', 'BOM', 'Mumbai', 'Chhatrapati Shivaji Intl (T2)', '18:50', '21:05', 135, 0, 'Non-stop', '["Economy","Premium Economy","Business"]'::jsonb, 6190, '20kg Check-in', '7kg Cabin', 6, 'Airbus A321neo'),
(5, 'IndiGo', '6E', '6E-6182', 'DEL', 'New Delhi', 'Indira Gandhi Intl (T2)', 'BOM', 'Mumbai', 'Chhatrapati Shivaji Intl (T2)', '12:10', '16:15', 245, 1, '1 Stop via AMD (50m)', '["Economy","Premium Economy"]'::jsonb, 4150, '15kg Check-in', '7kg Cabin', 22, 'Airbus A320neo'),

(6, 'IndiGo', '6E', '6E-2134', 'DEL', 'New Delhi', 'Indira Gandhi Intl (T3)', 'GOI', 'Goa', 'Dabolim Intl Airport', '07:45', '10:20', 155, 0, 'Non-stop', '["Economy","Premium Economy"]'::jsonb, 5299, '15kg Check-in', '7kg Cabin', 11, 'Airbus A320neo'),
(7, 'Air India', 'AI', 'AI-883', 'DEL', 'New Delhi', 'Indira Gandhi Intl (T3)', 'GOI', 'Goa', 'Manohar Intl (Mopa)', '13:15', '15:55', 160, 0, 'Non-stop', '["Economy","Premium Economy","Business"]'::jsonb, 5890, '20kg Check-in', '7kg Cabin', 7, 'Airbus A320neo'),
(8, 'Akasa Air', 'QP', 'QP-1356', 'BOM', 'Mumbai', 'Chhatrapati Shivaji Intl (T1)', 'GOI', 'Goa', 'Manohar Intl (Mopa)', '08:10', '09:25', 75, 0, 'Non-stop', '["Economy","Premium Economy"]'::jsonb, 3299, '15kg Check-in', '7kg Cabin', 18, 'Boeing 737 MAX'),
(9, 'Vistara', 'UK', 'UK-841', 'BOM', 'Mumbai', 'Chhatrapati Shivaji Intl (T2)', 'GOI', 'Goa', 'Dabolim Intl Airport', '17:30', '18:50', 80, 0, 'Non-stop', '["Economy","Premium Economy","Business"]'::jsonb, 3890, '20kg Check-in', '7kg Cabin', 8, 'Airbus A320neo'),

(10, 'IndiGo', '6E', '6E-5092', 'LKO', 'Lucknow', 'Chaudhary Charan Singh Intl', 'DEL', 'New Delhi', 'Indira Gandhi Intl (T2)', '07:20', '08:35', 75, 0, 'Non-stop', '["Economy","Premium Economy"]'::jsonb, 3199, '15kg Check-in', '7kg Cabin', 16, 'Airbus A320neo'),
(11, 'Air India', 'AI', 'AI-412', 'LKO', 'Lucknow', 'Chaudhary Charan Singh Intl', 'BOM', 'Mumbai', 'Chhatrapati Shivaji Intl (T2)', '11:05', '13:25', 140, 0, 'Non-stop', '["Economy","Premium Economy","Business"]'::jsonb, 4799, '20kg Check-in', '7kg Cabin', 10, 'Airbus A320neo'),
(12, 'Akasa Air', 'QP', 'QP-1522', 'LKO', 'Lucknow', 'Chaudhary Charan Singh Intl', 'BLR', 'Bengaluru', 'Kempegowda Intl (T1)', '16:40', '19:15', 155, 0, 'Non-stop', '["Economy","Premium Economy"]'::jsonb, 5199, '15kg Check-in', '7kg Cabin', 12, 'Boeing 737 MAX'),
(13, 'IndiGo', '6E', '6E-6412', 'DEL', 'New Delhi', 'Indira Gandhi Intl (T3)', 'SXR', 'Srinagar', 'Sheikh ul-Alam Intl', '08:30', '10:00', 90, 0, 'Non-stop', '["Economy","Premium Economy"]'::jsonb, 4699, '15kg Check-in', '7kg Cabin', 9, 'Airbus A320neo'),
(14, 'Vistara', 'UK', 'UK-611', 'DEL', 'New Delhi', 'Indira Gandhi Intl (T3)', 'SXR', 'Srinagar', 'Sheikh ul-Alam Intl', '11:45', '13:15', 90, 0, 'Non-stop', '["Economy","Premium Economy","Business"]'::jsonb, 5499, '20kg Check-in', '7kg Cabin', 5, 'Airbus A320neo'),
(15, 'IndiGo', '6E', '6E-2189', 'DEL', 'New Delhi', 'Indira Gandhi Intl (T3)', 'BLR', 'Bengaluru', 'Kempegowda Intl (T1)', '06:50', '09:40', 170, 0, 'Non-stop', '["Economy","Premium Economy"]'::jsonb, 5350, '15kg Check-in', '7kg Cabin', 13, 'Airbus A321neo'),
(16, 'Air India', 'AI', 'AI-506', 'DEL', 'New Delhi', 'Indira Gandhi Intl (T3)', 'BLR', 'Bengaluru', 'Kempegowda Intl (T2)', '19:25', '22:15', 170, 0, 'Non-stop', '["Economy","Premium Economy","Business"]'::jsonb, 6050, '20kg Check-in', '7kg Cabin', 8, 'Airbus A321neo')
on conflict (id) do update set
  base_fare = excluded.base_fare,
  seats_left = excluded.seats_left,
  is_active = true;

-- 2. Seed Indian Trains
insert into public.trains (
  id, train_number, train_name, train_type,
  from_code, from_station, to_code, to_station,
  departure_time, arrival_time, duration_mins, distance_km,
  running_days, coaches, pantry_available
) values
(
  1, '12556', 'Gorakhdham SF Express', 'Superfast',
  'NDLS', 'New Delhi', 'GKP', 'Gorakhpur Jn',
  '21:25', '09:35', 730, 778,
  array['M','T','W','T','F','S','S'],
  '[
    {"code":"SL","name":"Sleeper","fare":435,"status":"AVL 42","availability":"available"},
    {"code":"3E","name":"AC 3 Economy","fare":1045,"status":"AVL 18","availability":"available"},
    {"code":"3A","name":"AC 3 Tier","fare":1160,"status":"AVL 14","availability":"available"},
    {"code":"2A","name":"AC 2 Tier","fare":1645,"status":"WL 4","availability":"waitlist"},
    {"code":"1A","name":"First AC","fare":2780,"status":"AVL 3","availability":"available"}
  ]'::jsonb,
  true
),
(
  2, '22436', 'Vande Bharat Express', 'Vande Bharat',
  'NDLS', 'New Delhi', 'BSB', 'Varanasi Jn',
  '06:00', '14:00', 480, 759,
  array['T','W','T','F','S','S'],
  '[
    {"code":"CC","name":"AC Chair Car","fare":1750,"status":"AVL 36","availability":"available"},
    {"code":"EC","name":"Exec. Chair Car","fare":3310,"status":"AVL 8","availability":"available"}
  ]'::jsonb,
  true
),
(
  3, '12004', 'Lucknow Swarna Shatabdi', 'Shatabdi',
  'NDLS', 'New Delhi', 'LKO', 'Lucknow NR',
  '06:10', '12:55', 405, 513,
  array['M','T','W','T','F','S','S'],
  '[
    {"code":"CC","name":"AC Chair Car","fare":1255,"status":"AVL 58","availability":"available"},
    {"code":"EC","name":"Exec. Chair Car","fare":2195,"status":"AVL 11","availability":"available"}
  ]'::jsonb,
  true
),
(
  4, '12230', 'Lucknow Mail SF Exp', 'Superfast',
  'NDLS', 'New Delhi', 'LKO', 'Lucknow NR',
  '22:00', '06:45', 525, 493,
  array['M','T','W','T','F','S','S'],
  '[
    {"code":"SL","name":"Sleeper","fare":325,"status":"AVL 27","availability":"available"},
    {"code":"3E","name":"AC 3 Economy","fare":785,"status":"AVL 22","availability":"available"},
    {"code":"3A","name":"AC 3 Tier","fare":865,"status":"AVL 16","availability":"available"},
    {"code":"2A","name":"AC 2 Tier","fare":1220,"status":"RAC 6","availability":"rac"},
    {"code":"1A","name":"First AC","fare":2045,"status":"AVL 4","availability":"available"}
  ]'::jsonb,
  false
),
(
  5, '12952', 'Mumbai Tejas Rajdhani', 'Rajdhani',
  'NDLS', 'New Delhi', 'BCT', 'Mumbai Central',
  '16:55', '08:35', 940, 1386,
  array['M','T','W','T','F','S','S'],
  '[
    {"code":"3A","name":"AC 3 Tier","fare":2890,"status":"AVL 19","availability":"available"},
    {"code":"2A","name":"AC 2 Tier","fare":3980,"status":"AVL 9","availability":"available"},
    {"code":"1A","name":"First AC","fare":4920,"status":"WL 2","availability":"waitlist"}
  ]'::jsonb,
  true
),
(
  6, '22229', 'CSMT Madgaon Vande Bharat', 'Vande Bharat',
  'BCT', 'Mumbai Central', 'MAO', 'Madgaon Jn',
  '05:25', '13:10', 465, 586,
  array['M','T','W','T','S','S'],
  '[
    {"code":"CC","name":"AC Chair Car","fare":1625,"status":"AVL 44","availability":"available"},
    {"code":"EC","name":"Exec. Chair Car","fare":2990,"status":"AVL 7","availability":"available"}
  ]'::jsonb,
  true
),
(
  7, '12302', 'Howrah Rajdhani Express', 'Rajdhani',
  'NDLS', 'New Delhi', 'HWH', 'Howrah Jn',
  '16:50', '09:55', 1025, 1451,
  array['M','T','W','T','S','S'],
  '[
    {"code":"3A","name":"AC 3 Tier","fare":2965,"status":"AVL 24","availability":"available"},
    {"code":"2A","name":"AC 2 Tier","fare":4120,"status":"AVL 12","availability":"available"},
    {"code":"1A","name":"First AC","fare":5110,"status":"AVL 3","availability":"available"}
  ]'::jsonb,
  true
)
on conflict (train_number) do update set
  coaches = excluded.coaches,
  is_active = true;

-- 3. Seed Complete Intermediate Route Stops (`train_stops`)
delete from public.train_stops where train_id in (1, 2, 3, 4, 5, 6, 7);

insert into public.train_stops (
  train_id, stop_order, station_code, station_name, arrival_time, departure_time, halt_mins, day_number, distance_km, platform
) values
-- Train 1: 12556 Gorakhdham SF Express (NDLS -> GKP)
(1, 1, 'NDLS', 'New Delhi', 'Source', '21:25', 0, 1, 0, 'PF 12'),
(1, 2, 'CNB', 'Kanpur Central', '02:55', '03:00', 5, 2, 440, 'PF 3'),
(1, 3, 'ON', 'Unnao Jn', '03:24', '03:26', 2, 2, 458, 'PF 2'),
(1, 4, 'LKO', 'Lucknow NR', '04:30', '04:40', 10, 2, 513, 'PF 4'),
(1, 5, 'BBK', 'Barabanki Jn', '05:25', '05:27', 2, 2, 541, 'PF 1'),
(1, 6, 'GD', 'Gonda Jn', '06:55', '07:00', 5, 2, 629, 'PF 2'),
(1, 7, 'BST', 'Basti', '08:12', '08:15', 3, 2, 718, 'PF 1'),
(1, 8, 'KLD', 'Khalilabad', '08:42', '08:44', 2, 2, 744, 'PF 2'),
(1, 9, 'GKP', 'Gorakhpur Jn', '09:35', 'Dest.', 0, 2, 778, 'PF 9'),

-- Train 2: 22436 Vande Bharat Express (NDLS -> BSB)
(2, 1, 'NDLS', 'New Delhi', 'Source', '06:00', 0, 1, 0, 'PF 16'),
(2, 2, 'CNB', 'Kanpur Central', '10:08', '10:10', 2, 1, 440, 'PF 1'),
(2, 3, 'PRYJ', 'Prayagraj Jn', '12:08', '12:10', 2, 1, 635, 'PF 6'),
(2, 4, 'BSB', 'Varanasi Jn', '14:00', 'Dest.', 0, 1, 759, 'PF 1'),

-- Train 3: 12004 Lucknow Swarna Shatabdi (NDLS -> LKO)
(3, 1, 'NDLS', 'New Delhi', 'Source', '06:10', 0, 1, 0, 'PF 1'),
(3, 2, 'GZB', 'Ghaziabad Jn', '06:38', '06:40', 2, 1, 25, 'PF 4'),
(3, 3, 'ALJN', 'Aligarh Jn', '07:50', '07:52', 2, 1, 131, 'PF 3'),
(3, 4, 'TDL', 'Tundla Jn', '08:45', '08:47', 2, 1, 209, 'PF 5'),
(3, 5, 'ETW', 'Etawah Jn', '09:42', '09:44', 2, 1, 301, 'PF 2'),
(3, 6, 'CNB', 'Kanpur Central', '11:23', '11:28', 5, 1, 440, 'PF 1'),
(3, 7, 'LKO', 'Lucknow NR', '12:55', 'Dest.', 0, 1, 513, 'PF 1'),

-- Train 4: 12230 Lucknow Mail SF Exp (NDLS -> LKO)
(4, 1, 'NDLS', 'New Delhi', 'Source', '22:00', 0, 1, 0, 'PF 14'),
(4, 2, 'GZB', 'Ghaziabad Jn', '22:41', '22:43', 2, 1, 25, 'PF 2'),
(4, 3, 'HPU', 'Hapur Jn', '23:18', '23:20', 2, 1, 62, 'PF 1'),
(4, 4, 'MB', 'Moradabad Jn', '00:50', '00:58', 8, 2, 166, 'PF 3'),
(4, 5, 'BE', 'Bareilly Jn', '02:18', '02:20', 2, 2, 257, 'PF 2'),
(4, 6, 'SPN', 'Shahjahanpur', '03:24', '03:26', 2, 2, 327, 'PF 1'),
(4, 7, 'HRI', 'Hardoi', '04:15', '04:17', 2, 2, 391, 'PF 2'),
(4, 8, 'LKO', 'Lucknow NR', '06:45', 'Dest.', 0, 2, 493, 'PF 1'),

-- Train 5: 12952 Mumbai Tejas Rajdhani (NDLS -> BCT)
(5, 1, 'NDLS', 'New Delhi', 'Source', '16:55', 0, 1, 0, 'PF 3'),
(5, 2, 'KOTA', 'Kota Jn', '21:30', '21:40', 10, 1, 465, 'PF 1'),
(5, 3, 'RTM', 'Ratlam Jn', '00:27', '00:30', 3, 2, 732, 'PF 4'),
(5, 4, 'BRC', 'Vadodara Jn', '03:40', '03:50', 10, 2, 993, 'PF 2'),
(5, 5, 'ST', 'Surat', '05:13', '05:18', 5, 2, 1122, 'PF 1'),
(5, 6, 'BVI', 'Borivali', '07:53', '07:55', 2, 2, 1356, 'PF 6'),
(5, 7, 'BCT', 'Mumbai Central', '08:35', 'Dest.', 0, 2, 1386, 'PF 4'),

-- Train 6: 22229 CSMT Madgaon Vande Bharat (BCT -> MAO)
(6, 1, 'BCT', 'Mumbai Central', 'Source', '05:25', 0, 1, 0, 'PF 7'),
(6, 2, 'TNA', 'Thane', '05:50', '05:52', 2, 1, 33, 'PF 5'),
(6, 3, 'PNVL', 'Panvel', '06:30', '06:32', 2, 1, 69, 'PF 6'),
(6, 4, 'KHED', 'Khed', '08:40', '08:42', 2, 1, 241, 'PF 1'),
(6, 5, 'RN', 'Ratnagiri', '10:00', '10:05', 5, 1, 355, 'PF 2'),
(6, 6, 'KKW', 'Kankavali', '11:32', '11:34', 2, 1, 470, 'PF 1'),
(6, 7, 'THVM', 'Thivim', '12:25', '12:27', 2, 1, 540, 'PF 1'),
(6, 8, 'MAO', 'Madgaon Jn', '13:10', 'Dest.', 0, 1, 586, 'PF 1'),

-- Train 7: 12302 Howrah Rajdhani Express (NDLS -> HWH)
(7, 1, 'NDLS', 'New Delhi', 'Source', '16:50', 0, 1, 0, 'PF 16'),
(7, 2, 'CNB', 'Kanpur Central', '21:32', '21:37', 5, 1, 440, 'PF 1'),
(7, 3, 'PRYJ', 'Prayagraj Jn', '23:43', '23:45', 2, 1, 635, 'PF 1'),
(7, 4, 'DDU', 'Pt. DD Upadhyaya Jn', '01:28', '01:38', 10, 2, 787, 'PF 3'),
(7, 5, 'GAYA', 'Gaya Jn', '03:45', '03:50', 5, 2, 991, 'PF 1'),
(7, 6, 'DHN', 'Dhanbad Jn', '06:25', '06:30', 5, 2, 1190, 'PF 2'),
(7, 7, 'HWH', 'Howrah Jn', '09:55', 'Dest.', 0, 2, 1451, 'PF 9');

select setval(pg_get_serial_sequence('public.flights', 'id'), coalesce((select max(id) from public.flights), 1), true);
select setval(pg_get_serial_sequence('public.trains', 'id'), coalesce((select max(id) from public.trains), 1), true);
