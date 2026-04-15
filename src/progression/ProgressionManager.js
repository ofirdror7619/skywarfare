const DEFAULT_DATA = {
  level: 1,
  credits: 0,
  upgrades: {
    cooldown: 0,
    speed: 0,
    blast: 0,
    secondLauncher: false,
  },
};

function sanitize(data) {
  const incoming = data || {};
  const upgrades = incoming.upgrades || {};
  return {
    level: Math.max(1, Number(incoming.level) || DEFAULT_DATA.level),
    credits: Math.max(0, Number(incoming.credits) || DEFAULT_DATA.credits),
    upgrades: {
      cooldown: Math.max(0, Math.min(5, Number(upgrades.cooldown) || 0)),
      speed: Math.max(0, Math.min(5, Number(upgrades.speed) || 0)),
      blast: Math.max(0, Math.min(5, Number(upgrades.blast) || 0)),
      secondLauncher: !!upgrades.secondLauncher,
    },
  };
}

export function initializeProgression(scene) {
  const existing = scene.game.registry.get('progression');
  if (existing) return existing;

  const fresh = sanitize(DEFAULT_DATA);
  scene.game.registry.set('progression', fresh);
  return fresh;
}

export function getProgression(scene) {
  return scene.game.registry.get('progression') || initializeProgression(scene);
}

export function saveProgression(scene, nextData) {
  const clean = sanitize(nextData);
  scene.game.registry.set('progression', clean);
  return clean;
}

export function patchProgression(scene, patch) {
  const current = getProgression(scene);
  return saveProgression(scene, {
    ...current,
    ...patch,
    upgrades: {
      ...current.upgrades,
      ...(patch.upgrades || {}),
    },
  });
}

export function addCredits(scene, amount) {
  const current = getProgression(scene);
  return patchProgression(scene, { credits: current.credits + Math.max(0, amount) });
}

export function spendCredits(scene, amount) {
  const current = getProgression(scene);
  if (current.credits < amount) return false;
  patchProgression(scene, { credits: current.credits - amount });
  return true;
}

export function applyLevelComplete(scene, rewardCredits) {
  const current = getProgression(scene);
  return patchProgression(scene, {
    level: current.level + 1,
    credits: current.credits + Math.max(0, rewardCredits),
  });
}

export function getUpgradeEffects(scene) {
  const { upgrades } = getProgression(scene);
  return {
    cooldownMultiplier: 1 - upgrades.cooldown * 0.1, // up to 50% faster cooldown
    speedMultiplier: 1 + upgrades.speed * 0.12, // up to +60% interceptor speed
    blastRadiusBonus: upgrades.blast * 14, // +14px each level
    secondLauncherUnlocked: upgrades.secondLauncher,
  };
}

export function getLevelObjective(level) {
  if (level <= 1) return 5;
  return 5 + (level - 1) * 2;
}

export const STORE_COSTS = {
  cooldown: [120, 200, 300, 420, 560],
  speed: [120, 200, 300, 420, 560],
  blast: [140, 240, 360, 500, 680],
  secondLauncher: 900,
};
