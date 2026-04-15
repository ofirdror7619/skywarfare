import * as Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';
import backgroundUrl from '../assets/game/background.png?url';
import iranianRocketUrl from '../assets/game/iranian-rocket.png?url';
import ironDomeUrl from '../assets/game/iron-dome.png?url';
import ironDomeRocketUrl from '../assets/game/iron-dome-rocket.png?url';
import musicUrl from '../assets/audio/music.mp3?url';
import alarmUrl from '../assets/audio/alarm.mp3?url';
import iranianRocketBoomUrl from '../assets/audio/iranian-rocket-boom.mp3?url';
import ironDomeRocketLaunchUrl from '../assets/audio/iron-dome-rocket-launch.mp3?url';
import ironDomeRocketBoomUrl from '../assets/audio/iron-dome-rocket-boom.mp3?url';
import openingLogoUrl from '../assets/opening/logo.png?url';

/**
 * PreloadScene — loads real assets and generates procedural textures.
 */
export default class PreloadScene extends Phaser.Scene {
  constructor() {
    super({ key: 'PreloadScene' });
  }

  preload() {
    this._createLoadingBar();

    // ── Real image assets ────────────────────────────────────────────────────
    this.load.image('background', backgroundUrl);
    this.load.image('iranian-rocket', iranianRocketUrl);
    this.load.image('iron-dome',  ironDomeUrl);
    this.load.image('iron-dome-rocket', ironDomeRocketUrl);
    this.load.image('opening-logo', openingLogoUrl);
    this.load.audio('bgm', musicUrl);
    this.load.audio('sfx-alarm', alarmUrl);
    this.load.audio('sfx-iranian-impact', iranianRocketBoomUrl);
    this.load.audio('sfx-iron-dome-launch', ironDomeRocketLaunchUrl);
    this.load.audio('sfx-iron-dome-boom', ironDomeRocketBoomUrl);

    // ── Future assets (uncomment when ready) ────────────────────────────────
    // this.load.audio('launch',    'assets/audio/launch.mp3');
    // this.load.audio('explosion', 'assets/audio/explosion.mp3');
    // this.load.audio('bgm',       'assets/audio/bgm.mp3');
    // ────────────────────────────────────────────────────────────────────────
  }

  create() {
    this._generateTextures();
    this.scene.start('MenuScene');
  }

  // ── Private helpers ────────────────────────────────────────────────────────

  _createLoadingBar() {
    const { WIDTH, HEIGHT } = GAME_CONFIG;
    const cx = WIDTH / 2;
    const cy = HEIGHT / 2;

    this.add.rectangle(cx, cy - 30, 400, 4, 0x333366);
    const bar = this.add.rectangle(cx - 200, cy - 30, 0, 4, 0x44aaff).setOrigin(0, 0.5);
    const label = this.add.text(cx, cy, 'Loading…', {
      font: '18px monospace',
      color: GAME_CONFIG.COLORS.HUD_TEXT,
    }).setOrigin(0.5);

    this.load.on('progress', (v) => {
      bar.width = 400 * v;
      label.setText(`Loading… ${Math.floor(v * 100)}%`);
    });
  }

  _generateTextures() {
    const g = this.make.graphics({ x: 0, y: 0, add: false });

    // Incoming missile (8×30)
    g.clear();
    g.fillStyle(GAME_CONFIG.COLORS.MISSILE);
    g.fillTriangle(4, 0, 0, 8, 8, 8); // nose
    g.fillRect(2, 8, 4, 14);           // body
    g.fillStyle(0xff6600);
    g.fillTriangle(1, 22, 4, 30, 7, 22); // fin
    g.generateTexture('missile', 8, 30);

    // Interceptor (6×20)
    g.clear();
    g.fillStyle(GAME_CONFIG.COLORS.INTERCEPTOR);
    g.fillTriangle(3, 0, 0, 6, 6, 6);
    g.fillRect(1, 6, 4, 12);
    g.fillStyle(0xffffff);
    g.fillTriangle(0, 18, 3, 24, 6, 18);
    g.generateTexture('interceptor', 6, 24);

    // Explosion particle (8×8 circle)
    g.clear();
    g.fillStyle(0xffffff);
    g.fillCircle(4, 4, 4);
    g.generateTexture('particle', 8, 8);

    g.destroy();
  }
}
