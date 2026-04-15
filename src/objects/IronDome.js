import * as Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';
import { playSfx } from '../audio/AudioManager.js';

/**
 * IronDome — the player-controlled launcher.
 *
 * Rendered with the real `iron-dome.png` sprite, placed on the left flat area
 * of the background. Fires interceptors toward the pointer on click.
 */
export default class IronDome {
  /**
   * @param {Phaser.Scene} scene
   * @param {number} x  — world x (left flat area)
   * @param {number} y  — world y (ground level)
   */
  constructor(scene, x, y, options = {}) {
    this.scene = scene;
    this.x = x;
    this.y = y;
    this._cooldownUntil = 0;
    this.baseCooldownMs = options.cooldownMs ?? GAME_CONFIG.IRON_DOME.COOLDOWN;
    this.cooldownScale = 1;
    this.cooldownMs = this.baseCooldownMs;
    this.rocketSpeed = options.rocketSpeed ?? GAME_CONFIG.IRON_DOME.SPEED;

    // Sprite — anchored at bottom-center so it sits on the ground
    this.sprite = scene.add.image(x, y, 'iron-dome')
      .setOrigin(0.5, 1)
      .setScale(GAME_CONFIG.IRON_DOME.DISPLAY_SCALE)
      .setDepth(5);

    // Visual "barrel tip" — computed from sprite size for interceptor spawn point
    this._barrelOffsetY = -(this.sprite.displayHeight * 0.85);
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  update() {
    // Reserved for future animations (e.g., tracking rotation towards target)
  }

  isReady() {
    return this.scene.time.now >= this._cooldownUntil;
  }

  getCooldownRemaining() {
    return Math.max(0, this._cooldownUntil - this.scene.time.now);
  }

  setCooldownScale(scale = 1) {
    this.cooldownScale = Phaser.Math.Clamp(scale, 0.45, 1);
    this.cooldownMs = Math.max(200, this.baseCooldownMs * this.cooldownScale);
  }

  /**
   * Fire an interceptor toward (targetX, targetY).
   * Returns the interceptor sprite, or null if on cooldown.
   *
   * @param {number} targetX
   * @param {number} targetY
   * @param {Phaser.Physics.Arcade.Group} group — the interceptors group
   * @returns {Phaser.GameObjects.Image|null}
   */
  fire(targetX, targetY, group) {
    const now = this.scene.time.now;
    if (now < this._cooldownUntil) return null;

    this._cooldownUntil = now + this.cooldownMs;

    // Spawn point at the barrel tip
    const spawnX = this.x;
    const spawnY = this.y + this._barrelOffsetY;

    // The rocket image naturally points upper-right (~45° above horizontal).
    // Offset = +Math.PI/4 aligns that natural direction to the flight vector.
    const angle = Math.atan2(targetY - spawnY, targetX - spawnX) + Math.PI / 4 - (10 * Math.PI / 180);
    const flightAngle = Math.atan2(targetY - spawnY, targetX - spawnX);
    const backAngleDeg = Phaser.Math.RadToDeg(flightAngle + Math.PI);
    const flightDist = Math.max(Phaser.Math.Distance.Between(spawnX, spawnY, targetX, targetY), 1);
    const unitX = (targetX - spawnX) / flightDist;
    const unitY = (targetY - spawnY) / flightDist;

    // Distance → travel duration so speed stays consistent
    const dist = flightDist;
    const duration = (dist / this.rocketSpeed) * 1000; // ms

    // Create rocket as a plain (non-physics) image — tween drives movement
    const rocket = this.scene.add.image(spawnX, spawnY, 'iron-dome-rocket')
      .setScale(0.04)
      .setRotation(angle)
      .setDepth(4);

    // Add to group so overlap detection still works while in flight
    group.add(rocket);

    // Smoke trail emitter
    const trail = this.scene.add.particles(spawnX, spawnY, 'particle', {
      speed: { min: 22, max: 42 },
      angle: { min: backAngleDeg - 6, max: backAngleDeg + 6 },
      scale: { start: 0.55, end: 0.05 },
      alpha: { start: 0.78, end: 0 },
      tint: [0xffffff, 0xf2f2f2, 0xe5e5e5],
      lifespan: 800,
      frequency: 10,
      follow: rocket,
      followOffset: {
        x: -unitX * 12,
        y: -unitY * 12,
      },
    }).setDepth(3);

    // Tween: fly to target, then explode
    this.scene.tweens.add({
      targets: rocket,
      x: targetX,
      y: targetY,
      duration,
      ease: 'Linear',
      onComplete: () => {
        trail.stop();
        this.scene.time.delayedCall(300, () => trail.destroy());
        rocket.destroy();

        // Explosion at target
        this._explode(targetX, targetY);

        // Notify GameScene so overlap / scoring still works
        this.scene.events.emit('rocketArrived', targetX, targetY);
      },
    });

    // Muzzle flash at launch
    this._muzzleFlash(spawnX, spawnY);
    playSfx(this.scene, 'sfx-iron-dome-launch', 0.6, { seek: 0.1 });

    this.scene.events.emit('launcherFired', {
      cooldownMs: this.cooldownMs,
      readyAt: this._cooldownUntil,
    });

    return rocket;
  }

  // ── Private ────────────────────────────────────────────────────────────────

  _muzzleFlash(x, y) {
    const flash = this.scene.add.circle(x, y, 10, 0xffdd44, 0.9).setDepth(6);
    this.scene.tweens.add({
      targets: flash,
      alpha: 0,
      scaleX: 2,
      scaleY: 2,
      duration: 120,
      onComplete: () => flash.destroy(),
    });
  }

  _explode(x, y) {
    // Bright core
    const core = this.scene.add.circle(x, y, 18, 0xffffff, 1).setDepth(10);
    this.scene.tweens.add({
      targets: core,
      alpha: 0, scaleX: 2.5, scaleY: 2.5,
      duration: 180,
      onComplete: () => core.destroy(),
    });

    // Particle burst
    const emitter = this.scene.add.particles(x, y, 'particle', {
      speed:    { min: 80,  max: 260 },
      angle:    { min: 0,   max: 360 },
      scale:    { start: 1, end: 0 },
      alpha:    { start: 1, end: 0 },
      tint:     [0xff8800, 0xff4400, 0xffdd00, 0xff6600],
      lifespan: 550,
      quantity: 22,
      emitting: false,
    }).setDepth(9);
    emitter.explode(22);
    this.scene.time.delayedCall(700, () => emitter.destroy());
  }
}
