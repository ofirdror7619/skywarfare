export const GAME_CONFIG = {
  WIDTH: 1024,
  HEIGHT: 768,

  // Iron Dome settings
  IRON_DOME: {
    SPEED: 600,
    RANGE: 450,
    COOLDOWN: 3000,         // ms between shots
    INTERCEPT_RADIUS: 30,   // px — proximity kill radius
    DISPLAY_SCALE: 0.12,    // scale applied to iron-dome.png sprite
  },

  // Iron Dome launcher world position (left flat area of the background)
  // Adjust x/y to match the flat terrain in background.png
  IRON_DOME_POS: { x: 160, y: 620 },

  // Incoming missile spawn zone (top/right area)
  SHOOT_ZONE: { x1: 340, y1: 10, x2: 1014, y2: 500 },

  // Incoming threat settings
  MISSILE: {
    BASE_SPEED: 80,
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
    SKY_TOP: 0x0a0a1a,
    SKY_BOTTOM: 0x1a1a3a,
    GROUND: 0x2a5a2a,
    CITY: 0x888888,
    MISSILE: 0xff4444,
    INTERCEPTOR: 0x44aaff,
    EXPLOSION: 0xff8800,
    HUD_TEXT: '#e0e0ff',
    DANGER_TEXT: '#ff4444',
    SUCCESS_TEXT: '#44ff88',
  },
};
