// Face centre and crop width in a 150 × 150 object-fit: contain square.
export const portraits = {
  barbarian: [88,58,49], mage: [77,57,53], archer: [58,34,42], succubus: [76,24,39],
  mushroom: [70,60,70], goblin: [82,45,60], skeleton: [74,46,56],
  'orc-masseur': [80,34,49], 'rat-storekeeper': [78,50,58], 'mimic-discount': [58,50,89],
  'fairy-support': [75,53,55], 'expired-knight': [71,53,53],
  'slime-sommelier': [76,64,68], 'sarcastic-kim': [77,41,62],
  'lady-pronhabl': [69,72,62], 'irkutsk-seal': [64,54,66],
  'madame-kandibober': [72,29,53],
  'omsk-bird': [62,27,64],
  'stump-tollkeeper': [83,26,55],
  'igor-daughter': [71,23,37], 'igor-daughter-rage': [77,22,39],
  'underground-dweller': [81,31,49],
  'district-duo': [69,22,65],
  'goblin-padla': [58,46,54], 'spiked-hedgehog': [52,59,49],
  'pharmacy-narcomage': [63,46,46], 'patient-berserker': [60,37,49],
  'doctor-malakhrenov': [71,32,46], 'reflection-knight': [81,35,45],
  'almost-immortal-grandpa': [64,45,53], 'boss-false-king': [89,43,56],
  'boss-fungal-pope': [69,68,56], 'boss-necro-auditor': [83,49,48],
  'boss-hod-kotami': [65,47,101], 'boss-vice-city-duo': [87,34,81], 'boss-vaitran': [66,24,37],
  'boss-todd':[87,18,36], 'boss-patch-keeper':[67,30,35],
  'boss-folika': [72,30,37], 'boss-baby-wolf': [62,34,42],
};

export function portraitStyle(id) {
  const [x,y,width] = portraits[id] ?? [75,75,150];
  return `width:${15000/width}%;left:50%;top:50%;transform:translate(-${x/1.5}%,-${y/1.5}%)`;
}
