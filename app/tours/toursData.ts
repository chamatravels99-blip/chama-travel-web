import { ItineraryDay, Tour } from "./types";

export const toursData: Tour[] = [
  {
    id: "8-day-highlights-of-sri-lanka",
    title: "8-Day Highlights of Sri Lanka",
    category: "Multi-Day Round Tours",
    duration: "8 Days / 7 Nights",
    badge: "Bestseller",
    image:
      "/images/Seema-Malaka-Temple-colombo-sri-lanka.webp",
    imageAlt: "Sigiriya Rock Fortress rising above lush Sri Lankan forest at sunrise",
    shortDescription:
      "The definitive Sri Lankan circuit: climb ancient Sigiriya, explore royal Kandy, ride the scenic mountain train to Ella, spot wild leopards in Yala, and unwind on Mirissa's palm-lined beaches.",
    routeHighlights: ["Sigiriya", "Kandy", "Nuwara Eliya", "Ella", "Yala", "Mirissa"],
    keyHighlights: [
      "Climb UNESCO Sigiriya Lion Rock Fortress & Dambulla Golden Temple",
      "Kandy Temple of the Sacred Tooth Relic & Royal Botanical Gardens",
      "World-famous scenic blue train journey through misty tea plantations",
      "Exciting 4x4 wildlife safari in Yala National Park for leopards & elephants",
      "Sunset at Mirissa's Coconut Tree Hill & optional ocean whale watching",
    ],
    startingPriceUSD: 550,
    pricingUnit: "per vehicle",
    vehiclePricing: [
      {
        vehicleType: "Comfort Sedan (Axio / Prius / Fit)",
        paxCapacity: "1 - 3 Passengers",
        luggageCapacity: "2 Large + 2 Small Bags",
        totalPriceUSD: 550,
        perDayUSD: 69,
        recommendedFor: "Couples, solo travelers & small families",
      },
      {
        vehicleType: "Spacious Van (Toyota KDH / HiAce)",
        paxCapacity: "4 - 6 Passengers",
        luggageCapacity: "5 - 7 Large Bags",
        totalPriceUSD: 760,
        perDayUSD: 95,
        recommendedFor: "Families and medium groups with full luggage",
      },
      {
        vehicleType: "Premium SUV / Luxury Commuter",
        paxCapacity: "4 - 10 Passengers",
        luggageCapacity: "8 - 10 Large Bags",
        totalPriceUSD: 960,
        perDayUSD: 120,
        recommendedFor: "Large family gatherings or travel groups",
      },
    ],
    inclusions: [
      "Private air-conditioned vehicle exclusively for your party throughout the tour",
      "Experienced, polite, English-speaking driver/chauffeur guide",
      "All fuel costs, expressway tolls, highway fees, and parking charges",
      "Driver's meals, overnight accommodation, and daily allowances",
      "Bandaranaike International Airport (CMB) pickup and drop-off",
      "Complimentary cold bottled water throughout journeys",
      "Flexible photo stops, coconut water breaks, and route adjustments",
      "24/7 dedicated travel support via phone and WhatsApp",
    ],
    exclusions: [
      "Hotel accommodations (can be arranged on request at wholesale rates)",
      "Entrance tickets to monuments and national parks (Sigiriya, Tooth Temple, Yala Safari Jeep)",
      "Meals (lunch and dinner, unless included in your hotel plan)",
      "Personal expenses, laundry, and discretionary driver tips",
    ],
    itinerary: [
      {
        day: 1,
        title: "Airport Welcome & Journey to the Cultural Triangle",
        route: "Airport (CMB) → Pinnawala / Dambulla → Sigiriya",
        description:
          "Warm traditional meet-and-greet at Colombo Airport by your personal Chama Travels chauffeur. Travel inland through tropical countryside, visit the Pinnawala Elephant sanctuary, and explore the ancient Dambulla Royal Cave Temple adorned with 150+ Buddha statues.",
        activities: [
          "Airport greeting with cold refreshments",
          "Scenic countryside drive towards Cultural Triangle",
          "Visit UNESCO World Heritage Dambulla Cave Temple",
          "Evening check-in at your Sigiriya hotel & relaxation",
        ],
        overnightLocation: "Sigiriya / Habarana",
        travelTime: "~3.5 - 4 hours driving",
      },
      {
        day: 2,
        title: "Sigiriya Lion Rock & Traditional Village Safari",
        route: "Sigiriya → Hiriwadunna Village → Sigiriya",
        description:
          "Rise early to beat the heat and climb King Kashyapa's dramatic 5th-century Sigiriya Rock Fortress. In the afternoon, enjoy an authentic rural village catamaran ride, bullock cart ride, and traditional clay-pot home cooking demonstration.",
        activities: [
          "Early morning Sigiriya Lion Rock Fortress ascent",
          "Panoramic 360-degree views from the palace summit",
          "Traditional village safari with catamaran lake cruise",
          "Authentic Sri Lankan rice & curry lunch cooked on firewood",
          "Optional Ayurvedic herbal massage",
        ],
        overnightLocation: "Sigiriya / Habarana",
        travelTime: "Local transfers (~30 mins)",
      },
      {
        day: 3,
        title: "Spice Gardens & The Royal Kingdom of Kandy",
        route: "Sigiriya → Matale Spice Garden → Kandy",
        description:
          "Drive south into the central hills. Stop at an aromatic Matale spice garden to learn about Ceylon cinnamon, cardamom, and natural remedies. Reach the sacred hill capital of Kandy, visit the Golden Temple of the Sacred Tooth Relic, and witness a vibrant cultural dance performance.",
        activities: [
          "Herbal & Spice sanctuary guided walk in Matale",
          "Kandy city tour & walk around scenic Kandy Lake",
          "Visit the sacred Temple of the Tooth Relic (Sri Dalada Maligawa)",
          "Witness a live traditional Kandyan drumming and fire-walking show",
        ],
        overnightLocation: "Kandy",
        travelTime: "~2.5 - 3 hours driving",
      },
      {
        day: 4,
        title: "Misty Tea Estates & Little England",
        route: "Kandy → Peradeniya → Ramboda Falls → Nuwara Eliya",
        description:
          "Tour the sprawling Peradeniya Royal Botanical Gardens before ascending into the cool highlands. Marvel at the cascading Ramboda Falls, tour a functioning Ceylon tea factory with tasting, and arrive in colonial Nuwara Eliya.",
        activities: [
          "Royal Botanical Gardens stroll (famed orchid house and palm avenues)",
          "Scenic ascent past endless emerald tea terraces",
          "Photo stop at Ramboda Waterfall",
          "Working Ceylon Tea Factory & estate tour with fresh tea tasting",
          "Colonial architecture walk in Nuwara Eliya & Gregory Lake sunset",
        ],
        overnightLocation: "Nuwara Eliya",
        travelTime: "~2.5 - 3 hours driving",
      },
      {
        day: 5,
        title: "Iconic Hill Country Train & Ella Wonders",
        route: "Nani Oya → Scenic Train → Ella",
        description:
          "Board the world's most scenic highland train from Nanu Oya to Ella. Your driver transports your luggage ahead while you sit back enjoying breathtaking bridges, misty valleys, and waterfall vistas. Meet your driver in Ella and visit the famed Nine Arches Bridge.",
        activities: [
          "Scenic blue train ride across the central highlands",
          "Walk to the architectural wonder: Nine Arches Bridge",
          "Hike to Little Adam's Peak for sweeping valley panoramas",
          "Relaxed evening in Ella's vibrant cafe street",
        ],
        overnightLocation: "Ella",
        travelTime: "~2.5 hours train ride",
      },
      {
        day: 6,
        title: "Ravana Falls & Wild Leopard Safari in Yala",
        route: "Ella → Ravana Falls → Yala National Park",
        description:
          "Descend from the mountains past the roaring Ravana Waterfall into the southern dry zone. Check in near Yala and embark on an adrenaline-pumping afternoon 4x4 open-top jeep safari across Sri Lanka's premiere wildlife sanctuary.",
        activities: [
          "Photo stop at legendary Ravana Waterfall",
          "Scenic transition from mist-clad hills to coastal scrubland",
          "Afternoon 4x4 private Jeep Safari in Yala National Park",
          "Track wild leopards, sloth bears, Asian elephants, and crocodiles",
        ],
        overnightLocation: "Yala / Tissamaharama",
        travelTime: "~2.5 hours driving",
      },
      {
        day: 7,
        title: "Southern Coastline & Mirissa Paradise",
        route: "Yala → Tangalle → Weligama → Mirissa",
        description:
          "Drive along the shimmering southern coastline. Observe the unique traditional stilt fishermen of Weligama and arrive at the tropical paradise of Mirissa. Climb Coconut Tree Hill for sunset and savor fresh seafood by the ocean.",
        activities: [
          "Coastal drive past secluded southern bays & coves",
          "Witness traditional Sri Lankan stilt fishermen",
          "Sunset photography at iconic Coconut Tree Hill",
          "Candlelit seafood dinner on the soft sands of Mirissa beach",
        ],
        overnightLocation: "Mirissa",
        travelTime: "~2.5 hours driving",
      },
      {
        day: 8,
        title: "Galle Dutch Fort & Departure",
        route: "Mirissa → Galle Dutch Fort → Colombo / Airport",
        description:
          "Optional early morning whale watching boat excursion. Afterwards, stroll through the UNESCO-listed 17th-century Galle Dutch Fort with its cobblestone streets and ocean ramparts. Smooth highway transfer to Colombo or the airport for your flight home.",
        activities: [
          "Optional morning whale and dolphin watching safari",
          "Guided walking tour of historic UNESCO Galle Dutch Fort & Lighthouse",
          "Artisan boutiques, gem shops, and gelato stops",
          "Expressway transfer to Colombo or Bandaranaike Airport (CMB)",
          "Heartfelt farewell from your Chama Travels team",
        ],
        overnightLocation: "Departure or Colombo",
        travelTime: "~2.5 - 3 hours driving",
      },
    ],
  },
  {
    id: "10-day-southern-hill-country-escape",
    title: "10-Day Southern & Hill Country Escape",
    category: "Multi-Day Round Tours",
    duration: "10 Days / 9 Nights",
    badge: "Recommended",
    image:
      "/images/nuwaraeliya.webp",
    imageAlt: "Palm-lined tropical beach on Sri Lanka's south coast",
    shortDescription:
      "A serene and deeply restorative 10-day loop designed for nature lovers and slow travelers: cool highland cloud forests, Horton Plains, elephant herds in Udawalawe, and laid-back southern beach luxury.",
    routeHighlights: ["Negombo", "Kandy", "Nuwara Eliya", "Horton Plains", "Ella", "Udawalawe", "Mirissa", "Galle", "Bentota"],
    keyHighlights: [
      "Trek through Horton Plains National Park to the dramatic World's End drop",
      "Visit Udawalawe Elephant Transit Home & private 4x4 game safari",
      "Breathtaking mountain train journey through cloud forests and tea fields",
      "Relaxed 3-night stay along the southern golden coast with whale watching",
      "UNESCO Galle Fort ramparts walk & Madu River mangrove cruise",
    ],
    startingPriceUSD: 690,
    pricingUnit: "per vehicle",
    vehiclePricing: [
      {
        vehicleType: "Comfort Sedan (Axio / Prius / Fit)",
        paxCapacity: "1 - 3 Passengers",
        luggageCapacity: "2 Large + 2 Small Bags",
        totalPriceUSD: 690,
        perDayUSD: 69,
        recommendedFor: "Couples & intimate getaways",
      },
      {
        vehicleType: "Spacious Van (Toyota KDH / HiAce)",
        paxCapacity: "4 - 6 Passengers",
        luggageCapacity: "5 - 6 Large Bags",
        totalPriceUSD: 950,
        perDayUSD: 95,
        recommendedFor: "Families desiring generous luggage room",
      },
      {
        vehicleType: "Premium SUV / Luxury Commuter",
        paxCapacity: "4 - 10 Passengers",
        luggageCapacity: "8 - 10 Large Bags",
        totalPriceUSD: 1150,
        perDayUSD: 115,
        recommendedFor: "Extended families and private travel parties",
      },
    ],
    inclusions: [
      "Private air-conditioned vehicle with dedicated driver guide for 10 full days",
      "All expressway tolls, fuel, vehicle insurance, and parking charges",
      "Driver meals, accommodation, and driver expenses covered",
      "Airport pickup & drop-off with meet & assist service",
      "Flexible schedule tailored daily to your party's pace",
      "Unlimited chilled mineral water throughout journeys",
      "24/7 round-the-clock concierge support via WhatsApp",
    ],
    exclusions: [
      "Hotel accommodations (we book verified partner resorts upon request)",
      "Park entrance tickets (Horton Plains, Udawalawe Safari Jeep, Temple tickets)",
      "Lunches and alcoholic beverages",
      "Gratuities for driver and local safari trackers",
    ],
    itinerary: [
      {
        day: 1,
        title: "Welcome to Negombo Coastal Town",
        route: "Airport (CMB) → Negombo Beach",
        description: "Short 20-minute transfer from CMB airport to coastal Negombo. Recover from your flight with a stroll along the beach and an evening lagoon boat ride.",
        activities: ["Airport VIP pickup", "Check-in at seaside hotel", "Negombo fish market & canal boat ride"],
        overnightLocation: "Negombo",
        travelTime: "~25 mins",
      },
      {
        day: 2,
        title: "Ascent to Royal Kandy",
        route: "Negombo → Pinnawala → Kandy",
        description: "Travel inland towards Kandy. Stop at the elephant sanctuary, visit the sacred Temple of the Tooth Relic, and stroll through the Royal Botanical Gardens.",
        activities: ["Elephant bathing viewing in the river", "Peradeniya Botanical Gardens tour", "Temple of the Tooth Relic visit"],
        overnightLocation: "Kandy",
        travelTime: "~3 hours",
      },
      {
        day: 3,
        title: "Into the Misty Tea Country",
        route: "Kandy → Ramboda → Nuwara Eliya",
        description: "Wind through lush mountain roads into Sri Lanka's tea capital. Visit a vintage colonial tea factory, taste pure Ceylon Pekoe, and tour Gregory Lake.",
        activities: ["Ramboda Falls photo stop", "Factory tour & orthodox tea tasting", "Colonial post office and golf club walk"],
        overnightLocation: "Nuwara Eliya",
        travelTime: "~2.5 hours",
      },
      {
        day: 4,
        title: "Trekking Horton Plains & World's End",
        route: "Nuwara Eliya → Horton Plains → Nuwara Eliya",
        description: "Dawn expedition to Horton Plains National Park. Walk through windswept montane grasslands to the sheer 880m precipice at World's End and Baker's Falls.",
        activities: ["Early morning misty plateau trek", "World's End & Mini World's End viewpoints", "Baker's Waterfall cascade"],
        overnightLocation: "Nuwara Eliya",
        travelTime: "~1 hour transfer",
      },
      {
        day: 5,
        title: "Scenic Mountain Train to Ella",
        route: "Nuwara Eliya → Nanu Oya Station → Ella",
        description: "Board the legendary blue train through tunnels, high viaducts, and cascading tea terraces. Settle into Ella and hike to the Nine Arches Bridge.",
        activities: ["Scenic blue train ride", "Nine Arches Bridge train photo capture", "Sunset drinks with Ella Gap views"],
        overnightLocation: "Ella",
        travelTime: "~2.5 hours train",
      },
      {
        day: 6,
        title: "Udawalawe Elephants in the Wild",
        route: "Ella → Ravana Falls → Udawalawe",
        description: "Drop down from the mountains to Udawalawe. Witness the feeding of orphaned baby elephants at the Elephant Transit Home and enjoy an afternoon 4x4 safari.",
        activities: ["Ravana Falls stop", "Elephant Transit Home feeding session", "Private 4x4 safari across Udawalawe reservoir grasslands"],
        overnightLocation: "Udawalawe",
        travelTime: "~2 hours driving",
      },
      {
        day: 7,
        title: "Southern Coastline & Mirissa Sun",
        route: "Udawalawe → Tangalle → Mirissa",
        description: "Arrive at the sparkling Indian Ocean. Unwind under leaning coconut palms in Mirissa, swim in sheltered coves, and take sunset photos at Coconut Tree Hill.",
        activities: ["Scenic coastal drive", "Check-in at boutique beachfront retreat", "Coconut Tree Hill golden hour walk"],
        overnightLocation: "Mirissa",
        travelTime: "~2 hours driving",
      },
      {
        day: 8,
        title: "Blue Whale Safari & Weligama Surf",
        route: "Mirissa → Weligama Bay → Mirissa",
        description: "Set sail at dawn to watch the world's largest creature, the Blue Whale, breaching in deep offshore waters. Spend the afternoon surfing or relaxing in Weligama.",
        activities: ["Ocean boat cruise for Blue Whales & Spinner Dolphins", "Fresh coconut hydration on the beach", "Stilt fishermen photography & optional beginner surf lesson"],
        overnightLocation: "Mirissa",
        travelTime: "Local transfers",
      },
      {
        day: 9,
        title: "Galle Fort Ramparts & Bentota River",
        route: "Mirissa → Galle Dutch Fort → Bentota",
        description: "Explore the UNESCO Dutch Fort in Galle with its maritime museums, lighthouse, and artisan gelato shops. Continue to the golden sands of Bentota.",
        activities: ["Galle Dutch Fort guided walking tour", "Gem museum & artisan Ceylon tea tasting", "Bentota beach sunset dinner"],
        overnightLocation: "Bentota",
        travelTime: "~1.5 hours driving",
      },
      {
        day: 10,
        title: "Madu River Safari & Homeward Bound",
        route: "Bentota → Balapitiya → Colombo / Airport",
        description: "Glide through the mangrove tunnels of the Madu River, visit a cinnamon island, and observe rescued sea turtles before your swift expressway transfer to CMB Airport.",
        activities: ["Madu River mangrove motorboat safari", "Cinnamon peeling demonstration & fish therapy", "Kosgoda Sea Turtle Hatchery visit", "Expressway transfer to Airport"],
        overnightLocation: "Departure",
        travelTime: "~1.5 hours driving to CMB",
      },
    ],
  },
  {
    id: "3-day-cultural-triangle-special",
    title: "3-Day Cultural Triangle Special",
    category: "Multi-Day Round Tours",
    duration: "3 Days / 2 Nights",
    badge: "Heritage",
    image:
      "/images/Sigiriya.webp",
    imageAlt: "Ancient stupa and sacred ruins in the Cultural Triangle",
    shortDescription:
      "A fast-paced cultural immersion connecting Sri Lanka's greatest ancient wonders: Anuradhapura's 2,000-year-old stupas, Sigiriya Lion Rock, and Dambulla's cave sanctuaries.",
    routeHighlights: ["Colombo / Airport", "Anuradhapura", "Sigiriya", "Polonnaruwa", "Dambulla"],
    keyHighlights: [
      "Marvel at the sacred Sri Maha Bodhi tree & towering Ruwanwelisaya stupa",
      "Conquer the majestic 5th-century Sigiriya Lion Rock Fortress at dawn",
      "Cycle through the medieval palace ruins of Polonnaruwa",
      "Explore the UNESCO Dambulla Royal Golden Cave Temples",
      "Authentic village bullock cart ride & traditional clay-pot feast",
    ],
    startingPriceUSD: 280,
    pricingUnit: "per vehicle",
    vehiclePricing: [
      {
        vehicleType: "Comfort Sedan (Axio / Prius / Fit)",
        paxCapacity: "1 - 3 Passengers",
        luggageCapacity: "2 Large + 2 Small Bags",
        totalPriceUSD: 280,
        perDayUSD: 69,
        recommendedFor: "Short stay visitors & culture lovers",
      },
      {
        vehicleType: "Spacious Van (Toyota KDH / HiAce)",
        paxCapacity: "4 - 7 Passengers",
        luggageCapacity: "5 - 7 Large Bags",
        totalPriceUSD: 360,
        perDayUSD: 120,
        recommendedFor: "Small groups wanting extra legroom",
      },
      {
        vehicleType: "Premium SUV / Luxury Commuter",
        paxCapacity: "4 - 10 Passengers",
        luggageCapacity: "4 - 10 Large Bags",
        totalPriceUSD: 480,
        perDayUSD: 160,
        recommendedFor: "Groups and families on a quick holiday",
      },
    ],
    inclusions: [
      "Dedicated air-conditioned vehicle with chauffeur guide for 3 days",
      "All expressway tolls, parking fees, and vehicle fuel included",
      "Driver accommodation, meals, and allowances",
      "Pickup & drop-off anywhere in Colombo, Negombo, or Airport",
      "Bottled water provided throughout",
      "Full flexibility to pause for photos and local food",
    ],
    exclusions: [
      "Archaeological site entry tickets (Sigiriya, Anuradhapura, Polonnaruwa)",
      "Hotel accommodations & meals",
      "Tips for driver guide",
    ],
    itinerary: [
      {
        day: 1,
        title: "Colombo / Airport to Anuradhapura Ancient Kingdom",
        route: "Colombo / Airport → Anuradhapura → Sigiriya",
        description: "Early pickup and journey north to the first ancient capital of Sri Lanka. Discover sacred monasteries, the 2,300-year-old Sri Maha Bodhi tree, and colossal white stupas.",
        activities: ["Pickup from hotel or airport", "Explore Anuradhapura Sacred City & Ruwanwelisaya", "Evening drive to Sigiriya"],
        overnightLocation: "Sigiriya",
        travelTime: "~4.5 hours",
      },
      {
        day: 2,
        title: "Sigiriya Lion Rock & Polonnaruwa Medieval Ruins",
        route: "Sigiriya → Polonnaruwa → Sigiriya",
        description: "Conquer the legendary Lion Rock at sunrise. Afterwards, travel to Polonnaruwa to admire the Gal Vihara rock-cut Buddha statues and the Royal Palace.",
        activities: ["Morning Sigiriya Fortress ascent", "Guided tour of Polonnaruwa UNESCO ruins", "Hiriwadunna rural village catamaran ride"],
        overnightLocation: "Sigiriya",
        travelTime: "~1.5 hours",
      },
      {
        day: 3,
        title: "Dambulla Royal Cave Temple & Return",
        route: "Sigiriya → Dambulla → Matale / Colombo",
        description: "Visit the five grand cave chambers of Dambulla filled with ancient murals and golden Buddha figures. Enjoy a leisurely return drive back to Colombo or CMB airport.",
        activities: ["Dambulla Cave Temple visit", "Herbal garden tour with fresh king coconut", "Comfortable drop-off at your destination"],
        overnightLocation: "Colombo / Airport",
        travelTime: "~3.5 hours",
      },
    ],
  },
  {
    id: "1-day-sigiriya-dambulla-heritage-day-tour",
    title: "1-Day Sigiriya & Dambulla Heritage Day Tour",
    category: "Day Trips",
    duration: "1 Day (Full Day)",
    badge: "Top Day Trip",
    image:
      "/images/dumbulla-cave-header-image-mob.webp",
    imageAlt: "Sigiriya Rock Fortress panoramic view",
    shortDescription:
      "The ultimate single-day cultural excursion from Colombo, Negombo, or Kandy. Climb the 8th Wonder of the World and explore the mystical Dambulla Cave temples in a single stress-free day.",
    routeHighlights: ["Colombo / Negombo / Kandy", "Dambulla Cave Temple", "Sigiriya Lion Rock", "Village Experience"],
    keyHighlights: [
      "Climb UNESCO Sigiriya Rock Fortress with your private guide",
      "Explore the 2,000-year-old Dambulla Golden Cave Temple",
      "Authentic Sri Lankan buffet lunch in a village hut",
      "Comfortable door-to-door hotel pickup and drop-off in a private A/C vehicle",
      "Stress-free itinerary with driver handling all parking and logistics",
    ],
    startingPriceUSD: 110,
    pricingUnit: "per vehicle",
    vehiclePricing: [
      {
        vehicleType: "Comfort Sedan (Axio / Prius / Fit)",
        paxCapacity: "1 - 3 Passengers",
        luggageCapacity: "Hand Luggage / Small Bags",
        totalPriceUSD: 110,
        perDayUSD: 110,
        recommendedFor: "Solo travelers, couples & duos",
      },
      {
        vehicleType: "Spacious Van (Toyota KDH / HiAce)",
        paxCapacity: "4 - 6 Passengers",
        luggageCapacity: "Comfortable group seating",
        totalPriceUSD: 145,
        perDayUSD: 145,
        recommendedFor: "Families and small groups",
      },
      {
        vehicleType: "Premium SUV / Luxury Commuter",
        paxCapacity: "4 - 10 Passengers",
        luggageCapacity: "Large group capacity",
        totalPriceUSD: 170,
        perDayUSD: 170,
        recommendedFor: "Tour groups & corporate teams",
      },
    ],
    inclusions: [
      "Private air-conditioned vehicle with dedicated English-speaking driver",
      "Door-to-door hotel pickup & return drop-off (Colombo, Negombo, or Kandy)",
      "All vehicle fuel, expressway tolls, and parking tickets",
      "Driver meals and allowances",
      "Complimentary chilled mineral water in the vehicle",
      "Flexible timetable customized to your energy and interest",
    ],
    exclusions: [
      "Entrance fees: Sigiriya ($36 USD approx) & Dambulla ($10 USD approx)",
      "Lunch and personal refreshments",
      "Optional village catamaran safari",
      "Driver tip",
    ],
    itinerary: [
      {
        day: 1,
        title: "Full Day Sigiriya & Dambulla Heritage Expedition",
        route: "Hotel Pickup (06:00 AM) → Dambulla → Sigiriya → Hotel Return (08:00 PM)",
        description: "Early morning pickup from your hotel. Head directly to Sigiriya before noon temperatures peak. Climb the ancient stairway between the lion paws to the summit. After a traditional village lunch, explore the five sacred cave sanctuaries of Dambulla before returning comfortably in the evening.",
        activities: [
          "06:00 AM - Prompt hotel pickup in private A/C vehicle",
          "10:00 AM - Climb the world-famous Sigiriya Lion Rock Fortress",
          "01:00 PM - Authentic Sri Lankan clay-pot lunch & coconut water",
          "02:30 PM - Tour UNESCO Dambulla Royal Cave Temples",
          "04:30 PM - Relaxed drive back with scenic photo stops",
          "08:00 PM - Safe return drop-off at your hotel door",
        ],
        overnightLocation: "Day Tour (Return to your hotel)",
        travelTime: "Full day excursion (~12-14 hrs total)",
      },
    ],
  },
  {
    id: "1-day-galle-fort-madu-river-coastal-day-tour",
    title: "1-Day Galle Fort & Madu River Coastal Day Tour",
    category: "Day Trips",
    duration: "1 Day (Full Day)",
    badge: "Coastal Special",
    image:
      "/images/galle_fort.webp",
    imageAlt: "Galle Dutch Fort lighthouse overlooking turquoise ocean",
    shortDescription:
      "A scenic sun-filled day along Sri Lanka's southwest shoreline: glide through mangrove waterways on the Madu River, hold baby turtles at a conservation hatchery, and walk the historic ramparts of Galle Fort.",
    routeHighlights: ["Colombo / Negombo / Bentota", "Kosgoda Turtle Sanctuary", "Madu River Safari", "Galle Dutch Fort"],
    keyHighlights: [
      "Guided walking tour of the 17th-century UNESCO Galle Dutch Fort",
      "Thrilling motorboat cruise through the mangroves of Madu Ganga",
      "Visit cinnamon peeling island & experience natural river fish therapy",
      "Support sea turtle conservation and see hatchlings up close",
      "Scenic high-speed drive via the Southern Expressway",
    ],
    startingPriceUSD: 99,
    pricingUnit: "per vehicle",
    vehiclePricing: [
      {
        vehicleType: "Comfort Sedan (Axio / Prius / Fit)",
        paxCapacity: "1 - 3 Passengers",
        luggageCapacity: "Day bags & shopping bags",
        totalPriceUSD: 99,
        perDayUSD: 99,
        recommendedFor: "Couples & day-trippers",
      },
      {
        vehicleType: "Spacious Van (Toyota KDH / HiAce)",
        paxCapacity: "4 - 6 Passengers",
        luggageCapacity: "Ample room for groups",
        totalPriceUSD: 149,
        perDayUSD: 149,
        recommendedFor: "Families with kids & seniors",
      },
      {
        vehicleType: "Premium SUV / Luxury Commuter",
        paxCapacity: "4 - 10 Passengers",
        luggageCapacity: "Max comfort for parties",
        totalPriceUSD: 165,
        perDayUSD: 165,
        recommendedFor: "Cruise passengers & travel parties",
      },
    ],
    inclusions: [
      "Private air-conditioned car or van with English-speaking chauffeur",
      "Door-to-door hotel pickup and drop-off (Colombo, Negombo, or Bentota)",
      "Expressway tolls, fuel, parking, and driver allowances",
      "Bottled water provided in vehicle",
      "Free stops for photos, king coconuts, and souvenir shopping",
    ],
    exclusions: [
      "Madu River boat safari ticket (~$25 per boat)",
      "Sea Turtle Hatchery entrance ticket (~$5 per person)",
      "Lunch at Galle Fort restaurant",
      "Driver tip",
    ],
    itinerary: [
      {
        day: 1,
        title: "South Coast Adventure: Mangroves, Fortresses & Ocean",
        route: "Hotel Pickup (07:30 AM) → Kosgoda → Balapitiya → Galle Fort → Hotel Return (06:30 PM)",
        description: "Travel south along the expressway to Kosgoda to observe protected sea turtles. Board a private motorboat along the Madu River with its 64 islands and mangrove tunnels. Continue to Galle Fort for lunch, boutique shopping, and a walk atop the ocean ramparts.",
        activities: [
          "07:30 AM - Morning pickup from your hotel",
          "09:00 AM - Kosgoda Sea Turtle Conservation project visit",
          "10:30 AM - Madu River mangrove motorboat safari & Cinnamon Island",
          "01:00 PM - Lunch at a colonial courtyard cafe in Galle Fort",
          "02:30 PM - Walking tour of UNESCO Galle Fort ramparts, clocktower & lighthouse",
          "04:30 PM - Scenic expressway return to your hotel",
          "06:30 PM - Evening drop-off at your hotel",
        ],
        overnightLocation: "Day Tour (Return to your hotel)",
        travelTime: "Full day excursion (~10-11 hrs total)",
      },
    ],
  },
  {
    id: "7-day-coastal-escapes-southern-sun",
    title: "7-Day Coastal Escapes & Southern Sun",
    category: "Coastal Escapes",
    duration: "7 Days / 6 Nights",
    badge: "Beach & Sun",
    image:
      "/images/mirissa_turtle.webp",
    imageAlt: "Turquoise waters and golden sands on Sri Lanka southern coast",
    shortDescription:
      "Sun, surf, seafood, and seaside luxury: a dedicated ocean lover's dream across Bentota, Hikkaduwa coral reefs, Galle Fort, Mirissa whale watching, and secret bays in Tangalle.",
    routeHighlights: ["Bentota", "Hikkaduwa", "Galle", "Mirissa", "Hiriketiya", "Tangalle"],
    keyHighlights: [
      "Jet skiing, wakeboarding, and water sports along Bentota lagoon",
      "Snorkel with giant green sea turtles in Hikkaduwa coral sanctuary",
      "Boutique dining, cafes, and sunset walks inside UNESCO Galle Fort",
      "Mirissa deep-sea catamaran safari to observe Blue Whales",
      "Hidden horseshoe bay relaxation & surfing in trendy Hiriketiya",
    ],
    startingPriceUSD: 490,
    pricingUnit: "per vehicle",
    vehiclePricing: [
      {
        vehicleType: "Comfort Sedan (Axio / Prius / Fit)",
        paxCapacity: "1 - 3 Passengers",
        luggageCapacity: "2 Large + 2 Small Bags",
        totalPriceUSD: 490,
        perDayUSD: 70,
        recommendedFor: "Couples & beach lovers",
      },
      {
        vehicleType: "Spacious Van (Toyota KDH / HiAce)",
        paxCapacity: "4 - 6 Passengers",
        luggageCapacity: "5 - 6 Large Bags",
        totalPriceUSD: 670,
        perDayUSD: 95,
        recommendedFor: "Families & surf groups with boards",
      },
      {
        vehicleType: "Premium SUV / Luxury Commuter",
        paxCapacity: "4 - 10 Passengers",
        luggageCapacity: "8 - 10 Large Bags",
        totalPriceUSD: 840,
        perDayUSD: 120,
        recommendedFor: "Groups seeking coastal villa hopping",
      },
    ],
    inclusions: [
      "Private vehicle and driver on stand-by throughout the 7 days",
      "Expressway tolls, fuel, and beach parking covered",
      "Driver's lodging, meals, and allowances",
      "Airport pickup and drop-off included",
      "Flexible daily coastal hops and dinner transfers",
      "Chilled bottled water provided throughout",
    ],
    exclusions: [
      "Hotel accommodations (partner beachfront resorts available on request)",
      "Whale watching boat tickets & water sports rentals",
      "Meals, alcohol, and personal tips",
    ],
    itinerary: [
      {
        day: 1,
        title: "Airport to Bentota Beach Haven",
        route: "Airport (CMB) → Bentota",
        description: "Arrive at Colombo Airport and take the scenic expressway south directly to the golden sand peninsula of Bentota. Relax by the pool with fresh coconut cocktails.",
        activities: ["Airport welcome and transfer", "Hotel check-in & beach relaxation", "Sunset seafood barbecue"],
        overnightLocation: "Bentota",
        travelTime: "~1.5 hours",
      },
      {
        day: 2,
        title: "Bentota Water Sports & River Cruise",
        route: "Bentota Lagoon & River",
        description: "Spend an active morning with jet skiing, banana boating, or calm kayaking on Bentota River. In the afternoon, visit Brief Garden or relax on the sands.",
        activities: ["Lagoon water sports activities", "Visit Bewis Bawa's famed Brief Garden", "Sunset walk along Bentota sandspit"],
        overnightLocation: "Bentota",
        travelTime: "Local transfers",
      },
      {
        day: 3,
        title: "Coral Reefs in Hikkaduwa & Galle Fort",
        route: "Bentota → Hikkaduwa → Galle",
        description: "Swim with wild sea turtles in the shallow waters of Hikkaduwa coral reef. Travel onward to the UNESCO Galle Dutch Fort for an evening of cobblestone charm.",
        activities: ["Hikkaduwa coral reef snorkeling", "Encounter wild turtles swimming in the bay", "Sunset ramparts walk in Galle Fort"],
        overnightLocation: "Galle / Unawatuna",
        travelTime: "~1 hour",
      },
      {
        day: 4,
        title: "Mirissa Beach & Coconut Tree Hill",
        route: "Galle → Weligama → Mirissa",
        description: "Follow the coastal curve to Mirissa. Stop at Weligama to observe stilt fishermen and catch some waves. Evening golden hour climb at Coconut Tree Hill.",
        activities: ["Weligama Bay stilt fishermen photo stop", "Check-in at Mirissa beachfront hotel", "Coconut Tree Hill sunset views & beach dining"],
        overnightLocation: "Mirissa",
        travelTime: "~45 mins",
      },
      {
        day: 5,
        title: "Blue Whale Safari & Secret Beach",
        route: "Mirissa Offshore & Secret Beach",
        description: "Early morning boat safari to witness majestic Blue Whales and playful dolphins. Spend the afternoon lounging at Mirissa's tucked-away Secret Beach.",
        activities: ["Whale & dolphin watching catamaran cruise", "Afternoon chill at secluded Secret Beach cove", "Fresh grilled seafood on the shore"],
        overnightLocation: "Mirissa",
        travelTime: "Local transfers",
      },
      {
        day: 6,
        title: "Hiriketiya Horseshoe Bay & Tangalle Peace",
        route: "Mirissa → Dikwella / Hiriketiya → Tangalle",
        description: "Visit the postcard-perfect horseshoe bay of Hiriketiya, beloved for its cafe culture and gentle peeling waves. Spend the night at the wild, quiet beaches of Tangalle.",
        activities: ["Hiriketiya bay swim & espresso break", "Blowhole (Hummanaya) natural ocean geyser", "Tangalle serene beach relaxation"],
        overnightLocation: "Tangalle",
        travelTime: "~1 hour",
      },
      {
        day: 7,
        title: "Coast to Airport Express Return",
        route: "Tangalle → Southern Expressway → Airport (CMB)",
        description: "Enjoy a final morning tropical breakfast by the ocean. Swift 2.5-hour direct highway transfer directly to Colombo Airport for your departure flight.",
        activities: ["Morning swim in the Indian Ocean", "Direct expressway transfer to Colombo Airport", "Safe drop-off with fond memories"],
        overnightLocation: "Departure",
        travelTime: "~2.5 hours",
      },
    ],
  },
  {
    id: "12-day-grand-all-island-tailor-made-itinerary",
    title: "12-Day Grand All-Island Bespoke Expedition",
    category: "Tailor-Made Itineraries",
    duration: "12 Days / 11 Nights",
    badge: "100% Customizable",
    image:
      "/images/sigiriya_boat.webp",
    imageAlt: "Breathtaking highland tea fields and panoramic vistas",
    shortDescription:
      "The ultimate bespoke Sri Lankan journey tailored completely to your pace: ancient kingdoms, Trincomalee or Jaffna culture, tea country trains, leopard safaris, and secluded coastal hideaways.",
    routeHighlights: ["Wilpattu / Sigiriya", "Trincomalee", "Kandy", "Nuwara Eliya", "Ella", "Yala", "Galle"],
    keyHighlights: [
      "100% flexible custom routing planned directly with our expert team",
      "Private dedicated chauffeur guide with unlimited day-trip flexibility",
      "Comprehensive cross-island journey combining culture, wildlife & coast",
      "Option to include east coast beaches (Trincomalee/Passikudah) in season",
      "Complimentary itinerary redesign and hotel advice tailored to your budget",
    ],
    startingPriceUSD: 840,
    pricingUnit: "per vehicle",
    vehiclePricing: [
      {
        vehicleType: "Comfort Sedan (Axio / Prius / Fit)",
        paxCapacity: "1 - 3 Passengers",
        luggageCapacity: "2 Large + 2 Small Bags",
        totalPriceUSD: 840,
        perDayUSD: 70,
        recommendedFor: "Couples wanting complete freedom",
      },
      {
        vehicleType: "Spacious Van (Toyota KDH / HiAce)",
        paxCapacity: "4 - 7 Passengers",
        luggageCapacity: "5 - 7 Large Bags",
        totalPriceUSD: 1140,
        perDayUSD: 95,
        recommendedFor: "Families desiring maximum comfort",
      },
      {
        vehicleType: "Premium SUV / Luxury Commuter",
        paxCapacity: "8 - 12 Passengers",
        luggageCapacity: "8 - 12 Large Bags",
        totalPriceUSD: 1440,
        perDayUSD: 120,
        recommendedFor: "VIP luxury journeys and larger groups",
      },
    ],
    inclusions: [
      "Dedicated luxury A/C vehicle & English-speaking chauffeur for 12 days",
      "Unlimited itinerary adjustments before and during your journey",
      "All fuel costs, highway tolls, vehicle insurance, and parking fees",
      "Driver accommodation and meals fully covered",
      "Airport pickup and drop-off at any time of day or night",
      "Complimentary local SIM card assistance & 24/7 VIP concierge line",
      "Chilled bottled water replenished daily",
    ],
    exclusions: [
      "Hotel accommodations (we can book boutique or 5-star hotels at special trade rates)",
      "Entrance fees to monuments & safari park jeeps",
      "Lunches, dinners, and personal incidentals",
      "Discretionary driver gratuities",
    ],
    itinerary: [
      {
        day: 1,
        title: "Airport Greeting & Coastal Negombo or Cultural Triangle",
        route: "Airport (CMB) → Negombo / Sigiriya",
        description: "Welcome by Chamod & the Chama Travels team. Begin your journey tailored to your flight arrival time, heading to either coastal Negombo or directly to Sigiriya.",
        activities: ["Personalized airport pickup", "Relaxed travel schedule", "Sunset coconut drink"],
        overnightLocation: "Sigiriya or Negombo",
        travelTime: "Flexible",
      },
      {
        day: 2,
        title: "Sigiriya Rock & Ancient Wonders",
        route: "Sigiriya & surrounding kingdoms",
        description: "Climb Sigiriya at sunrise or Pidurangala rock for incredible views of Lion Rock. Authentic village lunch and countryside sunset.",
        activities: ["Sigiriya Fortress climb", "Rural catamaran village tour", "Dambulla Cave temples"],
        overnightLocation: "Sigiriya",
        travelTime: "Local",
      },
      {
        day: 3,
        title: "Polonnaruwa Ruins or Minneriya Elephant Gathering",
        route: "Sigiriya → Polonnaruwa / Minneriya",
        description: "Explore the medieval ruins of Polonnaruwa by bicycle, followed by an afternoon 4x4 safari to observe hundreds of wild elephants gather at Minneriya tank.",
        activities: ["Bicycle tour of ancient ruins", "Minneriya / Kaudulla elephant safari", "Stargazing in Habarana"],
        overnightLocation: "Sigiriya",
        travelTime: "Local",
      },
      {
        day: 4,
        title: "Into the Hills: Matale Spices & Royal Kandy",
        route: "Sigiriya → Matale → Kandy",
        description: "Journey into the mountain realm. Walk through organic spice groves and explore the sacred Temple of the Tooth Relic in Kandy.",
        activities: ["Aromatic spice garden walk", "Temple of the Sacred Tooth Relic", "Traditional Kandyan drumming performance"],
        overnightLocation: "Kandy",
        travelTime: "~2.5 hours",
      },
      {
        day: 5,
        title: "Botanical Wonders & Highland Tea Trails",
        route: "Kandy → Ramboda → Nuwara Eliya",
        description: "Stroll the famous Peradeniya Botanical Gardens before driving through high misty hills. Tour an operational tea plantation and taste pure single-estate teas.",
        activities: ["Royal Botanical Gardens visit", "Tea plucking & tasting experience", "Colonial high tea in Nuwara Eliya"],
        overnightLocation: "Nuwara Eliya",
        travelTime: "~2.5 hours",
      },
      {
        day: 6,
        title: "World's End Trek or Scenic Relaxation",
        route: "Nuwara Eliya → Horton Plains / Gregory Lake",
        description: "Option for dawn trekking at Horton Plains to World's End, or a relaxed morning exploring Victoria Park, strawberry farms, and colonial architecture.",
        activities: ["World's End trek or strawberry farm visit", "Boating on Lake Gregory", "Fireside dinner in the cool highlands"],
        overnightLocation: "Nuwara Eliya",
        travelTime: "Local",
      },
      {
        day: 7,
        title: "Legendary Blue Train to Ella",
        route: "Nanu Oya → Ella",
        description: "Ride the iconic high-altitude train across tea country viaducts. Walk to the Nine Arches Bridge and dine in Ella's vibrant mountain town.",
        activities: ["Scenic blue train ride", "Nine Arches Bridge photography", "Little Adam's Peak sunset hike"],
        overnightLocation: "Ella",
        travelTime: "~2.5 hours train",
      },
      {
        day: 8,
        title: "Waterfalls & Yala National Park Safari",
        route: "Ella → Ravana Falls → Yala",
        description: "Descend past the roaring Ravana Waterfall into the wild savannah. Embark on a private 4x4 Jeep Safari tracking leopards, bears, and birdlife.",
        activities: ["Ravana waterfall visit", "Private 4x4 Jeep Safari in Yala", "Campfire or starlit dinner"],
        overnightLocation: "Yala",
        travelTime: "~2.5 hours",
      },
      {
        day: 9,
        title: "Scenic South Coast: Mirissa & Weligama",
        route: "Yala → Tangalle → Mirissa",
        description: "Coastline drive to the southern beaches. Watch stilt fishermen, relax on pristine golden shores, and climb Coconut Tree Hill.",
        activities: ["Coastal stops along picturesque bays", "Stilt fishermen encounter", "Sunset at Coconut Tree Hill"],
        overnightLocation: "Mirissa",
        travelTime: "~2.5 hours",
      },
      {
        day: 10,
        title: "Whale Watching & Galle Dutch Fort",
        route: "Mirissa → Galle",
        description: "Morning oceanic excursion to spot Blue Whales. Afternoon guided exploration through the UNESCO Galle Dutch Fort with artisan shopping.",
        activities: ["Deep sea whale watching cruise", "Galle Fort ramparts & lighthouse walk", "Boutique cafe dining"],
        overnightLocation: "Galle / Unawatuna",
        travelTime: "~1 hour",
      },
      {
        day: 11,
        title: "Bentota River Safaris & Beach Bliss",
        route: "Galle → Bentota",
        description: "Motorboat through the mangrove canopies of Madu River, visit a turtle conservation sanctuary, and unwind on Bentota's wide sandy beach.",
        activities: ["Madu River mangrove safari", "Sea turtle sanctuary visit", "Farewell seafood dinner by the sea"],
        overnightLocation: "Bentota",
        travelTime: "~1 hour",
      },
      {
        day: 12,
        title: "Colombo City Discovery & Airport Departure",
        route: "Bentota → Colombo → Airport (CMB)",
        description: "Drive north to the capital city. Tour Colombo's Independence Square, Gangaramaya Temple, and Lotus Tower before a comfortable airport transfer.",
        activities: ["Colombo city sights & souvenir shopping", "Comfortable departure transfer to CMB airport", "Warm goodbye from your Chama Travels family"],
        overnightLocation: "Departure",
        travelTime: "~1.5 hours to Airport",
      },
    ],
  },
];

export type PublicTourPackageRow = {
  id: string;
  title: string;
  slug: string;
  category: string | null;
  duration: string;
  days_count: number | null;
  price_usd: number | null;
  price_lkr: number | null;
  price_note: string | null;
  tagline: string | null;
  description: string | null;
  image_url: string;
  destinations_covered: string[] | null;
  highlights: string[] | null;
  included: string[] | null;
  itinerary: Array<{
    day?: number;
    title?: string;
    route?: string;
    description?: string;
    activities?: string[];
    overnightLocation?: string;
    travelTime?: string;
  }> | null;
  is_featured_home: boolean;
  is_active: boolean;
  display_order: number;
};

export function mapRowToTour(row: PublicTourPackageRow): Tour {
  const existingMatch = toursData.find((t) => t.id === row.slug);
  const days = Math.max(1, Number(row.days_count) || 1);
  const baseUsd =
    row.price_usd !== null && row.price_usd !== undefined && Number(row.price_usd) > 0
      ? Number(row.price_usd)
      : existingMatch?.startingPriceUSD ?? 120;

  const badgeFromTagline = row.tagline?.includes("•")
    ? row.tagline.split("•")[0].trim()
    : row.is_featured_home
      ? "Featured"
      : existingMatch?.badge;

  const destinations =
    Array.isArray(row.destinations_covered) && row.destinations_covered.length > 0
      ? row.destinations_covered
      : existingMatch?.routeHighlights ?? ["Colombo", "Sigiriya", "Kandy", "Ella"];

  const highlights =
    Array.isArray(row.highlights) && row.highlights.length > 0
      ? row.highlights
      : existingMatch?.keyHighlights ?? [
          `Private guided journey covering ${destinations.join(", ")}`,
          "Dedicated air-conditioned vehicle and English-speaking chauffeur",
          "100% customizable daily schedule and photo stops",
        ];

  const inclusions =
    Array.isArray(row.included) && row.included.length > 0
      ? row.included
      : existingMatch?.inclusions ?? [
          "Private air-conditioned vehicle exclusively for your party",
          "Experienced English-speaking chauffeur guide",
          "All fuel costs, highway tolls, and parking fees",
          "Driver accommodation and meals covered",
          "Airport pickup and drop-off",
        ];

  const mappedItinerary: ItineraryDay[] =
    Array.isArray(row.itinerary) && row.itinerary.length > 0
      ? row.itinerary.map((item, idx) => ({
          day: Number(item.day) || idx + 1,
          title: item.title || `Day ${idx + 1}`,
          route: item.route || destinations.join(" → "),
          description: item.description || "",
          activities: Array.isArray(item.activities) ? item.activities : [],
          overnightLocation: item.overnightLocation,
          travelTime: item.travelTime,
        }))
      : existingMatch?.itinerary ?? [
          {
            day: 1,
            title: row.title,
            route: destinations.join(" → "),
            description:
              row.description ||
              row.tagline ||
              "Enjoy a private customizable Sri Lanka tour with Chama Travels.",
            activities: highlights,
          },
        ];

  const sedanTotal = Math.round(baseUsd);
  const vanTotal = Math.round(baseUsd * 1.35);
  const suvTotal = Math.round(baseUsd * 1.7);

  return {
    id: row.slug || row.id,
    title: row.title,
    category: row.category || existingMatch?.category || "Multi-Day Round Tours",
    duration: row.duration,
    badge: badgeFromTagline,
    image:
      typeof row.image_url === "string" && row.image_url.startsWith("/images/")
        ? row.image_url.replace(/\.(?:jpg|jpeg|JPG|JPEG)(?=\?|$)/, ".webp")
        : row.image_url,
    imageAlt: `${row.title} - Chama Travels Sri Lanka`,
    shortDescription:
      row.description ||
      row.tagline ||
      existingMatch?.shortDescription ||
      `Explore ${destinations.join(", ")} with Chama Travels.`,
    routeHighlights: destinations,
    keyHighlights: highlights,
    startingPriceUSD: sedanTotal,
    startingPriceLKR: row.price_lkr !== null ? Number(row.price_lkr) : null,
    pricingUnit: row.price_note || existingMatch?.pricingUnit || "per vehicle",
    vehiclePricing: [
      {
        vehicleType: "Comfort Sedan (Axio / Prius / Fit)",
        paxCapacity: "1 - 3 Passengers",
        luggageCapacity: "2 Large + 2 Small Bags",
        totalPriceUSD: sedanTotal,
        perDayUSD: Math.max(1, Math.round(sedanTotal / days)),
        recommendedFor: "Couples, solo travelers & small families",
      },
      {
        vehicleType: "Spacious Van (Toyota KDH / HiAce)",
        paxCapacity: "4 - 6 Passengers",
        luggageCapacity: "5 - 7 Large Bags",
        totalPriceUSD: vanTotal,
        perDayUSD: Math.max(1, Math.round(vanTotal / days)),
        recommendedFor: "Families and medium groups with full luggage",
      },
      {
        vehicleType: "Premium SUV / Luxury Commuter",
        paxCapacity: "4 - 10 Passengers",
        luggageCapacity: "8 - 10 Large Bags",
        totalPriceUSD: suvTotal,
        perDayUSD: Math.max(1, Math.round(suvTotal / days)),
        recommendedFor: "Large family gatherings or travel groups",
      },
    ],
    inclusions,
    exclusions: existingMatch?.exclusions ?? [
      "Hotel accommodations (can be arranged on request at wholesale rates)",
      "Entrance tickets to monuments and national parks",
      "Meals and personal expenses",
    ],
    itinerary: mappedItinerary,
  };
}

