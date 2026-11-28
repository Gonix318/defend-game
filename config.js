const GAME_CONFIG = {
  canvasWidth: 760,
  canvasHeight: 520,
  startGold: 260,
  startDm: 0,
  startHp: 20,
  passiveGoldPerSec: 4,
  upgradeCostRatio: 0.75,
  sellRefundRatio: 0.65,
  upgradeDmgMult: 1.38,
  upgradeRangeBonus: 12,
  upgradeFireRateMult: 0.9,
  maxTowerLevel: 5
};

const TOWER_SPECS = {
  gatling: {
    id: "gatling",
    key: "1",
    name: "Súng Máy",
    cost: 60,
    range: 128,
    fireRate: 0.24,
    dmg: 14,
    projSpeed: 430,
    aoe: 0,
    slow: 0,
    slowDuration: 0,
    aaOnly: false,
    isBarracks: false,
    color: "#58a6ff"
  },
  mortar: {
    id: "mortar",
    key: "2",
    name: "Pháo Nổ",
    cost: 110,
    range: 158,
    fireRate: 1.15,
    dmg: 48,
    projSpeed: 340,
    aoe: 62,
    slow: 0,
    slowDuration: 0,
    aaOnly: false,
    isBarracks: false,
    color: "#f78166"
  },
  cryo: {
    id: "cryo",
    key: "3",
    name: "Băng Giá",
    cost: 95,
    range: 132,
    fireRate: 0.75,
    dmg: 16,
    projSpeed: 380,
    aoe: 46,
    slow: 0.45,
    slowDuration: 2.2,
    aaOnly: false,
    isBarracks: false,
    color: "#79c0ff"
  },
  aa: {
    id: "aa",
    key: "4",
    name: "Phòng Không",
    cost: 100,
    range: 195,
    fireRate: 0.42,
    dmg: 30,
    projSpeed: 500,
    aoe: 0,
    slow: 0,
    slowDuration: 0,
    aaOnly: true,
    isBarracks: false,
    color: "#d2a8ff"
  },
  barracks: {
    id: "barracks",
    key: "5",
    name: "Lính Chặn",
    cost: 120,
    range: 95,
    spawnCooldown: 4.5,
    maxSoldiers: 2,
    soldierHp: 110,
    soldierDmg: 15,
    soldierAtkRate: 0.7,
    aaOnly: false,
    isBarracks: true,
    color: "#3fb950"
  }
};

const ENEMY_SPECS = {
  normal: {
    kind: "normal",
    hp: 65,
    speed: 62,
    reward: 14,
    dmDrop: 1,
    radius: 13,
    color: "#f85149",
    flying: false,
    baseDmg: 1,
    label: ""
  },
  tank: {
    kind: "tank",
    hp: 200,
    speed: 38,
    reward: 24,
    dmDrop: 3,
    radius: 17,
    color: "#d29922",
    flying: false,
    baseDmg: 2,
    label: "GIÁP"
  },
  flyer: {
    kind: "flyer",
    hp: 90,
    speed: 84,
    reward: 20,
    dmDrop: 2,
    radius: 13,
    color: "#a371f7",
    flying: true,
    baseDmg: 1,
    label: "BAY"
  },
  boss: {
    kind: "boss",
    hp: 560,
    speed: 32,
    reward: 80,
    dmDrop: 10,
    radius: 22,
    color: "#ff453a",
    flying: false,
    baseDmg: 5,
    label: "BOSS"
  }
};

const SKILL_SPECS = {
  barrage: {
    id: "barrage",
    name: "Mưa Tên Lửa",
    dmCost: 25,
    rocketCount: 8,
    dmg: 85,
    aoe: 65
  },
  freeze: {
    id: "freeze",
    name: "Bão Băng",
    dmCost: 30,
    duration: 4.0,
    slowFactor: 0.85
  }
};
