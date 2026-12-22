// DRIFTBANK GP — all of the game's content tables.
// 8 circuits x 2 directions = 16 layouts, 48 named corners, 12 named
// kart/driver pairings, 8 pickup items, a 12-race championship cup and
// 60 medals (16 layouts x gold/silver/bronze time-trial + 12 cup medals).

export const DRIVERS = [
  { name: "Pippa Vale",   kart: "Comet Pup",     body: "#e63946", trim: "#ffd166", skin: "#f2c29b", hair: "#5b3418", speed: 3, accel: 4, grip: 4, weight: 2, style: "drift" },
  { name: "Marco Brine",  kart: "Salt Skipper",  body: "#1d7fd1", trim: "#ffffff", skin: "#c68642", hair: "#141414", speed: 4, accel: 3, grip: 3, weight: 3, style: "slip" },
  { name: "Yuki Tanaka",  kart: "Paper Crane",   body: "#f4f1de", trim: "#e63946", skin: "#f7d7b5", hair: "#22223b", speed: 3, accel: 5, grip: 4, weight: 1, style: "drift" },
  { name: "Bruno Ferro",  kart: "Anvil Eight",   body: "#3d405b", trim: "#f2cc8f", skin: "#a9714b", hair: "#3a2a1a", speed: 5, accel: 2, grip: 2, weight: 5, style: "ram" },
  { name: "Sable Noor",   kart: "Night Parcel",  body: "#5a189a", trim: "#80ffdb", skin: "#8d5524", hair: "#0d0d0d", speed: 4, accel: 4, grip: 3, weight: 2, style: "slip" },
  { name: "Tomas Rey",    kart: "Cactus Cab",    body: "#2a9d5c", trim: "#ffe66d", skin: "#e0ac69", hair: "#4a2c14", speed: 3, accel: 3, grip: 5, weight: 3, style: "drift" },
  { name: "Ines Duarte",  kart: "Harbour Fox",   body: "#f4841f", trim: "#173f5f", skin: "#f2c29b", hair: "#7f1d1d", speed: 4, accel: 4, grip: 3, weight: 2, style: "slip" },
  { name: "Kofi Mensah",  kart: "Drum Runner",   body: "#ffb703", trim: "#9d0208", skin: "#6b4226", hair: "#111111", speed: 5, accel: 3, grip: 2, weight: 3, style: "ram" },
  { name: "Lena Fischer", kart: "Frost Postman", body: "#90e0ef", trim: "#ffffff", skin: "#ffe0bd", hair: "#e8c872", speed: 3, accel: 4, grip: 5, weight: 2, style: "drift" },
  { name: "Ravi Pillai",  kart: "Monsoon Rickshaw", body: "#06d6a0", trim: "#073b4c", skin: "#a9714b", hair: "#1a1a1a", speed: 4, accel: 3, grip: 4, weight: 3, style: "slip" },
  { name: "Greta Holm",   kart: "Fjord Ferry",   body: "#4361ee", trim: "#f72585", skin: "#ffd9c0", hair: "#b5651d", speed: 5, accel: 2, grip: 3, weight: 4, style: "ram" },
  { name: "Otto Lind",    kart: "Clockwork Hare", body: "#bc6c25", trim: "#606c38", skin: "#f2c29b", hair: "#9c6644", speed: 2, accel: 5, grip: 5, weight: 1, style: "drift" },
];

export const ITEMS = [
  { id: "turbo",   name: "Turbo Can",     icon: "▲", color: "#ff8500", blurb: "Instant boost burst" },
  { id: "triple",  name: "Triple Turbo",  icon: "▲▲▲", color: "#ffb703", blurb: "Three stored boosts" },
  { id: "shield",  name: "Bubble Shield", icon: "◎", color: "#4cc9f0", blurb: "Blocks one hit" },
  { id: "lantern", name: "Homing Lantern", icon: "✦", color: "#f72585", blurb: "Seeks the kart ahead" },
  { id: "slick",   name: "Oil Slick",     icon: "●", color: "#3d405b", blurb: "Drop a spin trap behind" },
  { id: "comet",   name: "Comet Star",    icon: "★", color: "#ffe66d", blurb: "Invincible + fast, 6s" },
  { id: "storm",   name: "Storm Bell",    icon: "♫", color: "#7209b7", blurb: "Slows every rival" },
  { id: "magnet",  name: "Magnet Coil",   icon: "∩", color: "#06d6a0", blurb: "Doubles slipstream banking" },
];

// Each circuit: a loop of [segments, curve, hill] sections. Curve sign is
// direction, magnitude is tightness. Corners are named and pinned to the
// section where they bite, so the HUD can call them out as you arrive.
function track(name, place, biome, sky, far, ground, ground2, road, road2, rumble, sections, corners, props) {
  return { name, place, biome, sky, far, ground, ground2, road, road2, rumble, sections, corners, props };
}

export const TRACKS = [
  track("Lantern Harbour Loop", "Port Sable", "harbour dusk",
    ["#2b2d5c", "#e76f51"], "#3d348b", "#14666b", "#0f5459", "#4a4e69", "#43465e", "#f4f1de",
    [[28,0,0],[22,2,4],[18,-3,0],[24,0,-6],[20,4,2],[16,-2,6],[26,0,0],[18,-4,-2],[22,3,-4],[20,0,0]],
    ["Customs Hairpin","Lantern Bend","The Tollgate","Fishmarket Esses","Crane Corner","Home Straight Kink"],
    ["lamp","crate","sign","lamp","boat"]),
  track("Cactus Post Road", "Dustfall Flats", "desert noon",
    ["#8ecae6", "#fefae0"], "#dda15e", "#e9c46a", "#dfb85c", "#8d6e63", "#82645a", "#bc4749",
    [[30,0,2],[20,3,0],[16,-4,4],[26,1,-4],[18,5,0],[22,-2,-2],[24,0,6],[16,-5,0],[20,2,-6],[22,0,0]],
    ["Postbox Corner","Mirage Bend","The Dry Ford","Vulture Hairpin","Cactus Alley","Siesta Straight"],
    ["cactus","rock","sign","cactus","bones"]),
  track("Frost Postman Pass", "Halla Heights", "snow alpine",
    ["#a8dadc", "#f1faee"], "#457b9d", "#eef6f9", "#ddeaf0", "#5c677d", "#525c70", "#e63946",
    [[24,0,8],[18,-3,6],[20,4,-2],[16,-5,-6],[24,0,4],[18,3,8],[20,-2,-8],[16,5,0],[22,-4,2],[20,0,-4]],
    ["Avalanche Gate","The Icicle Chicane","Postman Hairpin","Whiteout Bend","Summit Switchback","Chalet Corner"],
    ["pine","snowman","sign","pine","rock"]),
  track("Monsoon Market Mile", "Kaveri Town", "tropical rain",
    ["#355070", "#6d597a"], "#2a9d5c", "#1b7a43", "#166838", "#495057", "#41474d", "#ffd166",
    [[26,1,0],[18,-4,2],[22,3,-2],[16,0,4],[20,-5,0],[24,2,-4],[18,-3,2],[20,4,0],[16,-2,-2],[24,0,0]],
    ["Umbrella Corner","Spice Market Esses","The Puddle Jump","Rickshaw Hairpin","Monsoon Bend","Temple Straight"],
    ["palm","stall","sign","palm","lamp"]),
  track("Clockwork Foundry", "Gearhaven", "industrial night",
    ["#14162b", "#5a189a"], "#3d405b", "#2b2d42", "#23263a", "#6c757d", "#616970", "#ffb703",
    [[22,0,0],[16,5,2],[20,-3,-2],[18,0,6],[16,-5,0],[24,2,-4],[18,4,2],[20,-2,0],[16,0,-6],[24,-3,2]],
    ["Furnace Hairpin","The Gear Teeth","Steam Vent Bend","Anvil Corner","Foundry Esses","Midnight Straight"],
    ["lamp","crate","gear","sign","lamp"]),
  track("Fjord Ferry Crossing", "Nordvik", "fjord morning",
    ["#90e0ef", "#caf0f8"], "#4361ee", "#2a9d8f", "#248a7d", "#577590", "#4e6a83", "#ffffff",
    [[30,0,-4],[20,-2,4],[18,4,6],[24,0,-6],[16,-5,0],[22,3,2],[20,-3,-2],[18,0,8],[20,5,-4],[22,0,0]],
    ["Ferry Ramp","The Waterfall Bend","Gull Hairpin","Fjord Esses","Lighthouse Corner","Harbour Straight"],
    ["pine","boat","sign","rock","lamp"]),
  track("Ember Vineyard GP", "Valdora Hills", "vineyard sunset",
    ["#ff9e6d", "#ffe5b4"], "#9d4edd", "#606c38", "#556030", "#7f5539", "#73502f", "#fefae0",
    [[26,2,4],[18,-3,-2],[22,0,6],[16,5,-4],[24,-2,0],[18,3,4],[20,-4,-6],[16,0,2],[22,4,-2],[22,-1,0]],
    ["Harvest Hairpin","The Barrel Bend","Vine Row Esses","Sunset Corner","Cellar Chicane","Festival Straight"],
    ["vine","barrel","sign","vine","lamp"]),
  track("Aurora Ice Shelf", "Polaris Station", "aurora night",
    ["#03071e", "#370617"], "#14213d", "#caf0f8", "#b8e2f2", "#4361ee", "#3a56d4", "#80ffdb",
    [[28,0,0],[20,3,2],[16,-5,-2],[24,1,4],[18,-3,0],[22,5,-4],[20,0,2],[16,-4,6],[20,2,-6],[24,0,0]],
    ["Aurora Hairpin","The Crack in the Ice","Station Bend","Polar Esses","Comet Corner","Midnight Straight"],
    ["ice","lamp","sign","ice","snowman"]),
];

export const CUP = [
  { track: 0, reverse: false }, { track: 1, reverse: false },
  { track: 2, reverse: true },  { track: 3, reverse: false },
  { track: 4, reverse: true },  { track: 5, reverse: false },
  { track: 6, reverse: true },  { track: 7, reverse: false },
  { track: 1, reverse: true },  { track: 4, reverse: false },
  { track: 6, reverse: false }, { track: 0, reverse: true },
];

export const POINTS = [15, 12, 10, 8, 7, 6, 5, 4, 3, 2, 1, 0];
export const MEDAL_TOTAL = 60; // 16 layouts x 3 time-trial + 12 cup-race medals
export const LAYOUT_TOTAL = 16;
export const CORNER_TOTAL = 48;

export function layoutName(trackIdx, reverse) {
  return TRACKS[trackIdx].name + (reverse ? " · Reverse" : "");
}
