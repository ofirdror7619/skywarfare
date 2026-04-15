import designConfig from './sky-warfare-config.json';

export const GAME_CONFIG = {
  WIDTH: 1024,
  HEIGHT: 768,

  // Iron Dome settings
  IRON_DOME: {
    SPEED: 1050,
    RANGE: 450,
    COOLDOWN: 2200,         // ms between shots
    INTERCEPT_RADIUS: 38,   // px — proximity kill radius
    DISPLAY_SCALE: 0.12,    // scale applied to iron-dome.png sprite
  },

  // Iron Dome launcher world position (left flat area of the background)
  // Adjust x/y to match the flat terrain in background.png
  IRON_DOME_POS: { x: 230, y: 705 },

  // Incoming missile spawn zone (top/right area)
  SHOOT_ZONE: { x1: 340, y1: 10, x2: 1014, y2: 500 },

  // Incoming threat settings
  MISSILE: {
    BASE_SPEED: 160,
    SPEED_INCREMENT: 0,     // keep constant speed
    SPAWN_INTERVAL: 3000,   // ms between spawns
    SPAWN_INTERVAL_MIN: 3000,
    SPAWN_REDUCTION: 0,     // keep fixed cadence
  },

  // Scoring
  SCORE: {
    INTERCEPT: 100,
    MISS_PENALTY: 50,
    WAVE_BONUS: 500,
  },

  // City health
  CITY_HP: 5,

  // Wave
  WAVE: {
    MISSILES_PER_WAVE: 8,
    INCREMENT: 3,
  },

  // Colors (hex numbers)
  COLORS: {
    SKY_TOP: 0x050914,
    SKY_BOTTOM: 0x0f1d33,
    GROUND: 0x243329,
    CITY: 0x738190,
    MISSILE: 0xff5d57,
    INTERCEPTOR: 0x3ce7ff,
    EXPLOSION: 0xffaa4c,
    HUD_TEXT: '#d8f4ff',
    DANGER_TEXT: '#ff6b8b',
    SUCCESS_TEXT: '#52ffc4',
  },
};

export const DESIGN_CONFIG = designConfig;
