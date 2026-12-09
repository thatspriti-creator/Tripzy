// ============================================================================
// Tripzy — Pure Transport Domain Logic (Flights, Trains, Route Stops, Pricing)
// Shared between /api/search.js, /api/bookings.js, and unit tests.
// ============================================================================
import crypto from "node:crypto";
import { formatINR, validateEmail } from "./logic.js";

export const INDIAN_AIRPORTS = [
  { code: "DEL", city: "New Delhi", airport: "Indira Gandhi Intl (T3)", lat: 28.5562, lon: 77.1 },
  { code: "BOM", city: "Mumbai", airport: "Chhatrapati Shivaji Intl (T2)", lat: 19.0896, lon: 72.8656 },
  { code: "LKO", city: "Lucknow", airport: "Chaudhary Charan Singh Intl", lat: 26.7606, lon: 80.8893 },
  { code: "GOI", city: "Goa", airport: "Dabolim / Mopa Intl", lat: 15.3808, lon: 73.8314 },
  { code: "BLR", city: "Bengaluru", airport: "Kempegowda Intl (T1/T2)", lat: 13.1986, lon: 77.7066 },
  { code: "SXR", city: "Srinagar", airport: "Sheikh ul-Alam Intl", lat: 33.9871, lon: 74.7742 },
  { code: "IXL", city: "Leh", airport: "Kushok Bakula Rimpochee", lat: 34.1359, lon: 77.5465 },
  { code: "UDR", city: "Udaipur", airport: "Maharana Pratap Airport", lat: 24.6177, lon: 73.8961 },
  { code: "COK", city: "Kochi", airport: "Cochin Intl Airport", lat: 10.152, lon: 76.4019 },
  { code: "VNS", city: "Varanasi", airport: "Lal Bahadur Shastri Intl", lat: 25.4524, lon: 82.8593 },
  { code: "CCU", city: "Kolkata", airport: "Netaji Subhas Chandra Bose Intl", lat: 22.6547, lon: 88.4467 },
  { code: "HYD", city: "Hyderabad", airport: "Rajiv Gandhi Intl", lat: 17.2403, lon: 78.4294 },
  { code: "MAA", city: "Chennai", airport: "Chennai Intl Airport", lat: 12.9941, lon: 80.1709 },
  { code: "AMD", city: "Ahmedabad", airport: "Sardar Vallabhbhai Patel Intl", lat: 23.0772, lon: 72.6347 },
  { code: "JAI", city: "Jaipur", airport: "Jaipur Intl Airport", lat: 26.8242, lon: 75.8122 },
  { code: "PNQ", city: "Pune", airport: "Pune Intl Airport", lat: 18.5822, lon: 73.9197 },
  { code: "DED", city: "Dehradun", airport: "Jolly Grant Airport", lat: 30.1897, lon: 78.1803 },
];

export const INDIAN_STATIONS = [
  { code: "NDLS", name: "New Delhi", city: "Delhi", lat: 28.6428, lon: 77.2197 },
  { code: "LKO", name: "Lucknow NR", city: "Lucknow", lat: 26.8318, lon: 80.9191 },
  { code: "GKP", name: "Gorakhpur Jn", city: "Gorakhpur", lat: 26.7605, lon: 83.3812 },
  { code: "BSB", name: "Varanasi Jn", city: "Varanasi", lat: 25.3266, lon: 82.9863 },
  { code: "BCT", name: "Mumbai Central", city: "Mumbai", lat: 18.9712, lon: 72.8194 },
  { code: "HWH", name: "Howrah Jn", city: "Kolkata", lat: 22.5839, lon: 88.3426 },
  { code: "MAO", name: "Madgaon Jn", city: "Goa", lat: 15.2689, lon: 73.9698 },
  { code: "CNB", name: "Kanpur Central", city: "Kanpur", lat: 26.4539, lon: 80.3511 },
  { code: "PRYJ", name: "Prayagraj Jn", city: "Prayagraj", lat: 25.4448, lon: 81.8278 },
  { code: "SBC", name: "KSR Bengaluru", city: "Bengaluru", lat: 12.9781, lon: 77.5695 },
  { code: "MAS", name: "MGR Chennai Ctrl", city: "Chennai", lat: 13.0827, lon: 80.2757 },
  { code: "JP", name: "Jaipur Jn", city: "Jaipur", lat: 26.9196, lon: 75.7878 },
  { code: "ADI", name: "Ahmedabad Jn", city: "Ahmedabad", lat: 23.0265, lon: 72.6012 },
  { code: "UDZ", name: "Udaipur City", city: "Udaipur", lat: 24.5713, lon: 73.6997 },
  { code: "ERS", name: "Ernakulam Jn", city: "Kochi", lat: 9.9693, lon: 76.2903 },
  { code: "CDG", name: "Chandigarh Jn", city: "Chandigarh", lat: 30.7016, lon: 76.8213 },
  { code: "YNRK", name: "Yog Nagari Rishikesh", city: "Rishikesh", lat: 30.1033, lon: 78.2948 },
  { code: "KOTA", name: "Kota Jn", city: "Kota", lat: 25.2232, lon: 75.8819 },
  { code: "JHS", name: "VGL Jhansi Jn", city: "Jhansi", lat: 25.4484, lon: 78.5567 },
  { code: "BPL", name: "Bhopal Jn", city: "Bhopal", lat: 23.2678, lon: 77.413 },
  { code: "NGP", name: "Nagpur Jn", city: "Nagpur", lat: 21.1523, lon: 79.0888 },
  { code: "PUNE", name: "Pune Jn", city: "Pune", lat: 18.5289, lon: 73.8744 },
];

export const SEED_FLIGHTS = [
  {
    id: 1,
    airline: "IndiGo",
    airlineCode: "6E",
    flightNumber: "6E-2045",
    fromCode: "DEL",
    fromCity: "New Delhi",
    fromAirport: "Indira Gandhi Intl (T3)",
    toCode: "BOM",
    toCity: "Mumbai",
    toAirport: "Chhatrapati Shivaji Intl (T2)",
    departureTime: "06:15",
    arrivalTime: "08:25",
    durationMins: 130,
    stops: 0,
    stopInfo: "Non-stop",
    cabinClasses: ["Economy", "Premium Economy", "Business"],
    baseFare: 4899,
    baggageCheckin: "15kg Check-in",
    baggageCabin: "7kg Cabin",
    seatsLeft: 14,
    aircraft: "Airbus A320neo",
  },
  {
    id: 2,
    airline: "Air India",
    airlineCode: "AI",
    flightNumber: "AI-865",
    fromCode: "DEL",
    fromCity: "New Delhi",
    fromAirport: "Indira Gandhi Intl (T3)",
    toCode: "BOM",
    toCity: "Mumbai",
    toAirport: "Chhatrapati Shivaji Intl (T2)",
    departureTime: "09:30",
    arrivalTime: "11:45",
    durationMins: 135,
    stops: 0,
    stopInfo: "Non-stop",
    cabinClasses: ["Economy", "Premium Economy", "Business"],
    baseFare: 5650,
    baggageCheckin: "20kg Check-in",
    baggageCabin: "7kg Cabin",
    seatsLeft: 9,
    aircraft: "Airbus A321neo",
  },
  {
    id: 3,
    airline: "Akasa Air",
    airlineCode: "QP",
    flightNumber: "QP-1124",
    fromCode: "DEL",
    fromCity: "New Delhi",
    fromAirport: "Indira Gandhi Intl (T2)",
    toCode: "BOM",
    toCity: "Mumbai",
    toAirport: "Chhatrapati Shivaji Intl (T1)",
    departureTime: "14:20",
    arrivalTime: "16:35",
    durationMins: 135,
    stops: 0,
    stopInfo: "Non-stop",
    cabinClasses: ["Economy", "Premium Economy"],
    baseFare: 4499,
    baggageCheckin: "15kg Check-in",
    baggageCabin: "7kg Cabin",
    seatsLeft: 19,
    aircraft: "Boeing 737 MAX",
  },
  {
    id: 4,
    airline: "Vistara",
    airlineCode: "UK",
    flightNumber: "UK-945",
    fromCode: "DEL",
    fromCity: "New Delhi",
    fromAirport: "Indira Gandhi Intl (T3)",
    toCode: "BOM",
    toCity: "Mumbai",
    toAirport: "Chhatrapati Shivaji Intl (T2)",
    departureTime: "18:50",
    arrivalTime: "21:05",
    durationMins: 135,
    stops: 0,
    stopInfo: "Non-stop",
    cabinClasses: ["Economy", "Premium Economy", "Business"],
    baseFare: 6190,
    baggageCheckin: "20kg Check-in",
    baggageCabin: "7kg Cabin",
    seatsLeft: 6,
    aircraft: "Airbus A321neo",
  },
  {
    id: 5,
    airline: "IndiGo",
    airlineCode: "6E",
    flightNumber: "6E-6182",
    fromCode: "DEL",
    fromCity: "New Delhi",
    fromAirport: "Indira Gandhi Intl (T2)",
    toCode: "BOM",
    toCity: "Mumbai",
    toAirport: "Chhatrapati Shivaji Intl (T2)",
    departureTime: "12:10",
    arrivalTime: "16:15",
    durationMins: 245,
    stops: 1,
    stopInfo: "1 Stop via AMD (50m)",
    cabinClasses: ["Economy", "Premium Economy"],
    baseFare: 4150,
    baggageCheckin: "15kg Check-in",
    baggageCabin: "7kg Cabin",
    seatsLeft: 22,
    aircraft: "Airbus A320neo",
  },
  {
    id: 6,
    airline: "IndiGo",
    airlineCode: "6E",
    flightNumber: "6E-2134",
    fromCode: "DEL",
    fromCity: "New Delhi",
    fromAirport: "Indira Gandhi Intl (T3)",
    toCode: "GOI",
    toCity: "Goa",
    toAirport: "Dabolim Intl Airport",
    departureTime: "07:45",
    arrivalTime: "10:20",
    durationMins: 155,
    stops: 0,
    stopInfo: "Non-stop",
    cabinClasses: ["Economy", "Premium Economy"],
    baseFare: 5299,
    baggageCheckin: "15kg Check-in",
    baggageCabin: "7kg Cabin",
    seatsLeft: 11,
    aircraft: "Airbus A320neo",
  },
  {
    id: 7,
    airline: "Air India",
    airlineCode: "AI",
    flightNumber: "AI-883",
    fromCode: "DEL",
    fromCity: "New Delhi",
    fromAirport: "Indira Gandhi Intl (T3)",
    toCode: "GOI",
    toCity: "Goa",
    toAirport: "Manohar Intl (Mopa)",
    departureTime: "13:15",
    arrivalTime: "15:55",
    durationMins: 160,
    stops: 0,
    stopInfo: "Non-stop",
    cabinClasses: ["Economy", "Premium Economy", "Business"],
    baseFare: 5890,
    baggageCheckin: "20kg Check-in",
    baggageCabin: "7kg Cabin",
    seatsLeft: 7,
    aircraft: "Airbus A320neo",
  },
  {
    id: 8,
    airline: "Akasa Air",
    airlineCode: "QP",
    flightNumber: "QP-1356",
    fromCode: "BOM",
    fromCity: "Mumbai",
    fromAirport: "Chhatrapati Shivaji Intl (T1)",
    toCode: "GOI",
    toCity: "Goa",
    toAirport: "Manohar Intl (Mopa)",
    departureTime: "08:10",
    arrivalTime: "09:25",
    durationMins: 75,
    stops: 0,
    stopInfo: "Non-stop",
    cabinClasses: ["Economy", "Premium Economy"],
    baseFare: 3299,
    baggageCheckin: "15kg Check-in",
    baggageCabin: "7kg Cabin",
    seatsLeft: 18,
    aircraft: "Boeing 737 MAX",
  },
  {
    id: 9,
    airline: "Vistara",
    airlineCode: "UK",
    flightNumber: "UK-841",
    fromCode: "BOM",
    fromCity: "Mumbai",
    fromAirport: "Chhatrapati Shivaji Intl (T2)",
    toCode: "GOI",
    toCity: "Goa",
    toAirport: "Dabolim Intl Airport",
    departureTime: "17:30",
    arrivalTime: "18:50",
    durationMins: 80,
    stops: 0,
    stopInfo: "Non-stop",
    cabinClasses: ["Economy", "Premium Economy", "Business"],
    baseFare: 3890,
    baggageCheckin: "20kg Check-in",
    baggageCabin: "7kg Cabin",
    seatsLeft: 8,
    aircraft: "Airbus A320neo",
  },
  {
    id: 10,
    airline: "IndiGo",
    airlineCode: "6E",
    flightNumber: "6E-5092",
    fromCode: "LKO",
    fromCity: "Lucknow",
    fromAirport: "Chaudhary Charan Singh Intl",
    toCode: "DEL",
    toCity: "New Delhi",
    toAirport: "Indira Gandhi Intl (T2)",
    departureTime: "07:20",
    arrivalTime: "08:35",
    durationMins: 75,
    stops: 0,
    stopInfo: "Non-stop",
    cabinClasses: ["Economy", "Premium Economy"],
    baseFare: 3199,
    baggageCheckin: "15kg Check-in",
    baggageCabin: "7kg Cabin",
    seatsLeft: 16,
    aircraft: "Airbus A320neo",
  },
  {
    id: 11,
    airline: "Air India",
    airlineCode: "AI",
    flightNumber: "AI-412",
    fromCode: "LKO",
    fromCity: "Lucknow",
    fromAirport: "Chaudhary Charan Singh Intl",
    toCode: "BOM",
    toCity: "Mumbai",
    toAirport: "Chhatrapati Shivaji Intl (T2)",
    departureTime: "11:05",
    arrivalTime: "13:25",
    durationMins: 140,
    stops: 0,
    stopInfo: "Non-stop",
    cabinClasses: ["Economy", "Premium Economy", "Business"],
    baseFare: 4799,
    baggageCheckin: "20kg Check-in",
    baggageCabin: "7kg Cabin",
    seatsLeft: 10,
    aircraft: "Airbus A320neo",
  },
  {
    id: 12,
    airline: "Akasa Air",
    airlineCode: "QP",
    flightNumber: "QP-1522",
    fromCode: "LKO",
    fromCity: "Lucknow",
    fromAirport: "Chaudhary Charan Singh Intl",
    toCode: "BLR",
    toCity: "Bengaluru",
    toAirport: "Kempegowda Intl (T1)",
    departureTime: "16:40",
    arrivalTime: "19:15",
    durationMins: 155,
    stops: 0,
    stopInfo: "Non-stop",
    cabinClasses: ["Economy", "Premium Economy"],
    baseFare: 5199,
    baggageCheckin: "15kg Check-in",
    baggageCabin: "7kg Cabin",
    seatsLeft: 12,
    aircraft: "Boeing 737 MAX",
  },
  {
    id: 13,
    airline: "IndiGo",
    airlineCode: "6E",
    flightNumber: "6E-6412",
    fromCode: "DEL",
    fromCity: "New Delhi",
    fromAirport: "Indira Gandhi Intl (T3)",
    toCode: "SXR",
    toCity: "Srinagar",
    toAirport: "Sheikh ul-Alam Intl",
    departureTime: "08:30",
    arrivalTime: "10:00",
    durationMins: 90,
    stops: 0,
    stopInfo: "Non-stop",
    cabinClasses: ["Economy", "Premium Economy"],
    baseFare: 4699,
    baggageCheckin: "15kg Check-in",
    baggageCabin: "7kg Cabin",
    seatsLeft: 9,
    aircraft: "Airbus A320neo",
  },
  {
    id: 14,
    airline: "Vistara",
    airlineCode: "UK",
    flightNumber: "UK-611",
    fromCode: "DEL",
    fromCity: "New Delhi",
    fromAirport: "Indira Gandhi Intl (T3)",
    toCode: "SXR",
    toCity: "Srinagar",
    toAirport: "Sheikh ul-Alam Intl",
    departureTime: "11:45",
    arrivalTime: "13:15",
    durationMins: 90,
    stops: 0,
    stopInfo: "Non-stop",
    cabinClasses: ["Economy", "Premium Economy", "Business"],
    baseFare: 5499,
    baggageCheckin: "20kg Check-in",
    baggageCabin: "7kg Cabin",
    seatsLeft: 5,
    aircraft: "Airbus A320neo",
  },
  {
    id: 15,
    airline: "IndiGo",
    airlineCode: "6E",
    flightNumber: "6E-2189",
    fromCode: "DEL",
    fromCity: "New Delhi",
    fromAirport: "Indira Gandhi Intl (T3)",
    toCode: "BLR",
    toCity: "Bengaluru",
    toAirport: "Kempegowda Intl (T1)",
    departureTime: "06:50",
    arrivalTime: "09:40",
    durationMins: 170,
    stops: 0,
    stopInfo: "Non-stop",
    cabinClasses: ["Economy", "Premium Economy"],
    baseFare: 5350,
    baggageCheckin: "15kg Check-in",
    baggageCabin: "7kg Cabin",
    seatsLeft: 13,
    aircraft: "Airbus A321neo",
  },
  {
    id: 16,
    airline: "Air India",
    airlineCode: "AI",
    flightNumber: "AI-506",
    fromCode: "DEL",
    fromCity: "New Delhi",
    fromAirport: "Indira Gandhi Intl (T3)",
    toCode: "BLR",
    toCity: "Bengaluru",
    toAirport: "Kempegowda Intl (T2)",
    departureTime: "19:25",
    arrivalTime: "22:15",
    durationMins: 170,
    stops: 0,
    stopInfo: "Non-stop",
    cabinClasses: ["Economy", "Premium Economy", "Business"],
    baseFare: 6050,
    baggageCheckin: "20kg Check-in",
    baggageCabin: "7kg Cabin",
    seatsLeft: 8,
    aircraft: "Airbus A321neo",
  },
];

export const SEED_TRAINS = [
  {
    id: 1,
    trainNumber: "12556",
    trainName: "Gorakhdham SF Express",
    trainType: "Superfast",
    fromCode: "NDLS",
    fromStation: "New Delhi",
    toCode: "GKP",
    toStation: "Gorakhpur Jn",
    departureTime: "21:25",
    arrivalTime: "09:35",
    durationMins: 730,
    distanceKm: 778,
    runningDays: ["M", "T", "W", "T", "F", "S", "S"],
    pantryAvailable: true,
    coaches: [
      { code: "SL", name: "Sleeper", fare: 435, status: "AVL 42", availability: "available" },
      { code: "3E", name: "AC 3 Economy", fare: 1045, status: "AVL 18", availability: "available" },
      { code: "3A", name: "AC 3 Tier", fare: 1160, status: "AVL 14", availability: "available" },
      { code: "2A", name: "AC 2 Tier", fare: 1645, status: "WL 4", availability: "waitlist" },
      { code: "1A", name: "First AC", fare: 2780, status: "AVL 3", availability: "available" },
    ],
    stops: [
      { stopOrder: 1, stationCode: "NDLS", stationName: "New Delhi", arrivalTime: "Source", departureTime: "21:25", haltMins: 0, dayNumber: 1, distanceKm: 0, platform: "PF 12" },
      { stopOrder: 2, stationCode: "CNB", stationName: "Kanpur Central", arrivalTime: "02:55", departureTime: "03:00", haltMins: 5, dayNumber: 2, distanceKm: 440, platform: "PF 3" },
      { stopOrder: 3, stationCode: "ON", stationName: "Unnao Jn", arrivalTime: "03:24", departureTime: "03:26", haltMins: 2, dayNumber: 2, distanceKm: 458, platform: "PF 2" },
      { stopOrder: 4, stationCode: "LKO", stationName: "Lucknow NR", arrivalTime: "04:30", departureTime: "04:40", haltMins: 10, dayNumber: 2, distanceKm: 513, platform: "PF 4" },
      { stopOrder: 5, stationCode: "BBK", stationName: "Barabanki Jn", arrivalTime: "05:25", departureTime: "05:27", haltMins: 2, dayNumber: 2, distanceKm: 541, platform: "PF 1" },
      { stopOrder: 6, stationCode: "GD", stationName: "Gonda Jn", arrivalTime: "06:55", departureTime: "07:00", haltMins: 5, dayNumber: 2, distanceKm: 629, platform: "PF 2" },
      { stopOrder: 7, stationCode: "BST", stationName: "Basti", arrivalTime: "08:12", departureTime: "08:15", haltMins: 3, dayNumber: 2, distanceKm: 718, platform: "PF 1" },
      { stopOrder: 8, stationCode: "KLD", stationName: "Khalilabad", arrivalTime: "08:42", departureTime: "08:44", haltMins: 2, dayNumber: 2, distanceKm: 744, platform: "PF 2" },
      { stopOrder: 9, stationCode: "GKP", stationName: "Gorakhpur Jn", arrivalTime: "09:35", departureTime: "Dest.", haltMins: 0, dayNumber: 2, distanceKm: 778, platform: "PF 9" },
    ],
  },
  {
    id: 2,
    trainNumber: "22436",
    trainName: "Vande Bharat Express",
    trainType: "Vande Bharat",
    fromCode: "NDLS",
    fromStation: "New Delhi",
    toCode: "BSB",
    toStation: "Varanasi Jn",
    departureTime: "06:00",
    arrivalTime: "14:00",
    durationMins: 480,
    distanceKm: 759,
    runningDays: ["T", "W", "T", "F", "S", "S"],
    pantryAvailable: true,
    coaches: [
      { code: "CC", name: "AC Chair Car", fare: 1750, status: "AVL 36", availability: "available" },
      { code: "EC", name: "Exec. Chair Car", fare: 3310, status: "AVL 8", availability: "available" },
    ],
    stops: [
      { stopOrder: 1, stationCode: "NDLS", stationName: "New Delhi", arrivalTime: "Source", departureTime: "06:00", haltMins: 0, dayNumber: 1, distanceKm: 0, platform: "PF 16" },
      { stopOrder: 2, stationCode: "CNB", stationName: "Kanpur Central", arrivalTime: "10:08", departureTime: "10:10", haltMins: 2, dayNumber: 1, distanceKm: 440, platform: "PF 1" },
      { stopOrder: 3, stationCode: "PRYJ", stationName: "Prayagraj Jn", arrivalTime: "12:08", departureTime: "12:10", haltMins: 2, dayNumber: 1, distanceKm: 635, platform: "PF 6" },
      { stopOrder: 4, stationCode: "BSB", stationName: "Varanasi Jn", arrivalTime: "14:00", departureTime: "Dest.", haltMins: 0, dayNumber: 1, distanceKm: 759, platform: "PF 1" },
    ],
  },
  {
    id: 3,
    trainNumber: "12004",
    trainName: "Lucknow Swarna Shatabdi",
    trainType: "Shatabdi",
    fromCode: "NDLS",
    fromStation: "New Delhi",
    toCode: "LKO",
    toStation: "Lucknow NR",
    departureTime: "06:10",
    arrivalTime: "12:55",
    durationMins: 405,
    distanceKm: 513,
    runningDays: ["M", "T", "W", "T", "F", "S", "S"],
    pantryAvailable: true,
    coaches: [
      { code: "CC", name: "AC Chair Car", fare: 1255, status: "AVL 58", availability: "available" },
      { code: "EC", name: "Exec. Chair Car", fare: 2195, status: "AVL 11", availability: "available" },
    ],
    stops: [
      { stopOrder: 1, stationCode: "NDLS", stationName: "New Delhi", arrivalTime: "Source", departureTime: "06:10", haltMins: 0, dayNumber: 1, distanceKm: 0, platform: "PF 1" },
      { stopOrder: 2, stationCode: "GZB", stationName: "Ghaziabad Jn", arrivalTime: "06:38", departureTime: "06:40", haltMins: 2, dayNumber: 1, distanceKm: 25, platform: "PF 4" },
      { stopOrder: 3, stationCode: "ALJN", stationName: "Aligarh Jn", arrivalTime: "07:50", departureTime: "07:52", haltMins: 2, dayNumber: 1, distanceKm: 131, platform: "PF 3" },
      { stopOrder: 4, stationCode: "TDL", stationName: "Tundla Jn", arrivalTime: "08:45", departureTime: "08:47", haltMins: 2, dayNumber: 1, distanceKm: 209, platform: "PF 5" },
      { stopOrder: 5, stationCode: "ETW", stationName: "Etawah Jn", arrivalTime: "09:42", departureTime: "09:44", haltMins: 2, dayNumber: 1, distanceKm: 301, platform: "PF 2" },
      { stopOrder: 6, stationCode: "CNB", stationName: "Kanpur Central", arrivalTime: "11:23", departureTime: "11:28", haltMins: 5, dayNumber: 1, distanceKm: 440, platform: "PF 1" },
      { stopOrder: 7, stationCode: "LKO", stationName: "Lucknow NR", arrivalTime: "12:55", departureTime: "Dest.", haltMins: 0, dayNumber: 1, distanceKm: 513, platform: "PF 1" },
    ],
  },
  {
    id: 4,
    trainNumber: "12230",
    trainName: "Lucknow Mail SF Exp",
    trainType: "Superfast",
    fromCode: "NDLS",
    fromStation: "New Delhi",
    toCode: "LKO",
    toStation: "Lucknow NR",
    departureTime: "22:00",
    arrivalTime: "06:45",
    durationMins: 525,
    distanceKm: 493,
    runningDays: ["M", "T", "W", "T", "F", "S", "S"],
    pantryAvailable: false,
    coaches: [
      { code: "SL", name: "Sleeper", fare: 325, status: "AVL 27", availability: "available" },
      { code: "3E", name: "AC 3 Economy", fare: 785, status: "AVL 22", availability: "available" },
      { code: "3A", name: "AC 3 Tier", fare: 865, status: "AVL 16", availability: "available" },
      { code: "2A", name: "AC 2 Tier", fare: 1220, status: "RAC 6", availability: "rac" },
      { code: "1A", name: "First AC", fare: 2045, status: "AVL 4", availability: "available" },
    ],
    stops: [
      { stopOrder: 1, stationCode: "NDLS", stationName: "New Delhi", arrivalTime: "Source", departureTime: "22:00", haltMins: 0, dayNumber: 1, distanceKm: 0, platform: "PF 14" },
      { stopOrder: 2, stationCode: "GZB", stationName: "Ghaziabad Jn", arrivalTime: "22:41", departureTime: "22:43", haltMins: 2, dayNumber: 1, distanceKm: 25, platform: "PF 2" },
      { stopOrder: 3, stationCode: "HPU", stationName: "Hapur Jn", arrivalTime: "23:18", departureTime: "23:20", haltMins: 2, dayNumber: 1, distanceKm: 62, platform: "PF 1" },
      { stopOrder: 4, stationCode: "MB", stationName: "Moradabad Jn", arrivalTime: "00:50", departureTime: "00:58", haltMins: 8, dayNumber: 2, distanceKm: 166, platform: "PF 3" },
      { stopOrder: 5, stationCode: "BE", stationName: "Bareilly Jn", arrivalTime: "02:18", departureTime: "02:20", haltMins: 2, dayNumber: 2, distanceKm: 257, platform: "PF 2" },
      { stopOrder: 6, stationCode: "SPN", stationName: "Shahjahanpur", arrivalTime: "03:24", departureTime: "03:26", haltMins: 2, dayNumber: 2, distanceKm: 327, platform: "PF 1" },
      { stopOrder: 7, stationCode: "HRI", stationName: "Hardoi", arrivalTime: "04:15", departureTime: "04:17", haltMins: 2, dayNumber: 2, distanceKm: 391, platform: "PF 2" },
      { stopOrder: 8, stationCode: "LKO", stationName: "Lucknow NR", arrivalTime: "06:45", departureTime: "Dest.", haltMins: 0, dayNumber: 2, distanceKm: 493, platform: "PF 1" },
    ],
  },
  {
    id: 5,
    trainNumber: "12952",
    trainName: "Mumbai Tejas Rajdhani",
    trainType: "Rajdhani",
    fromCode: "NDLS",
    fromStation: "New Delhi",
    toCode: "BCT",
    toStation: "Mumbai Central",
    departureTime: "16:55",
    arrivalTime: "08:35",
    durationMins: 940,
    distanceKm: 1386,
    runningDays: ["M", "T", "W", "T", "F", "S", "S"],
    pantryAvailable: true,
    coaches: [
      { code: "3A", name: "AC 3 Tier", fare: 2890, status: "AVL 19", availability: "available" },
      { code: "2A", name: "AC 2 Tier", fare: 3980, status: "AVL 9", availability: "available" },
      { code: "1A", name: "First AC", fare: 4920, status: "WL 2", availability: "waitlist" },
    ],
    stops: [
      { stopOrder: 1, stationCode: "NDLS", stationName: "New Delhi", arrivalTime: "Source", departureTime: "16:55", haltMins: 0, dayNumber: 1, distanceKm: 0, platform: "PF 3" },
      { stopOrder: 2, stationCode: "KOTA", stationName: "Kota Jn", arrivalTime: "21:30", departureTime: "21:40", haltMins: 10, dayNumber: 1, distanceKm: 465, platform: "PF 1" },
      { stopOrder: 3, stationCode: "RTM", stationName: "Ratlam Jn", arrivalTime: "00:27", departureTime: "00:30", haltMins: 3, dayNumber: 2, distanceKm: 732, platform: "PF 4" },
      { stopOrder: 4, stationCode: "BRC", stationName: "Vadodara Jn", arrivalTime: "03:40", departureTime: "03:50", haltMins: 10, dayNumber: 2, distanceKm: 993, platform: "PF 2" },
      { stopOrder: 5, stationCode: "ST", stationName: "Surat", arrivalTime: "05:13", departureTime: "05:18", haltMins: 5, dayNumber: 2, distanceKm: 1122, platform: "PF 1" },
      { stopOrder: 6, stationCode: "BVI", stationName: "Borivali", arrivalTime: "07:53", departureTime: "07:55", haltMins: 2, dayNumber: 2, distanceKm: 1356, platform: "PF 6" },
      { stopOrder: 7, stationCode: "BCT", stationName: "Mumbai Central", arrivalTime: "08:35", departureTime: "Dest.", haltMins: 0, dayNumber: 2, distanceKm: 1386, platform: "PF 4" },
    ],
  },
  {
    id: 6,
    trainNumber: "22229",
    trainName: "CSMT Madgaon Vande Bharat",
    trainType: "Vande Bharat",
    fromCode: "BCT",
    fromStation: "Mumbai Central",
    toCode: "MAO",
    toStation: "Madgaon Jn",
    departureTime: "05:25",
    arrivalTime: "13:10",
    durationMins: 465,
    distanceKm: 586,
    runningDays: ["M", "T", "W", "T", "S", "S"],
    pantryAvailable: true,
    coaches: [
      { code: "CC", name: "AC Chair Car", fare: 1625, status: "AVL 44", availability: "available" },
      { code: "EC", name: "Exec. Chair Car", fare: 2990, status: "AVL 7", availability: "available" },
    ],
    stops: [
      { stopOrder: 1, stationCode: "BCT", stationName: "Mumbai Central", arrivalTime: "Source", departureTime: "05:25", haltMins: 0, dayNumber: 1, distanceKm: 0, platform: "PF 7" },
      { stopOrder: 2, stationCode: "TNA", stationName: "Thane", arrivalTime: "05:50", departureTime: "05:52", haltMins: 2, dayNumber: 1, distanceKm: 33, platform: "PF 5" },
      { stopOrder: 3, stationCode: "PNVL", stationName: "Panvel", arrivalTime: "06:30", departureTime: "06:32", haltMins: 2, dayNumber: 1, distanceKm: 69, platform: "PF 6" },
      { stopOrder: 4, stationCode: "KHED", stationName: "Khed", arrivalTime: "08:40", departureTime: "08:42", haltMins: 2, dayNumber: 1, distanceKm: 241, platform: "PF 1" },
      { stopOrder: 5, stationCode: "RN", stationName: "Ratnagiri", arrivalTime: "10:00", departureTime: "10:05", haltMins: 5, dayNumber: 1, distanceKm: 355, platform: "PF 2" },
      { stopOrder: 6, stationCode: "KKW", stationName: "Kankavali", arrivalTime: "11:32", departureTime: "11:34", haltMins: 2, dayNumber: 1, distanceKm: 470, platform: "PF 1" },
      { stopOrder: 7, stationCode: "THVM", stationName: "Thivim", arrivalTime: "12:25", departureTime: "12:27", haltMins: 2, dayNumber: 1, distanceKm: 540, platform: "PF 1" },
      { stopOrder: 8, stationCode: "MAO", stationName: "Madgaon Jn", arrivalTime: "13:10", departureTime: "Dest.", haltMins: 0, dayNumber: 1, distanceKm: 586, platform: "PF 1" },
    ],
  },
  {
    id: 7,
    trainNumber: "12302",
    trainName: "Howrah Rajdhani Express",
    trainType: "Rajdhani",
    fromCode: "NDLS",
    fromStation: "New Delhi",
    toCode: "HWH",
    toStation: "Howrah Jn",
    departureTime: "16:50",
    arrivalTime: "09:55",
    durationMins: 1025,
    distanceKm: 1451,
    runningDays: ["M", "T", "W", "T", "S", "S"],
    pantryAvailable: true,
    coaches: [
      { code: "3A", name: "AC 3 Tier", fare: 2965, status: "AVL 24", availability: "available" },
      { code: "2A", name: "AC 2 Tier", fare: 4120, status: "AVL 12", availability: "available" },
      { code: "1A", name: "First AC", fare: 5110, status: "AVL 3", availability: "available" },
    ],
    stops: [
      { stopOrder: 1, stationCode: "NDLS", stationName: "New Delhi", arrivalTime: "Source", departureTime: "16:50", haltMins: 0, dayNumber: 1, distanceKm: 0, platform: "PF 16" },
      { stopOrder: 2, stationCode: "CNB", stationName: "Kanpur Central", arrivalTime: "21:32", departureTime: "21:37", haltMins: 5, dayNumber: 1, distanceKm: 440, platform: "PF 1" },
      { stopOrder: 3, stationCode: "PRYJ", stationName: "Prayagraj Jn", arrivalTime: "23:43", departureTime: "23:45", haltMins: 2, dayNumber: 1, distanceKm: 635, platform: "PF 1" },
      { stopOrder: 4, stationCode: "DDU", stationName: "Pt. DD Upadhyaya Jn", arrivalTime: "01:28", departureTime: "01:38", haltMins: 10, dayNumber: 2, distanceKm: 787, platform: "PF 3" },
      { stopOrder: 5, stationCode: "GAYA", stationName: "Gaya Jn", arrivalTime: "03:45", departureTime: "03:50", haltMins: 5, dayNumber: 2, distanceKm: 991, platform: "PF 1" },
      { stopOrder: 6, stationCode: "DHN", stationName: "Dhanbad Jn", arrivalTime: "06:25", departureTime: "06:30", haltMins: 5, dayNumber: 2, distanceKm: 1190, platform: "PF 2" },
      { stopOrder: 7, stationCode: "HWH", stationName: "Howrah Jn", arrivalTime: "09:55", departureTime: "Dest.", haltMins: 0, dayNumber: 2, distanceKm: 1451, platform: "PF 9" },
    ],
  },
];

// ---------------------------------------------------------------------------
// Helpers: Distance, Deterministic Hash, Time Formatting
// ---------------------------------------------------------------------------
function hashString(str) {
  let h = 2166136261;
  for (let i = 0; i < str.length; i += 1) {
    h ^= str.charCodeAt(i);
    h = Math.imul(h, 16777619);
  }
  return Math.abs(h >>> 0);
}

function haversineKm(a, b) {
  const toRad = (deg) => (deg * Math.PI) / 180;
  const R = 6371;
  const dLat = toRad(b.lat - a.lat);
  const dLon = toRad(b.lon - a.lon);
  const sinLat = Math.sin(dLat / 2);
  const sinLon = Math.sin(dLon / 2);
  const h = sinLat * sinLat + Math.cos(toRad(a.lat)) * Math.cos(toRad(b.lat)) * sinLon * sinLon;
  return Math.max(180, Math.round(2 * R * Math.asin(Math.sqrt(h))));
}

function addMinutesToClock(startMins, deltaMins) {
  const total = startMins + deltaMins;
  const dayNumber = Math.floor(total / 1440) + 1;
  const rem = ((total % 1440) + 1440) % 1440;
  const hh = String(Math.floor(rem / 60)).padStart(2, "0");
  const mm = String(rem % 60).padStart(2, "0");
  return { time: `${hh}:${mm}`, dayNumber };
}

export function formatDuration(mins) {
  const m = Math.max(0, Math.round(Number(mins) || 0));
  const h = Math.floor(m / 60);
  const r = m % 60;
  return `${h}h ${String(r).padStart(2, "0")}m`;
}

export function resolveAirport(query, fallbackCode = "DEL") {
  const raw = String(query || "").trim();
  if (!raw) {
    return INDIAN_AIRPORTS.find((a) => a.code === fallbackCode) || INDIAN_AIRPORTS[0];
  }
  const upper = raw.toUpperCase();
  const codePrefix = upper.split(/[\s-]/)[0];
  const exact = INDIAN_AIRPORTS.find(
    (a) =>
      a.code === codePrefix ||
      a.code === upper ||
      a.city.toLowerCase() === raw.toLowerCase(),
  );
  if (exact) return exact;

  const partial = INDIAN_AIRPORTS.find(
    (a) =>
      a.city.toLowerCase().includes(raw.toLowerCase()) ||
      a.airport.toLowerCase().includes(raw.toLowerCase()),
  );
  if (partial) return partial;

  const customCode = raw.replace(/[^A-Za-z]/g, "").slice(0, 3).toUpperCase() || fallbackCode;
  return {
    code: customCode,
    city: raw.split("-")[0].trim(),
    airport: `${raw.split("-")[0].trim()} Intl Airport`,
    lat: 23.2 + (hashString(customCode) % 9),
    lon: 74.1 + (hashString(customCode + "x") % 11),
  };
}

export function resolveStation(query, fallbackCode = "NDLS") {
  const raw = String(query || "").trim();
  if (!raw) {
    return INDIAN_STATIONS.find((s) => s.code === fallbackCode) || INDIAN_STATIONS[0];
  }
  const upper = raw.toUpperCase();
  const codePrefix = upper.split(/[\s-]/)[0];
  const exact = INDIAN_STATIONS.find(
    (s) =>
      s.code === codePrefix ||
      s.code === upper ||
      s.city.toLowerCase() === raw.toLowerCase() ||
      s.name.toLowerCase() === raw.toLowerCase(),
  );
  if (exact) return exact;

  const partial = INDIAN_STATIONS.find(
    (s) =>
      s.name.toLowerCase().includes(raw.toLowerCase()) ||
      s.city.toLowerCase().includes(raw.toLowerCase()),
  );
  if (partial) return partial;

  const customCode = raw.replace(/[^A-Za-z]/g, "").slice(0, 4).toUpperCase() || fallbackCode;
  const cleanName = raw.replace(/^[A-Z]{2,5}\s*[-–]\s*/i, "").trim() || raw;
  return {
    code: customCode,
    name: cleanName.includes("Jn") ? cleanName : `${cleanName} Jn`,
    city: cleanName,
    lat: 22.5 + (hashString(customCode) % 8),
    lon: 75.5 + (hashString(customCode + "y") % 10),
  };
}

// ---------------------------------------------------------------------------
// Row Normalizers (Supabase snake_case -> Frontend camelCase)
// ---------------------------------------------------------------------------
export function normalizeFlightRow(row) {
  const durationMins = Number(row.duration_mins ?? row.durationMins ?? 130);
  const baseFare = Number(row.base_fare ?? row.baseFare ?? 4500);
  return {
    id: row.id,
    airline: row.airline || "IndiGo",
    airlineCode: row.airline_code ?? row.airlineCode ?? "6E",
    flightNumber: row.flight_number ?? row.flightNumber ?? "6E-2001",
    fromCode: row.from_code ?? row.fromCode ?? "DEL",
    fromCity: row.from_city ?? row.fromCity ?? "New Delhi",
    fromAirport: row.from_airport ?? row.fromAirport ?? "Indira Gandhi Intl",
    toCode: row.to_code ?? row.toCode ?? "BOM",
    toCity: row.to_city ?? row.toCity ?? "Mumbai",
    toAirport: row.to_airport ?? row.toAirport ?? "Chhatrapati Shivaji Intl",
    departureTime: row.departure_time ?? row.departureTime ?? "07:00",
    arrivalTime: row.arrival_time ?? row.arrivalTime ?? "09:15",
    durationMins,
    durationFormatted: formatDuration(durationMins),
    stops: Number(row.stops ?? 0),
    stopInfo: row.stop_info ?? row.stopInfo ?? "Non-stop",
    cabinClasses: Array.isArray(row.cabin_classes ?? row.cabinClasses)
      ? row.cabin_classes ?? row.cabinClasses
      : ["Economy", "Premium Economy", "Business"],
    baseFare,
    baggageCheckin: row.baggage_checkin ?? row.baggageCheckin ?? "15kg Check-in",
    baggageCabin: row.baggage_cabin ?? row.baggageCabin ?? "7kg Cabin",
    seatsLeft: Number(row.seats_left ?? row.seatsLeft ?? 12),
    aircraft: row.aircraft || "Airbus A320neo",
  };
}

export function normalizeTrainStopRow(row) {
  return {
    stopOrder: Number(row.stop_order ?? row.stopOrder ?? 1),
    stationCode: row.station_code ?? row.stationCode ?? "",
    stationName: row.station_name ?? row.stationName ?? "",
    arrivalTime: row.arrival_time ?? row.arrivalTime ?? "--",
    departureTime: row.departure_time ?? row.departureTime ?? "--",
    haltMins: Number(row.halt_mins ?? row.haltMins ?? 0),
    dayNumber: Number(row.day_number ?? row.dayNumber ?? 1),
    distanceKm: Number(row.distance_km ?? row.distanceKm ?? 0),
    platform: row.platform || "PF 1",
  };
}

export function normalizeTrainRow(row, stops = null) {
  const durationMins = Number(row.duration_mins ?? row.durationMins ?? 480);
  const normalizedStops = Array.isArray(stops ?? row.stops ?? row.train_stops)
    ? (stops ?? row.stops ?? row.train_stops)
        .map(normalizeTrainStopRow)
        .sort((a, b) => a.stopOrder - b.stopOrder)
    : [];
  return {
    id: row.id,
    trainNumber: String(row.train_number ?? row.trainNumber ?? "12001"),
    trainName: row.train_name ?? row.trainName ?? "Superfast Express",
    trainType: row.train_type ?? row.trainType ?? "Superfast",
    fromCode: row.from_code ?? row.fromCode ?? "NDLS",
    fromStation: row.from_station ?? row.fromStation ?? "New Delhi",
    toCode: row.to_code ?? row.toCode ?? "LKO",
    toStation: row.to_station ?? row.toStation ?? "Lucknow NR",
    departureTime: row.departure_time ?? row.departureTime ?? "06:00",
    arrivalTime: row.arrival_time ?? row.arrivalTime ?? "14:00",
    durationMins,
    durationFormatted: formatDuration(durationMins),
    distanceKm: Number(row.distance_km ?? row.distanceKm ?? 520),
    runningDays: Array.isArray(row.running_days ?? row.runningDays)
      ? row.running_days ?? row.runningDays
      : ["M", "T", "W", "T", "F", "S", "S"],
    coaches: Array.isArray(row.coaches) ? row.coaches : [],
    pantryAvailable: Boolean(row.pantry_available ?? row.pantryAvailable ?? true),
    stops: normalizedStops,
  };
}

// ---------------------------------------------------------------------------
// Deterministic Fallback Generators (Guarantees Rich Live Search for ANY Route)
// ---------------------------------------------------------------------------
export function generateDeterministicFlights(fromInput, toInput) {
  const origin = resolveAirport(fromInput, "DEL");
  let dest = resolveAirport(toInput, "BOM");
  if (origin.code === dest.code) {
    dest = INDIAN_AIRPORTS.find((a) => a.code !== origin.code) || INDIAN_AIRPORTS[1];
  }

  const distKm = haversineKm(origin, dest);
  const baseFlightMins = Math.max(60, Math.min(240, Math.round(distKm / 10.5) + 32));
  const seed = hashString(`${origin.code}->${dest.code}`);
  const basePrice = Math.max(2899, Math.round((2100 + distKm * 2.55) / 50) * 50);

  const hubChoices = INDIAN_AIRPORTS.filter(
    (a) => a.code !== origin.code && a.code !== dest.code && ["DEL", "BOM", "BLR", "HYD", "AMD"].includes(a.code),
  );
  const layoverHub = hubChoices[seed % hubChoices.length] || INDIAN_AIRPORTS[0];

  const templates = [
    {
      airline: "IndiGo",
      airlineCode: "6E",
      numOffset: 2100,
      depMins: 375 + (seed % 45),
      durDelta: 0,
      stops: 0,
      stopInfo: "Non-stop",
      fareMul: 0.96,
      baggageCheckin: "15kg Check-in",
      aircraft: "Airbus A320neo",
      cabinClasses: ["Economy", "Premium Economy"],
    },
    {
      airline: "Air India",
      airlineCode: "AI",
      numOffset: 420,
      depMins: 585 + (seed % 50),
      durDelta: 5,
      stops: 0,
      stopInfo: "Non-stop",
      fareMul: 1.12,
      baggageCheckin: "20kg Check-in",
      aircraft: "Airbus A321neo",
      cabinClasses: ["Economy", "Premium Economy", "Business"],
    },
    {
      airline: "Akasa Air",
      airlineCode: "QP",
      numOffset: 1180,
      depMins: 840 + (seed % 55),
      durDelta: 5,
      stops: 0,
      stopInfo: "Non-stop",
      fareMul: 0.91,
      baggageCheckin: "15kg Check-in",
      aircraft: "Boeing 737 MAX",
      cabinClasses: ["Economy", "Premium Economy"],
    },
    {
      airline: "Vistara",
      airlineCode: "UK",
      numOffset: 760,
      depMins: 1110 + (seed % 40),
      durDelta: 10,
      stops: 0,
      stopInfo: "Non-stop",
      fareMul: 1.24,
      baggageCheckin: "20kg Check-in",
      aircraft: "Airbus A321neo",
      cabinClasses: ["Economy", "Premium Economy", "Business"],
    },
    {
      airline: "IndiGo",
      airlineCode: "6E",
      numOffset: 6320,
      depMins: 710 + (seed % 35),
      durDelta: 95,
      stops: 1,
      stopInfo: `1 Stop via ${layoverHub.code} (55m)`,
      fareMul: 0.84,
      baggageCheckin: "15kg Check-in",
      aircraft: "Airbus A320neo",
      cabinClasses: ["Economy", "Premium Economy"],
    },
  ];

  return templates.map((tpl, idx) => {
    const durationMins = baseFlightMins + tpl.durDelta;
    const dep = addMinutesToClock(tpl.depMins, 0);
    const arr = addMinutesToClock(tpl.depMins, durationMins);
    const flightNum = `${tpl.airlineCode}-${tpl.numOffset + ((seed + idx * 37) % 700)}`;
    const fare = Math.round((basePrice * tpl.fareMul) / 10) * 10 - 1;
    return normalizeFlightRow({
      id: `gen-flt-${origin.code}-${dest.code}-${idx + 1}`,
      airline: tpl.airline,
      airlineCode: tpl.airlineCode,
      flightNumber: flightNum,
      fromCode: origin.code,
      fromCity: origin.city,
      fromAirport: origin.airport,
      toCode: dest.code,
      toCity: dest.city,
      toAirport: dest.airport,
      departureTime: dep.time,
      arrivalTime: arr.time,
      durationMins,
      stops: tpl.stops,
      stopInfo: tpl.stopInfo,
      cabinClasses: tpl.cabinClasses,
      baseFare: fare,
      baggageCheckin: tpl.baggageCheckin,
      baggageCabin: "7kg Cabin",
      seatsLeft: 5 + ((seed + idx * 7) % 18),
      aircraft: tpl.aircraft,
    });
  });
}

export function generateDeterministicTrains(fromInput, toInput) {
  const origin = resolveStation(fromInput, "NDLS");
  let dest = resolveStation(toInput, "GKP");
  if (origin.code === dest.code) {
    dest = INDIAN_STATIONS.find((s) => s.code !== origin.code) || INDIAN_STATIONS[1];
  }

  const crowKm = haversineKm(origin, dest);
  const railDistKm = Math.max(210, Math.round(crowKm * 1.22));
  const seed = hashString(`${origin.code}=>${dest.code}`);

  // Pick realistic intermediate stations sorted along the geographic corridor
  const candidates = INDIAN_STATIONS.filter(
    (s) => s.code !== origin.code && s.code !== dest.code,
  )
    .map((s) => {
      const dStart = haversineKm(origin, s);
      const dEnd = haversineKm(s, dest);
      const detour = dStart + dEnd - crowKm;
      return { station: s, dStart, detour };
    })
    .sort((a, b) => a.detour - b.detour)
    .slice(0, 5)
    .sort((a, b) => a.dStart - b.dStart)
    .map((item) => item.station);

  const buildStops = (startMins, totalMins, count) => {
    const picked = candidates.slice(0, Math.max(2, Math.min(count, candidates.length)));
    const stops = [
      {
        stopOrder: 1,
        stationCode: origin.code,
        stationName: origin.name,
        arrivalTime: "Source",
        departureTime: addMinutesToClock(startMins, 0).time,
        haltMins: 0,
        dayNumber: 1,
        distanceKm: 0,
        platform: `PF ${(seed % 8) + 1}`,
      },
    ];

    picked.forEach((st, i) => {
      const frac = (i + 1) / (picked.length + 1);
      const elapsed = Math.round(totalMins * frac);
      const halt = i % 2 === 0 ? 5 : 2;
      const arr = addMinutesToClock(startMins, elapsed);
      const dep = addMinutesToClock(startMins, elapsed + halt);
      stops.push({
        stopOrder: i + 2,
        stationCode: st.code,
        stationName: st.name,
        arrivalTime: arr.time,
        departureTime: dep.time,
        haltMins: halt,
        dayNumber: arr.dayNumber,
        distanceKm: Math.round(railDistKm * frac),
        platform: `PF ${((seed + i) % 6) + 1}`,
      });
    });

    const finalArr = addMinutesToClock(startMins, totalMins);
    stops.push({
      stopOrder: picked.length + 2,
      stationCode: dest.code,
      stationName: dest.name,
      arrivalTime: finalArr.time,
      departureTime: "Dest.",
      haltMins: 0,
      dayNumber: finalArr.dayNumber,
      distanceKm: railDistKm,
      platform: `PF ${((seed + 3) % 9) + 1}`,
    });
    return stops;
  };

  const baseSL = Math.max(265, Math.round((165 + railDistKm * 0.44) / 5) * 5);
  const templates = [
    {
      num: String(22400 + (seed % 480)),
      name: `${dest.city} Vande Bharat Exp`,
      type: "Vande Bharat",
      depMins: 365 + (seed % 40),
      speedKmph: 92,
      stopCount: 3,
      days: ["M", "T", "W", "F", "S", "S"],
      coaches: [
        { code: "CC", name: "AC Chair Car", fare: Math.round(baseSL * 3.1 / 5) * 5, status: `AVL ${24 + (seed % 28)}`, availability: "available" },
        { code: "EC", name: "Exec. Chair Car", fare: Math.round(baseSL * 5.6 / 5) * 5, status: `AVL ${6 + (seed % 8)}`, availability: "available" },
      ],
    },
    {
      num: String(12500 + ((seed + 83) % 450)),
      name: `${origin.city} – ${dest.city} SF Express`,
      type: "Superfast",
      depMins: 1265 + (seed % 65),
      speedKmph: 68,
      stopCount: 5,
      days: ["M", "T", "W", "T", "F", "S", "S"],
      coaches: [
        { code: "2S", name: "Second Sitting", fare: Math.round(baseSL * 0.6 / 5) * 5, status: `AVL ${54 + (seed % 30)}`, availability: "available" },
        { code: "SL", name: "Sleeper", fare: baseSL, status: `AVL ${28 + (seed % 25)}`, availability: "available" },
        { code: "3E", name: "AC 3 Economy", fare: Math.round(baseSL * 2.25 / 5) * 5, status: `AVL ${12 + (seed % 16)}`, availability: "available" },
        { code: "3A", name: "AC 3 Tier", fare: Math.round(baseSL * 2.55 / 5) * 5, status: `AVL ${9 + (seed % 14)}`, availability: "available" },
        { code: "2A", name: "AC 2 Tier", fare: Math.round(baseSL * 3.65 / 5) * 5, status: "WL 3", availability: "waitlist" },
        { code: "1A", name: "First AC", fare: Math.round(baseSL * 6.0 / 5) * 5, status: "AVL 4", availability: "available" },
      ],
    },
    {
      num: String(12900 + ((seed + 191) % 390)),
      name: `${dest.city} Humsafar Express`,
      type: "Superfast",
      depMins: 870 + (seed % 70),
      speedKmph: 74,
      stopCount: 4,
      days: ["M", "W", "F", "S"],
      coaches: [
        { code: "SL", name: "Sleeper", fare: Math.round(baseSL * 1.05 / 5) * 5, status: "RAC 8", availability: "rac" },
        { code: "3A", name: "AC 3 Tier", fare: Math.round(baseSL * 2.65 / 5) * 5, status: `AVL ${17 + (seed % 18)}`, availability: "available" },
        { code: "2A", name: "AC 2 Tier", fare: Math.round(baseSL * 3.75 / 5) * 5, status: `AVL ${7 + (seed % 9)}`, availability: "available" },
      ],
    },
  ];

  return templates.map((tpl, idx) => {
    const durationMins = Math.max(150, Math.round((railDistKm / tpl.speedKmph) * 60));
    const dep = addMinutesToClock(tpl.depMins, 0);
    const arr = addMinutesToClock(tpl.depMins, durationMins);
    return normalizeTrainRow({
      id: `gen-trn-${origin.code}-${dest.code}-${idx + 1}`,
      trainNumber: tpl.num,
      trainName: tpl.name,
      trainType: tpl.type,
      fromCode: origin.code,
      fromStation: origin.name,
      toCode: dest.code,
      toStation: dest.name,
      departureTime: dep.time,
      arrivalTime: arr.time,
      durationMins,
      distanceKm: railDistKm,
      runningDays: tpl.days,
      pantryAvailable: true,
      coaches: tpl.coaches,
      stops: buildStops(tpl.depMins, durationMins, tpl.stopCount),
    });
  });
}

// ---------------------------------------------------------------------------
// Search Orchestrators (Filter Seed / Supabase Results + Fallback Generation)
// ---------------------------------------------------------------------------
export function searchFlightsList(sourceFlights, params = {}) {
  const fromAirport = resolveAirport(params.from || "DEL", "DEL");
  const toAirport = resolveAirport(params.to || "BOM", "BOM");
  const cabinClass = String(params.class || params.cabinClass || "Economy").trim();
  const cabinMul = getFlightCabinMultiplier(cabinClass);

  const normalized = (sourceFlights || []).map(normalizeFlightRow);
  let matches = normalized.filter(
    (f) => f.fromCode === fromAirport.code && f.toCode === toAirport.code,
  );

  let isGenerated = false;
  if (matches.length === 0) {
    matches = generateDeterministicFlights(fromAirport.code, toAirport.code);
    isGenerated = true;
  }

  // Adjust displayed per-adult fare for cabin class
  const enriched = matches.map((f) => {
    const displayFare = Math.round((f.baseFare * cabinMul) / 10) * 10;
    return {
      ...f,
      selectedCabin: cabinClass,
      displayFare,
      formattedFare: formatINR(displayFare),
    };
  });

  return {
    origin: fromAirport,
    destination: toAirport,
    isGenerated,
    flights: enriched.sort((a, b) => a.displayFare - b.displayFare),
  };
}

export function searchTrainsList(sourceTrains, params = {}) {
  const fromStation = resolveStation(params.from || "NDLS", "NDLS");
  const toStation = resolveStation(params.to || "GKP", "GKP");
  const coachFilter = String(params.class || params.coach || "ALL").toUpperCase();
  const quota = String(params.quota || "General").trim();

  const normalized = (sourceTrains || []).map((t) => normalizeTrainRow(t));
  let matches = normalized.filter(
    (t) => t.fromCode === fromStation.code && t.toCode === toStation.code,
  );

  // Also allow matching trains that pass through both origin and destination in order
  if (matches.length === 0) {
    matches = normalized.filter((t) => {
      const idxFrom = t.stops.findIndex((s) => s.stationCode === fromStation.code);
      const idxTo = t.stops.findIndex((s) => s.stationCode === toStation.code);
      return idxFrom >= 0 && idxTo > idxFrom;
    });
  }

  let isGenerated = false;
  if (matches.length === 0) {
    matches = generateDeterministicTrains(fromStation.code, toStation.code);
    isGenerated = true;
  }

  const quotaMul = quota === "Tatkal" ? 1.28 : quota === "Sr. Citizen" ? 0.9 : 1;

  const enriched = matches
    .map((t) => {
      const adjustedCoaches = t.coaches.map((c) => {
        const fare = Math.round((Number(c.fare || 500) * quotaMul) / 5) * 5;
        return {
          ...c,
          fare,
          formattedFare: formatINR(fare),
          quota,
        };
      });
      return {
        ...t,
        quota,
        coaches: adjustedCoaches,
      };
    })
    .filter((t) => {
      if (!coachFilter || coachFilter === "ALL") return true;
      return t.coaches.some((c) => c.code.toUpperCase() === coachFilter);
    });

  return {
    origin: fromStation,
    destination: toStation,
    isGenerated,
    trains: enriched,
  };
}

// ---------------------------------------------------------------------------
// Server-Side Multi-Mode Pricing & Reference / PNR Generators
// ---------------------------------------------------------------------------
export function getFlightCabinMultiplier(cabinClass = "Economy") {
  const norm = String(cabinClass || "Economy").toLowerCase();
  if (norm.includes("business")) return 2.45;
  if (norm.includes("premium")) return 1.45;
  return 1;
}

export function calculateFlightBookingPrice({
  baseFare,
  cabinClass = "Economy",
  adults = 1,
  children = 0,
  infants = 0,
  tripType = "oneway",
}) {
  const safeBase = Math.max(1500, Math.round(Number(baseFare) || 4500));
  const safeAdults = Math.max(1, Math.min(9, Math.round(Number(adults) || 1)));
  const safeChildren = Math.max(0, Math.min(9, Math.round(Number(children) || 0)));
  const safeInfants = Math.max(0, Math.min(safeAdults, Math.round(Number(infants) || 0)));
  const cabinMul = getFlightCabinMultiplier(cabinClass);
  const legMultiplier = String(tripType).toLowerCase() === "roundtrip" ? 2 : 1;

  const adultFare = Math.round((safeBase * cabinMul) / 10) * 10;
  const childFare = Math.round(adultFare * 0.78);
  const infantFare = 1250;

  const baseSubtotal =
    (safeAdults * adultFare + safeChildren * childFare + safeInfants * infantFare) * legMultiplier;
  // Airport UDF + Aviation Security Fee + GST (~12% domestic)
  const taxesAndFees = Math.round(baseSubtotal * 0.12) + 399 * (safeAdults + safeChildren);
  const totalAmount = baseSubtotal + taxesAndFees;

  return {
    unitPrice: adultFare,
    cabinClass,
    tripType: legMultiplier === 2 ? "roundtrip" : "oneway",
    adults: safeAdults,
    children: safeChildren,
    infants: safeInfants,
    baseSubtotal,
    taxesAndFees,
    totalAmount,
    formattedBase: formatINR(baseSubtotal),
    formattedTaxes: formatINR(taxesAndFees),
    formattedTotal: formatINR(totalAmount),
  };
}

export function calculateTrainBookingPrice({
  baseFare,
  coachCode = "3A",
  quota = "General",
  adults = 1,
  children = 0,
}) {
  const safeBase = Math.max(150, Math.round(Number(baseFare) || 850));
  const safeAdults = Math.max(1, Math.min(6, Math.round(Number(adults) || 1)));
  const safeChildren = Math.max(0, Math.min(6, Math.round(Number(children) || 0)));
  const quotaMul = quota === "Tatkal" ? 1.28 : quota === "Sr. Citizen" ? 0.9 : 1;
  const isAC = !["SL", "2S"].includes(String(coachCode).toUpperCase());

  const perPassenger = Math.round((safeBase * quotaMul) / 5) * 5;
  const baseSubtotal = Math.round(perPassenger * (safeAdults + safeChildren * 0.5));
  const reservationFee = (isAC ? 60 : 20) * (safeAdults + safeChildren);
  const gst = isAC ? Math.round(baseSubtotal * 0.05) : 0;
  const taxesAndFees = reservationFee + gst;
  const totalAmount = baseSubtotal + taxesAndFees;

  return {
    unitPrice: perPassenger,
    coachCode: String(coachCode).toUpperCase(),
    quota,
    adults: safeAdults,
    children: safeChildren,
    baseSubtotal,
    taxesAndFees,
    totalAmount,
    formattedBase: formatINR(baseSubtotal),
    formattedTaxes: formatINR(taxesAndFees),
    formattedTotal: formatINR(totalAmount),
  };
}

export function generateFlightRef() {
  const chars = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
  const bytes = crypto.randomBytes(4);
  let code = "";
  for (let i = 0; i < 4; i += 1) {
    code += chars[bytes[i] % chars.length];
  }
  return `TRZ-FLT-${code}`;
}

export function generateTrainPNR() {
  const zonePrefixes = ["2", "4", "6", "8"];
  const bytes = crypto.randomBytes(10);
  let pnr = zonePrefixes[bytes[0] % zonePrefixes.length];
  for (let i = 1; i < 10; i += 1) {
    pnr += String(bytes[i] % 10);
  }
  return pnr;
}

export function validateTransportBookingPayload(body = {}) {
  const errors = [];
  const bookingType = String(body.bookingType || body.booking_type || "package").toLowerCase();
  const travelerName = String(body.travelerName ?? body.name ?? "").trim();
  const travelerEmail = String(body.travelerEmail ?? body.email ?? "").trim();
  const travelerPhone = String(body.travelerPhone ?? body.phone ?? "").trim();
  const travelDate = String(body.travelDate ?? body.date ?? "").trim();
  const returnDate = body.returnDate ? String(body.returnDate).trim() : null;
  const adults = Number(body.adults ?? 1);
  const children = Number(body.children ?? 0);
  const infants = Number(body.infants ?? 0);
  const specialNotes = String(body.specialNotes ?? body.notes ?? "").trim().slice(0, 600);
  const travelDetails =
    body.travelDetails && typeof body.travelDetails === "object" ? body.travelDetails : {};

  if (!["flight", "train"].includes(bookingType)) {
    errors.push("Invalid transport booking type.");
  }
  if (travelerName.length < 2 || travelerName.length > 100) {
    errors.push("Lead passenger name must be between 2 and 100 characters.");
  }
  if (!validateEmail(travelerEmail)) {
    errors.push("Please enter a valid email address.");
  }
  if (travelerPhone.replace(/\D/g, "").length < 7 || travelerPhone.length > 24) {
    errors.push("Please enter a valid phone number.");
  }
  if (!/^\d{4}-\d{2}-\d{2}$/.test(travelDate)) {
    errors.push("Please select a valid journey date (YYYY-MM-DD).");
  }
  if (!Number.isInteger(adults) || adults < 1 || adults > 9) {
    errors.push("Adults must be between 1 and 9.");
  }
  if (!Number.isInteger(children) || children < 0 || children > 9) {
    errors.push("Children must be between 0 and 9.");
  }
  if (!Number.isInteger(infants) || infants < 0 || infants > adults) {
    errors.push("Infants cannot exceed number of adults.");
  }

  const fromCode = String(travelDetails.fromCode || "").trim().toUpperCase().slice(0, 10);
  const toCode = String(travelDetails.toCode || "").trim().toUpperCase().slice(0, 10);
  if (!fromCode || !toCode) {
    errors.push("Origin and destination codes are required.");
  }

  const rawPassengers = Array.isArray(travelDetails.passengers) ? travelDetails.passengers : [];
  const passengers = rawPassengers.slice(0, 9).map((p, idx) => ({
    name: String(p?.name || (idx === 0 ? travelerName : `Passenger ${idx + 1}`)).trim().slice(0, 80),
    age: Math.max(1, Math.min(110, Math.round(Number(p?.age) || 28))),
    gender: ["Male", "Female", "Other"].includes(p?.gender) ? p.gender : "Other",
    preference: String(p?.preference || "No Preference").trim().slice(0, 40),
  }));

  return {
    valid: errors.length === 0,
    errors,
    sanitized: {
      bookingType,
      travelerName,
      travelerEmail,
      travelerPhone,
      travelDate,
      returnDate,
      adults,
      children,
      infants,
      specialNotes,
      travelDetails: {
        ...travelDetails,
        fromCode,
        toCode,
        passengers:
          passengers.length > 0
            ? passengers
            : [
                {
                  name: travelerName,
                  age: 28,
                  gender: "Other",
                  preference: String(travelDetails.preference || "Window / Lower").slice(0, 40),
                },
              ],
      },
    },
  };
}
