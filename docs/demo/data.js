/* Stampway demo data. Partner names, stamp weights and 2026-27 offer terms follow tourismchallenge.ca.
   Hotels, employers, people, visit lengths and challenge questions are samples. */

// 24x24 line icons
const IC = {
  fish: 'M3 12c4-6 10-6 14 0-4 6-10 6-14 0zM17 12l4-4v8zM7.5 11h.01',
  bridge: 'M2 8c5 6 15 6 20 0M2 13c5 5 15 5 20 0M2 5v14M22 5v14M7 11v5M12 12.500v4.500M17 11v5',
  peak: 'M2 19 9 6l4 7 2-3 7 9zM7 10l2 1.500 2-1.500',
  frame: 'M4 4h16v16H4zM7.500 7.500h9v9h-9zM8 15l3-4 2 2 2-2 1.500 2',
  ship: 'M3 14h18l-3 6H6zM12 14V3M12 4l6 8h-6zM12 6l-5 6h5',
  leaf: 'M5 19C4 9 10 4 20 4c0 10-5 16-15 15zM5 19 14 10',
  column: 'M3 9l9-5 9 5zM5 9v9M10 9v9M14 9v9M19 9v9M3 20h18',
  bus: 'M3 6h18v11H3zM3 12h18M8 6v6M13 6v6M7 17v2M17 17v2',
  dome: 'M4 17a8 8 0 1 1 16 0zM12 4v13M4.500 12h15M7 6l5 11 5-11M3 20h18',
  tower: 'M7 8h10l-2 4H9zM10 12v8M14 12v8M12 8V3M6 20h12',
  pagoda: 'M3 10c4 0 7-2 9-5 2 3 5 5 9 5M6 10v9M18 10v9M4 19h16M9.500 19v-5h5v5',
  gondola: 'M2 6l20-3M12 4.500V9M5 9h14v9H5zM5 13.500h14M12 9v9',
  train: 'M4 17V9h8V5h7v12zM7 9V5M15 8h1M3 20h18M7.500 17v1M15.500 17v1',
  barn: 'M4 20V10l8-6 8 6v10zM9 20v-7h6v7M9 13l6 7M15 13l-6 7',
  plane: 'M2 13h20M9 13l3-8h2l-1 8 1 7h-2zM20 13l1-4',
  medal: 'M12 21a6 6 0 1 0 0-12 6 6 0 0 0 0 12zM8 10 5 3M16 10l3-7M12 12v6',
  star: 'M12 3l2.500 6 6.500.500-5 4.300 1.600 6.500L12 16.800 6.400 20.300 8 13.800 3 9.500 9.500 9z',
  bed: 'M3 19V6M3 15h18v4M21 15v-3a3 3 0 0 0-3-3h-7v6M7 12h.01',
  lantern: 'M8 7h8M8 17h8M8 7c-4 3-4 7 0 10M16 7c4 3 4 7 0 10M12 7v10M12 3v4M12 17v4',
  clock: 'M12 14a5 5 0 1 0 0-10 5 5 0 0 0 0 10zM12 6.500V9l2 1M9 13.500 8 21h8l-1-7.500',
  market: 'M4 10h16v10H4zM3 10l2-5h14l2 5M9 20v-6h6v6',
  whale: 'M3 12c0 5 4 7 8 7 6 0 8-4 8-8M19 11c-2 0-3-1-3-3 2 0 3 1 3 3zM19 11c2 0 3-1 3-3-2 0-3 1-3 3zM3 12c5-2 9-1 12 3M7 14h.01',
  badge: 'M12 3l8 3v6c0 5-4 8-8 9-4-1-8-4-8-9V6zM9 12l2 2 4-4',
  wave: 'M2 9c3-3 5-3 7 0s4 3 7 0 4-3 6 0M2 15c3-3 5-3 7 0s4 3 7 0 4-3 6 0',
  pick: 'M4 8c5-5 11-5 16 0M12 5v16',
  // interface
  home: 'M4 11l8-7 8 7v9h-5v-6H9v6H4z', map: 'M3 6l6-2 6 2 6-2v14l-6 2-6-2-6 2zM9 4v14M15 6v14',
  book: 'M5 3h14v18H5zM12 13a3 3 0 1 0 0-6 3 3 0 0 0 0 6zM9 17h6', ticket: 'M3 7h18v3.500a1.500 1.500 0 0 0 0 3V17H3v-3.500a1.500 1.500 0 0 0 0-3zM14 7v10',
  user: 'M12 12a4 4 0 1 0 0-8 4 4 0 0 0 0 8zM4 21c1-5 4-7 8-7s7 2 8 7', bell: 'M6 17V11a6 6 0 0 1 12 0v6l2 1H4zM10 21h4',
  back: 'M15 5l-7 7 7 7', qr: 'M4 4h6v6H4zM14 4h6v6h-6zM4 14h6v6H4zM14 14h2v2h-2zM18 18h2v2h-2zM18 14h2M14 18v2', check: 'M5 12l5 5 9-10', x: 'M6 6l12 12M18 6L6 18', lock: 'M6 11h12v9H6zM9 11V8a3 3 0 0 1 6 0v3'
};

// t: A attraction, N neighbourhood (2 stamps), D day out (3 stamps), H hotel
// [id, name, stamp label, type, area, lat, lng, icon, minutes, what earns the stamp, [question, options, correct index]...]
const RAW = [
['aqua','Vancouver Aquarium','Aquarium','A','Vancouver',49.3005,-123.1309,'fish',90,'Walk the main galleries, then answer one question.',['Which park is the aquarium in?',['Stanley Park','Queen Elizabeth Park','Vanier Park'],0]],
['cap','Capilano Suspension Bridge Park','Capilano','A','North Shore',49.3429,-123.1149,'bridge',120,'Cross the bridge, then answer one question at Guest Services.',['When was the first bridge here built?',['1889','1939','1986'],0]],
['grouse','Grouse Mountain','Grouse','A','North Shore',49.3718,-123.0990,'peak',150,'Ride the Skyride to the plateau.'],
['vag','Vancouver Art Gallery','Art Gallery','A','Vancouver',49.2829,-123.1205,'frame',75,'Visit at least one full floor, then answer one question.',['What was the gallery building before 1983?',['A courthouse','A train station','A bank'],0]],
['mari','Vancouver Maritime Museum','Maritime','A','Vancouver',49.2775,-123.1475,'ship',60,'Go aboard the historic ship, then answer one question.',['Which RCMP schooner is preserved inside?',['St. Roch','Bluenose','Discovery'],0]],
['vand','VanDusen Botanical Garden','VanDusen','A','Vancouver',49.2388,-123.1290,'leaf',75,'Walk the garden, then answer one question.',['What was this land before it was a garden?',['A golf course','A quarry','An airfield'],0]],
['bloe','Bloedel Conservatory','Bloedel','A','Vancouver',49.2421,-123.1138,'dome',45,'Follow the path under the dome, then answer one question.',['Which park does the dome sit in?',['Queen Elizabeth Park','Stanley Park','Central Park'],0]],
['moa','Museum of Anthropology','MOA','A','UBC',49.2695,-123.2594,'column',90,'Visit the Great Hall, then answer one question.',['Who designed the museum building?',['Arthur Erickson','Moshe Safdie','Bing Thom'],0]],
['beaty','Beaty Biodiversity Museum','Beaty','A','UBC',49.2635,-123.2511,'whale',60,'See the atrium and collections, then answer one question.',['Whose skeleton hangs in the atrium?',['A blue whale','An orca','A mammoth'],0]],
['ubcg','UBC Botanical Garden','UBC Garden','A','UBC',49.2539,-123.2508,'leaf',75,'Walk the garden loop.'],
['sci','Science World','Science World','A','Vancouver',49.2734,-123.1038,'dome',90,'Try the main galleries, then answer one question.',['Which event was the dome built for?',['Expo 86','The 2010 Olympics','The 1954 Games'],0]],
['look','Vancouver Lookout','Lookout','A','Vancouver',49.2846,-123.1120,'tower',40,'Complete the viewing deck circuit, then answer one question.',['Which building is the Lookout on top of?',['Harbour Centre','Canada Place','Marine Building'],0]],
['sun','Dr. Sun Yat-Sen Classical Chinese Garden','Sun Yat-Sen','A','Vancouver',49.2796,-123.1040,'pagoda',50,'Join a tour or walk the garden, then answer one question.',['Which city’s classical gardens is it modelled on?',['Suzhou','Beijing','Guangzhou'],0]],
['ccm','Chinese Canadian Museum','Chinese Cdn','A','Vancouver',49.2806,-123.1016,'column',60,'Visit the main exhibition.'],
['story','Chinatown Storytelling Centre','Storytelling','A','Vancouver',49.2805,-123.1023,'lantern',45,'See the exhibit from start to finish.'],
['police','Vancouver Police Museum','Police Museum','A','Vancouver',49.2817,-123.0987,'badge',50,'Visit the galleries, then answer one question.',['What did this building once house?',['The city morgue','A brewery','A theatre'],0]],
['bus','Big Bus Vancouver','Big Bus','A','Vancouver',49.2880,-123.1130,'bus',90,'Stamped at the end of the loop, not at boarding.'],
['trol','Great Canadian Trolley Co.','Trolley','A','Vancouver',49.2878,-123.1150,'bus',90,'Stamped at the end of the loop, not at boarding.'],
['mov','Museum of Vancouver','MOV','A','Vancouver',49.2763,-123.1446,'column',60,'Visit the permanent galleries.'],
['space','H.R. MacMillan Space Centre','Space Centre','A','Vancouver',49.2762,-123.1443,'star',60,'Watch one show, then answer one question.',['Which animal is the sculpture out front?',['A crab','A heron','A bear'],0]],
['roed','Roedde House Museum','Roedde','A','Vancouver',49.2890,-123.1338,'market',45,'Take the guided house tour.'],
['bcs','BC Sports Hall of Fame','Sports Hall','A','Vancouver',49.2768,-123.1110,'medal',60,'Visit the galleries at BC Place.'],
['pol','The Polygon Gallery','Polygon','A','North Shore',49.3098,-123.0830,'frame',45,'Visit the current exhibition.'],
['mono','MONOVA','MONOVA','A','North Shore',49.3126,-123.0800,'train',60,'Visit the main gallery.'],
['maple','Maplewood Farm','Maplewood','A','North Shore',49.3097,-123.0040,'barn',60,'Walk the farm loop.'],
['rox','Richmond Olympic Experience','Olympic Exp','A','Richmond',49.1747,-123.1515,'medal',75,'Try one simulator, then answer one question.',['Which 2010 sport was held in this oval?',['Speed skating','Curling','Ice hockey'],0]],
['cann','Gulf of Georgia Cannery','Cannery','A','Richmond',49.1248,-123.1863,'fish',60,'Walk the canning line, then answer one question.',['When was the cannery built?',['1894','1925','1950'],0]],
['bvm','Burnaby Village Museum','Burnaby Vill.','A','Burnaby',49.2392,-122.9670,'market',75,'Visit three village buildings.'],
['frdc','Fraser River Discovery Centre','River Centre','A','New West',49.2005,-122.9120,'wave',50,'Visit the river exhibits.'],
['fort','Fort Langley National Historic Site','Fort Langley','A','Fraser Valley',49.1680,-122.5720,'market',75,'Tour the palisade, then answer one question.',['Which colony was proclaimed here in 1858?',['British Columbia','Alberta','Vancouver Island'],0]],
['zoo','Greater Vancouver Zoo','GV Zoo','A','Fraser Valley',49.0917,-122.4640,'leaf',120,'Walk the full zoo loop.'],
['brit','Britannia Mine Museum','Britannia','A','Sea to Sky',49.6243,-123.2043,'pick',90,'Ride the mine train, then answer one question.',['Which metal made this mine famous?',['Copper','Gold','Silver'],0]],
['s2s','Sea to Sky Gondola','S2S Gondola','A','Sea to Sky',49.6745,-123.1573,'gondola',120,'Ride to the summit lodge.'],
['aud','Audain Art Museum','Audain','A','Sea to Sky',50.1168,-122.9540,'frame',75,'Visit the permanent collection.'],
['gas','Gastown','Gastown','N','Vancouver',49.2844,-123.1089,'clock',75,'Finish the scavenger hunt.',['What powers the whistle on the famous street clock?',['Steam','Water','A battery'],0],['Which street does the clock stand on?',['Water Street','Robson Street','Denman Street'],0],['What street surface is Gastown known for?',['Cobblestone-style brick','Gravel','Boardwalk'],0]],
['gran','Granville Island','Granville Isl.','N','Vancouver',49.2712,-123.1340,'market',90,'Finish the scavenger hunt.',['Which water does the island sit in?',['False Creek','Coal Harbour','English Bay'],0],['Which bridge passes overhead?',['Granville Street Bridge','Lions Gate Bridge','Cambie Bridge'],0],['What are the giant painted figures on the silos called?',['Giants','Titans','Guardians'],0]],
['yale','Yaletown','Yaletown','N','Vancouver',49.2748,-123.1210,'train',60,'Finish the scavenger hunt.',['Which locomotive number is on display at the Roundhouse?',['374','2816','100'],0],['What were Yaletown’s brick buildings built as?',['Warehouses','Schools','Hospitals'],0]],
['west','West End','West End','N','Vancouver',49.2868,-123.1415,'wave',60,'Finish the scavenger hunt.',['What are the bronze figures at Morton Park doing?',['Laughing','Sleeping','Dancing'],0],['Which bay is at the foot of Denman Street?',['English Bay','Deep Bay','Boundary Bay'],0]],
['china','Vancouver Chinatown','Chinatown','N','Vancouver',49.2803,-123.0995,'lantern',60,'Finish the scavenger hunt.',['Which street does the Millennium Gate span?',['Pender Street','Hastings Street','Main Street'],0],['What is the Sam Kee Building known for?',['Being extremely narrow','Being very tall','Being round'],0]],
['lolo','Lower Lonsdale','Lower Lonsdale','N','North Shore',49.3103,-123.0800,'ship',75,'Finish the scavenger hunt.',['What was The Shipyards district before?',['A working shipyard','A sawmill town','A fairground'],0],['Which boat links Lonsdale Quay to downtown?',['The SeaBus','The Aquabus','A BC Ferry'],0]],
['kits','Kitsilano West 4th','Kits W 4th','N','Vancouver',49.2681,-123.1560,'wave',60,'Finish the scavenger hunt.',['Which beach is a short walk north?',['Kitsilano Beach','Wreck Beach','Third Beach'],0]],
['stev','Steveston Village','Steveston','N','Richmond',49.1246,-123.1822,'fish',90,'Finish the scavenger hunt.',['Which river meets the sea here?',['Fraser','Capilano','Squamish'],0],['Which fish built the village’s canneries?',['Salmon','Tuna','Cod'],0]],
['nwest','Downtown New Westminster','New West','N','New West',49.2015,-122.9115,'column',60,'Finish the scavenger hunt.',['Which river runs past the boardwalk?',['Fraser','Seymour','Coquitlam'],0]],
['squa','Squamish','Squamish','D','Sea to Sky',49.6950,-123.1500,'peak',180,'Finish the hunt, then visit the Adventure Centre.',['Which granite dome rises above town?',['The Stawamus Chief','The Lions','Golden Ears'],0]],
['whis','Whistler','Whistler','D','Sea to Sky',50.1163,-122.9574,'gondola',240,'Follow one self-guided route, then fill in the visitor survey.',['Which gondola joins the two mountains?',['Peak 2 Peak','Skyride','Sea to Sky'],0]],
['abby','Downtown Abbotsford','Abbotsford','D','Fraser Valley',49.0460,-122.2930,'plane',150,'Eat, shop or stroll downtown.'],
['harr','Harrison River Valley','Harrison','D','Fraser Valley',49.3000,-121.7850,'wave',210,'Finish the hunt, then visit the visitor centre.',['Which legendary creature has a museum here?',['Sasquatch','Ogopogo','Cadborosaurus'],0]],
['h1','Harbour House Hotel','Harbour House','H','Vancouver',49.2870,-123.1190,'bed',45,'Take the property tour or dine in the restaurant.'],
['h2','The Alder & Rain','Alder + Rain','H','Vancouver',49.2795,-123.1255,'bed',45,'Take the property tour or dine in the restaurant.'],
['h3','Quayside Inn','Quayside Inn','H','North Shore',49.3110,-123.0790,'bed',45,'Take the property tour or dine in the restaurant.'],
['h4','Seaplane Hotel','Seaplane','H','Richmond',49.1790,-123.1390,'bed',45,'Take the property tour or dine in the restaurant.'],
['h5','False Creek Suites','FC Suites','H','Vancouver',49.2760,-123.1180,'bed',45,'Take the property tour or dine in the restaurant.']
];
const TYPE = {A:'Attraction',N:'Neighbourhood',D:'Day Out',H:'Hotel'}, WT = {A:1,N:2,D:3,H:1};
const PL = RAW.map((r,i)=>({id:r[0],name:r[1],s:r[2],t:r[3],area:r[4],lat:r[5],lng:r[6],ic:r[7],min:r[8],need:r[9],q:r.slice(10),w:WT[r[3]],i}));
const P = Object.fromEntries(PL.map(p=>[p.id,p]));

// 2026-27 offer terms, shortened from tourismchallenge.ca
const OFFERS = [
['aqua','Free','Walk-up admission','Show photo ID with your pass.'],
['vag','Free','Admission with one guest','Not on Free First Friday Nights or at special events.'],
['bus','Free','Two passes','Board at Canada Place. Date limits apply.'],
['look','Free','Entry for you and a guest','Once a day.'],
['cap','Free','Park admission','Reserve a timeslot first. Holiday blackout dates apply.'],
['grouse','Free','Mountain admission','Pick up at guest services. Not Friday to Sunday or holidays; no skiing.'],
['s2s','Free','One lift ticket','Not Friday to Sunday or holidays.'],
['aud','Free','Museum admission','Thursday to Monday, outside events.'],
['frdc','Free','General admission','Special programs not included.'],
['bvm','Deal','20% off in the gift shop','Show your pass before paying.'],
['h1','Deal','Sample hotel rate','Sample offer. Subject to availability.'],
['h2','Deal','Sample dining offer','Sample offer. Subject to availability.']
].map((o,i)=>({k:'o'+i,p:o[0],c:o[1],t:o[2],n:o[3]}));

const EMP = ['Harbour House Hotel','The Alder & Rain','Quayside Inn','Seaplane Hotel','False Creek Suites','Inlet Walking Tours','Northlight Cruises','Salt & Cedar Catering','Tidal Transfers','Granite Peak Guides','Coastline Visitor Desk','Fogbow Events'];
const FN = 'Amara Ben Carmen Diego Elena Farid Grace Hugo Ines Jonas Keiko Liam Mei Noor Oscar Priya Quinn Rosa Sam Tara Uma Victor Wen Yusuf Zoe Anika Bruno Chloe Dev Esme'.split(' ');
const LN = 'Abbott Bains Chow Dhillon Evans Fraser Garcia Hughes Ito Jensen Kaur Lam Moreau Nguyen Olsen Park Reyes Singh Tran Wong'.split(' ');

// Simplified shoreline, [lng, lat]
const LAND = [
[[-123.262,49.265],[-123.245,49.277],[-123.215,49.277],[-123.195,49.273],[-123.17,49.272],[-123.152,49.279],[-123.141,49.2765],[-123.135,49.273],[-123.128,49.27],[-123.112,49.27],[-123.1045,49.2725],[-123.106,49.2755],[-123.115,49.2745],[-123.124,49.2735],[-123.133,49.277],[-123.144,49.287],[-123.155,49.297],[-123.158,49.304],[-123.142,49.3137],[-123.128,49.306],[-123.117,49.3005],[-123.13,49.2945],[-123.124,49.2915],[-123.111,49.2895],[-123.095,49.286],[-123.07,49.287],[-123.04,49.292],[-123.02,49.294],[-122.98,49.292],[-122.94,49.29],[-122.9,49.285],[-122.86,49.278],[-122.8,49.28],[-122.3,49.28],[-122.3,49.2],[-122.7,49.215],[-122.8,49.222],[-122.86,49.216],[-122.885,49.208],[-122.912,49.1985],[-122.95,49.187],[-123,49.196],[-123.03,49.205],[-123.08,49.204],[-123.13,49.204],[-123.19,49.213],[-123.215,49.225],[-123.225,49.24],[-123.25,49.252]],
[[-123.27,49.36],[-123.265,49.33],[-123.22,49.333],[-123.17,49.327],[-123.15,49.322],[-123.138,49.318],[-123.11,49.314],[-123.083,49.3085],[-123.05,49.304],[-123.02,49.299],[-122.985,49.303],[-122.955,49.311],[-122.945,49.328],[-122.93,49.37],[-122.91,49.6],[-123.23,49.6]],
[[-122.93,49.301],[-122.92,49.33],[-122.9,49.37],[-122.87,49.6],[-122.3,49.6],[-122.3,49.286],[-122.84,49.284],[-122.87,49.291],[-122.9,49.296]],
[[-123.195,49.175],[-123.197,49.125],[-123.17,49.122],[-123.12,49.115],[-123.07,49.125],[-123,49.15],[-122.96,49.17],[-122.955,49.179],[-123,49.189],[-123.04,49.199],[-123.08,49.198],[-123.12,49.195],[-123.138,49.185],[-123.165,49.176]],
[[-123.2,49.208],[-123.15,49.202],[-123.143,49.191],[-123.17,49.181],[-123.212,49.19]],
[[-123.1,49.09],[-123.06,49.118],[-123,49.142],[-122.95,49.165],[-122.9,49.19],[-122.87,49.204],[-122.8,49.213],[-122.7,49.205],[-122.3,49.19],[-122.3,48.9],[-123.1,48.9]]
];
