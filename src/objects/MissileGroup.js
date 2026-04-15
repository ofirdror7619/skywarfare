import * as Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * MissileGroup — manages all incoming enemy missiles.
 *
 * Missiles spawn from the shoot-zone top/right edges and travel in a straight
 * line toward a city target.
 */
export default class MissileGroup {
  /** @param {Phaser.Scene} scene */
  constructor(scene) {
    this.scene = scene;
    this.group = scene.physics.add.group();
  }

  // ── Public API ─────────────────────────────────────────────────────────────

  /**
   * Spawn one incoming missile.
   * @param {number|object} speedOrOptions — pixels/sec or spawn options
   */
  spawn(speedOrOptions) {
    const { WIDTH, HEIGHT, SHOOT_ZONE } = GAME_CONFIG;
    const options = typeof speedOrOptions === 'number'
      ? { speed: speedOrOptions }
      : (speedOrOptions || {});
    const speed = options.speed ?? GAME_CONFIG.MISSILE.BASE_SPEED;
    const missileType = options.missileType || {};

    const spawnFromTop = options.spawnFromTop ?? (Phaser.Math.Between(0, 1) === 0);
    const startX = options.startX ?? (spawnFromTop
      ? Phaser.Math.Between(SHOOT_ZONE.x1, SHOOT_ZONE.x2)
      : SHOOT_ZONE.x2 + 20);
    const startY = options.startY ?? (spawnFromTop
      ? SHOOT_ZONE.y1 - 20
      : Phaser.Math.Between(SHOOT_ZONE.y1, SHOOT_ZONE.y2));

    // Target: random point in the city zone (lower area of canvas)
    const targetX = options.targetX ?? Phaser.Math.Between(WIDTH * 0.2, WIDTH * 0.95);
    const targetY = options.targetY ?? (HEIGHT - Phaser.Math.Between(40, 120));

    const dx = targetX - startX;
    const dy = targetY - startY;
    const dist = Math.sqrt(dx * dx + dy * dy) || 1;

    const duration = (dist / speed) * 1000;
    const flightAngle = Math.atan2(dy, dx);
    const spriteRotationOffset = Phaser.Math.DegToRad(28);
    const renderedAngle = flightAngle + spriteRotationOffset;

    const missile = this.scene.add.image(startX, startY, 'iranian-rocket')
      .setDepth(3)
      .setRotation(renderedAngle)
      .setScale(options.scale ?? missileType.scale ?? 0.09);

    const appliedTint = options.tint ?? missileType.tint;
    if (appliedTint) missile.setTint(appliedTint);
    missile.setData('originalTint', appliedTint || null);
    if (options.alpha || missileType.alpha) missile.setAlpha(options.alpha ?? missileType.alpha);

    this.group.add(missile);
    missile.setData('typeKey', options.typeKey ?? missileType.key ?? 'basic');
    missile.setData('hp', options.hp ?? missileType.hp ?? 1);
    missile.setData('cityDamage', options.cityDamage ?? missileType.cityDamage ?? 1);
    missile.setData('scoreValue', options.scoreValue ?? missileType.scoreValue ?? 100);
    missile.setData('splitChildren', options.splitChildren ?? missileType.splitChildren ?? 0);
    missile.setData('childTypeKey', options.childTypeKey ?? missileType.childTypeKey ?? null);
    missile.setData('isDecoy', !!(options.isDecoy ?? missileType.isDecoy));
    missile.setData('speedValue', speed);

    const trailGraphics = this.scene.add.graphics().setDepth(2);
    const trailHeadOffset = Math.max(missile.displayWidth, missile.displayHeight) * 0.34;

    missile.setData('trailGraphics', trailGraphics);
    missile.setData('trailPoints', []);
    missile.setData('trailMaxPoints', 72);
    missile.setData('flightAngle', flightAngle);
    missile.setData('spriteRotationOffset', spriteRotationOffset);
    missile.setData('trailHeadOffset', trailHeadOffset);
    missile.setData('prevX', startX);
    missile.setData('prevY', startY);

    missile.once('destroy', () => {
      trailGraphics.destroy();
    });

    this.scene.tweens.add({
      targets: missile,
      x: targetX,
      y: targetY,
      duration,
      ease: 'Linear',
      onComplete: () => {
        if (!missile.active) return;
        this.scene.events.emit('missileReachedCity', missile);
      },
    });

    return missile;
  }

  /** Count of active (alive) missiles in the group. */
  activeCount() {
    return this.group.countActive(true);
  }

  update() {
    this.group.getChildren().forEach((missile) => {
      if (!missile.active) return;

      const trailGraphics = missile.getData('trailGraphics');
      if (!trailGraphics) return;

      const prevX = missile.getData('prevX') ?? missile.x;
      const prevY = missile.getData('prevY') ?? missile.y;
      const moveDx = missile.x - prevX;
      const moveDy = missile.y - prevY;
      let flightAngle = missile.getData('flightAngle') || 0;

      if (Math.abs(moveDx) > 0.0001 || Math.abs(moveDy) > 0.0001) {
        flightAngle = Math.atan2(moveDy, moveDx);
        missile.setData('flightAngle', flightAngle);
      }

      const spriteRotationOffset = missile.getData('spriteRotationOffset') || 0;
      missile.setRotation(flightAngle + spriteRotationOffset);

      const unitX = Math.cos(flightAngle);
      const unitY = Math.sin(flightAngle);
      const headOffset = missile.getData('trailHeadOffset') || 14;
      const trailPoints = missile.getData('trailPoints') || [];
      const trailMaxPoints = missile.getData('trailMaxPoints') || 32;

      const headX = missile.x - unitX * headOffset;
      const headY = missile.y - unitY * headOffset;

      trailPoints.push({ x: headX, y: headY });
      while (trailPoints.length > trailMaxPoints) trailPoints.shift();
      missile.setData('trailPoints', trailPoints);
      missile.setData('prevX', missile.x);
      missile.setData('prevY', missile.y);

      trailGraphics.clear();

      if (trailPoints.length < 2) return;

      const segmentCount = trailPoints.length - 1;
      for (let i = 1; i < trailPoints.length; i++) {
        const from = trailPoints[i - 1];
        const to = trailPoints[i];
        const t = i / segmentCount;
        const alpha = 0.08 + (t * t * 0.87);
        const width = 1.5 + (t * 2.8);

        trailGraphics.lineStyle(width, 0xffffff, alpha);
        trailGraphics.beginPath();
        trailGraphics.moveTo(from.x, from.y);
        trailGraphics.lineTo(to.x, to.y);
        trailGraphics.strokePath();
      }
    });
  }
}
