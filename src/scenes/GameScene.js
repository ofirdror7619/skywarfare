import * as Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';
import IronDome from '../objects/IronDome.js';
import MissileGroup from '../objects/MissileGroup.js';
import Explosion from '../objects/Explosion.js';

/**
 * GameScene — core gameplay loop.
 *
 * Responsibilities:
 *   - Spawns incoming missiles on a timer that tightens each wave.
 *   - Handles player click → IronDome fires an interceptor.
 *   - Runs overlap checks: interceptor ↔ missile, missile ↔ ground.
 *   - Emits events consumed by UIScene (score, hp, wave).
 *   - Transitions to GameOverScene when city HP reaches 0.
 */
export default class GameScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameScene' });
  }

  // ── Lifecycle ──────────────────────────────────────────────────────────────

  create() {
    const { WIDTH, HEIGHT, COLORS, CITY_HP, WAVE, MISSILE, SCORE } = GAME_CONFIG;

    // State
    this.score = 0;
    this.cityHP = CITY_HP;
    this.wave = 1;
    this.missilesThisWave = 0;
    this.missilesRequired = WAVE.MISSILES_PER_WAVE;
    this.waveComplete = false;

    // Background
    this._buildBackground(WIDTH, HEIGHT);

    // Iron Dome launcher — placed on the left flat area of the background
    this.ironDome = new IronDome(this, GAME_CONFIG.IRON_DOME_POS.x, GAME_CONFIG.IRON_DOME_POS.y);

    // Groups
    this.missileGroup = new MissileGroup(this);
    this.interceptorGroup = this.physics.add.group();
    this.explosionPool = [];

    // Ground sensor rectangle (invisible)
    this.groundSensor = this.add.rectangle(WIDTH / 2, HEIGHT - 30, WIDTH, 20).setVisible(false);
    this.physics.add.existing(this.groundSensor, true); // static body

    // Overlap: interceptor hits missile
    this.physics.add.overlap(
      this.interceptorGroup,
      this.missileGroup.group,
      this._onIntercept,
      null,
      this,
    );

    // Overlap: missile hits ground
    this.physics.add.overlap(
      this.missileGroup.group,
      this.groundSensor,
      this._onMissileImpact,
      null,
      this,
    );

    this.events.on('missileReachedCity', this._onMissileImpact, this);

    // Input
    this.input.on('pointerdown', this._onPlayerFire, this);

    // Missile spawn timer
    this._startWaveTimer();

    // Parallel UI scene
    this.scene.launch('UIScene', { gameScene: this });

    // Events bus (UIScene listens)
    this.events.emit('stats', { score: this.score, hp: this.cityHP, wave: this.wave });

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      this.events.off('missileReachedCity', this._onMissileImpact, this);
    });
  }

  update(_time, _delta) {
    this.ironDome.update();
    this.missileGroup.update();
    this._cullOffscreen();
  }

  // ── Private — setup ────────────────────────────────────────────────────────

  _buildBackground(WIDTH, HEIGHT) {
    // Stretch the background image to fill the entire canvas
    this.add.image(WIDTH / 2, HEIGHT / 2, 'background')
      .setDisplaySize(WIDTH, HEIGHT)
      .setDepth(-1);


  }

  _startWaveTimer() {
    const { MISSILE, WAVE } = GAME_CONFIG;
    const interval = Math.max(
      MISSILE.SPAWN_INTERVAL_MIN,
      MISSILE.SPAWN_INTERVAL - (this.wave - 1) * MISSILE.SPAWN_REDUCTION,
    );

    // Ensure only one active spawn timer exists
    this.spawnTimer?.remove(false);

    this.spawnTimer = this.time.addEvent({
      delay: interval,
      callback: this._spawnMissile,
      callbackScope: this,
      repeat: this.missilesRequired - 1,
    });
  }

  // ── Private — gameplay ─────────────────────────────────────────────────────

  _spawnMissile() {
    this.missilesThisWave++;
    const speed = GAME_CONFIG.MISSILE.BASE_SPEED + (this.wave - 1) * GAME_CONFIG.MISSILE.SPEED_INCREMENT;
    this.missileGroup.spawn(speed);

    if (this.missilesThisWave >= this.missilesRequired) {
      // All missiles for this wave have been launched — wait for them to resolve
      this.time.delayedCall(3000, this._checkWaveEnd, [], this);
    }
  }

  _checkWaveEnd() {
    // Don't transition more than once per wave
    if (this.waveComplete) return;
    if (this.missilesThisWave < this.missilesRequired) return;

    if (this.missileGroup.activeCount() === 0 && this.cityHP > 0) {
      this.waveComplete = true;
      this._startNextWave();
    }
  }

  _startNextWave() {
    this.wave++;
    this.waveComplete = false;
    this.missilesThisWave = 0;
    this.missilesRequired = GAME_CONFIG.WAVE.MISSILES_PER_WAVE + (this.wave - 1) * GAME_CONFIG.WAVE.INCREMENT;
    this.score += GAME_CONFIG.SCORE.WAVE_BONUS;
    this.events.emit('stats', { score: this.score, hp: this.cityHP, wave: this.wave });
    this.events.emit('waveStart', this.wave);
    this._startWaveTimer();
  }

  _onPlayerFire(pointer) {
    const interceptor = this.ironDome.fire(pointer.x, pointer.y, this.interceptorGroup);
    if (!interceptor) return;
  }

  _onIntercept(interceptorSprite, missileSprite) {
    const pos = { x: interceptorSprite.x, y: interceptorSprite.y };
    interceptorSprite.destroy();
    missileSprite.destroy();

    new Explosion(this, pos.x, pos.y, 'large');
    this.score += GAME_CONFIG.SCORE.INTERCEPT;
    this.events.emit('stats', { score: this.score, hp: this.cityHP, wave: this.wave });
    this.events.emit('intercept');

    this._checkWaveEnd();
  }

  _onMissileImpact(missileSprite) {
    const pos = { x: missileSprite.x, y: missileSprite.y };
    missileSprite.destroy();

    new Explosion(this, pos.x, pos.y, 'small');
    this.cityHP = Math.max(0, this.cityHP - 1);
    this.score = Math.max(0, this.score - GAME_CONFIG.SCORE.MISS_PENALTY);
    this.events.emit('stats', { score: this.score, hp: this.cityHP, wave: this.wave });
    this.events.emit('impact');

    if (this.cityHP <= 0) {
      this._gameOver();
    } else {
      this._checkWaveEnd();
    }
  }

  _gameOver() {
    this.spawnTimer?.remove(false);
    this.input.off('pointerdown', this._onPlayerFire, this);
    this.time.delayedCall(1200, () => {
      this.scene.stop('UIScene');
      this.scene.start('GameOverScene', { score: this.score, wave: this.wave });
    });
  }

  _cullOffscreen() {
    // Destroy interceptors that flew off-screen
    this.interceptorGroup.getChildren().forEach((c) => {
      if (c.y < -50 || c.x < -50 || c.x > GAME_CONFIG.WIDTH + 50) c.destroy();
    });
  }
}
