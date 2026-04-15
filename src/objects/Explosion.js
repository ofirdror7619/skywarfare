import * as Phaser from 'phaser';

/**
 * Explosion — one-shot particle burst at a given position.
 *
 * @param {Phaser.Scene} scene
 * @param {number} x
 * @param {number} y
 * @param {'large'|'small'} size
 */
export default class Explosion {
  constructor(scene, x, y, size = 'large') {
    const count  = size === 'large' ? 18 : 8;
    const speed  = size === 'large' ? 220 : 110;
    const life   = size === 'large' ? 600 : 350;
    const radius = size === 'large' ? 14  : 7;

    // Core flash
    const flash = scene.add.circle(x, y, radius, 0xffffff, 1).setDepth(10);
    scene.tweens.add({
      targets: flash,
      alpha: 0,
      scaleX: size === 'large' ? 3 : 2,
      scaleY: size === 'large' ? 3 : 2,
      duration: 200,
      onComplete: () => flash.destroy(),
    });

    // Particle burst using Phaser 3.60+ ParticleEmitter
    const emitter = scene.add.particles(x, y, 'particle', {
      speed:    { min: speed * 0.4, max: speed },
      angle:    { min: 0, max: 360 },
      scale:    { start: 1, end: 0 },
      alpha:    { start: 1, end: 0 },
      tint:     [0xff8800, 0xff4400, 0xffdd00, 0xff6600],
      lifespan: life,
      quantity: count,
      emitting: false,
    }).setDepth(9);

    emitter.explode(count);

    // Clean up after particles finish
    scene.time.delayedCall(life + 100, () => emitter.destroy());
  }
}
