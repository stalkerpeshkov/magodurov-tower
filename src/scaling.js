// Floor, health, attack, defense, attacks per second. Interpolate between milestones.
const milestones = [
  [30, 1, 1, 1, 1],
  [50, 1.05, 1.1, 1.04, 1.12],
  [100, 1.16, 1.32, 1.12, 1.32],
  [200, 1.35, 1.65, 1.25, 1.55],
  [300, 1.55, 1.95, 1.4, 1.8],
  [500, 2, 2.5, 1.7, 2.1],
  [650, 2.4, 3, 2, 2.3],
];

export function floorFactors(floor) {
  if (floor <= 30) return [1,1,1,1];
  let i = 1;
  while (i < milestones.length - 1 && floor > milestones[i][0]) i++;
  const a = milestones[i-1], b = milestones[i];
  // Continue the final slope beyond 650, keeping attack frequency bounded.
  const t = (floor-a[0])/(b[0]-a[0]);
  return b.slice(1).map((v,j) => a[j+1]+(v-a[j+1])*(j===3 ? Math.min(1,t) : t));
}

export function scaleEnemy(enemy, floor, boss, balance) {
  const [hp, attack, defense, speed] = floorFactors(floor);
  const [bossHp, bossAttack, bossSpeed] = !boss ? [1,1,1]
    : floor <= 30 || floor === 60 ? [balance.bossHpMultiplier,balance.bossAttackMultiplier,1]
    : floor <= 50 ? [1.25,1.08,1.03]
    : floor <= 100 ? [1.3,1.1,1.05]
    : floor <= 200 ? [1.35,1.15,1.08]
    : [1.45,1.2,1.1];
  // Two continuous ramps. Above 150 only the original curve keeps growing.
  const mid = Math.max(0, Math.min(1, (floor - 50) / 50));
  const late = Math.max(0, Math.min(1, (floor - 100) / 50));
  enemy.maxHp *= 1 + mid * (boss ? 1 : .6) + late * .15;
  enemy.attack *= 1 + (boss ? mid * .45 : 0) + late * .15;
  enemy.maxHp = Math.round(enemy.maxHp * (1 + balance.hpGrowth*(floor-1)) * bossHp * hp);
  enemy.hp = enemy.maxHp;
  enemy.attack = Math.round(enemy.attack * (1 + balance.attackGrowth*(floor-1)) * bossAttack * attack);
  enemy.defense = Math.round((enemy.defense + Math.floor((floor-1)/balance.defenseEvery))*defense);
  enemy.speed *= speed * bossSpeed;
}
