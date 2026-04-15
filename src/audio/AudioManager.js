const BASE_BGM_VOLUME = 0.5;

const DEFAULT_SETTINGS = {
  musicVolume: 0.7,
  sfxVolume: 0.22,
  muted: false,
};

function clamp01(value) {
  return Math.max(0, Math.min(1, Number(value)));
}

export function initializeAudioSettings(scene) {
  const existing = scene.game.registry.get('audioSettings');
  if (existing) {
    applyAudioSettings(scene, existing);
    return existing;
  }

  const stored = {};
  const settings = {
    musicVolume: clamp01(stored.musicVolume ?? DEFAULT_SETTINGS.musicVolume),
    sfxVolume: clamp01(stored.sfxVolume ?? DEFAULT_SETTINGS.sfxVolume),
    muted: !!(stored.muted ?? DEFAULT_SETTINGS.muted),
  };

  scene.game.registry.set('audioSettings', settings);
  applyAudioSettings(scene, settings);
  return settings;
}

export function getAudioSettings(scene) {
  return scene.game.registry.get('audioSettings') || initializeAudioSettings(scene);
}

export function updateAudioSettings(scene, updates) {
  const current = { ...getAudioSettings(scene) };
  const next = {
    musicVolume: clamp01(updates.musicVolume ?? current.musicVolume),
    sfxVolume: clamp01(updates.sfxVolume ?? current.sfxVolume),
    muted: updates.muted ?? current.muted,
  };

  scene.game.registry.set('audioSettings', next);
  applyAudioSettings(scene, next);
  return next;
}

export function applyAudioSettings(scene, settings = getAudioSettings(scene)) {
  scene.sound.setMute(!!settings.muted);

  const bgm = scene.sound.get('bgm');
  if (bgm) {
    bgm.setVolume(BASE_BGM_VOLUME * settings.musicVolume);
  }
}

export function ensureBgmPlaying(scene) {
  const settings = getAudioSettings(scene);

  let bgm = scene.sound.get('bgm');
  if (!bgm) {
    bgm = scene.sound.add('bgm', {
      loop: true,
      volume: BASE_BGM_VOLUME * settings.musicVolume,
    });
  } else {
    bgm.setVolume(BASE_BGM_VOLUME * settings.musicVolume);
  }

  if (!bgm.isPlaying) {
    bgm.play();
  }

  return bgm;
}

export function playSfx(scene, key, baseVolume = 1, extraConfig = {}) {
  const settings = getAudioSettings(scene);
  if (settings.muted) return null;
  return scene.sound.play(key, {
    ...extraConfig,
    volume: clamp01(baseVolume) * settings.sfxVolume,
  });
}
