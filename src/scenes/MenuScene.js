import * as Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';
import { ensureBgmPlaying, initializeAudioSettings } from '../audio/AudioManager.js';

/**
 * MenuScene — title screen with start button.
 */
export default class MenuScene extends Phaser.Scene {
  constructor() {
    super({ key: 'MenuScene' });
  }

  create() {
    initializeAudioSettings(this);
    const { WIDTH, HEIGHT } = GAME_CONFIG;
    const cx = WIDTH / 2;
    const cy = HEIGHT / 2;
    const startGame = () => {
      ensureBgmPlaying(this);
      this.scene.start('GameScene');
    };

    this.cameras.main.setBackgroundColor('#040014');
    this._buildBackdrop(WIDTH, HEIGHT, cx, cy);

    const clickZone = this.add
      .zone(cx, cy, WIDTH, HEIGHT)
      .setOrigin(0.5)
      .setInteractive({ useHandCursor: true });

    const logo = this.add.image(cx, cy, 'opening-logo').setOrigin(0.5);
    const maxWidth = WIDTH * 0.72;
    const maxHeight = HEIGHT * 0.52;
    const scale = Math.min(maxWidth / logo.width, maxHeight / logo.height, 1);

    logo
      .setScale(scale)
      .setInteractive({ useHandCursor: true });

    const startText = this.add.text(cx, cy + (logo.displayHeight / 2) + 42, 'CLICK TO START', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '20px',
      fontStyle: '700',
      color: '#8bf5ff',
      letterSpacing: 3,
      shadow: { offsetX: 0, offsetY: 0, color: '#00d9ff', blur: 14, fill: true },
    }).setOrigin(0.5);

    this.add.text(cx, cy + (logo.displayHeight / 2) + 12, 'By: Ofir Dror', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '20px',
      fontStyle: '700',
      color: '#8bf5ff',
      letterSpacing: 3,
      shadow: { offsetX: 0, offsetY: 0, color: '#00d9ff', blur: 14, fill: true },
    }).setOrigin(0.5);

    logo.on('pointerover', () => logo.setScale(scale * 1.02));
    logo.on('pointerout', () => logo.setScale(scale));
    logo.on('pointerdown', startGame);
    clickZone.on('pointerdown', startGame);

    this.tweens.add({
      targets: logo,
      alpha: { from: 0.92, to: 1 },
      duration: 900,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.tweens.add({
      targets: startText,
      alpha: { from: 0.52, to: 1 },
      duration: 760,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  _buildBackdrop(width, height, cx, cy) {
    this.add.rectangle(cx, cy, width, height, 0x080015, 1).setDepth(-30);

    this.add.image(cx, cy, 'background')
      .setDisplaySize(width, height)
      .setTint(0xb95cff, 0x5aa7ff, 0x2a3a86, 0x130b3d)
      .setAlpha(0.4)
      .setDepth(-28);

    const beamA = this.add.rectangle(cx - 220, cy - 50, 420, 90, 0x31c8ff, 0.1).setAngle(-18).setDepth(-27);
    const beamB = this.add.rectangle(cx + 250, cy + 20, 460, 100, 0xff3cc0, 0.08).setAngle(16).setDepth(-27);

    const grid = this.add.graphics().setDepth(-26);
    grid.lineStyle(1, 0x56d6ff, 0.2);
    for (let y = height * 0.58; y < height; y += 26) {
      grid.lineBetween(0, y, width, y);
    }
    for (let x = 0; x <= width; x += 56) {
      grid.lineBetween(x, height * 0.58, x, height);
    }

    const scanlines = this.add.graphics().setDepth(-25);
    scanlines.lineStyle(1, 0x5ad8ff, 0.08);
    for (let y = 0; y < height; y += 4) {
      scanlines.lineBetween(0, y, width, y);
    }

    const vignette = this.add.rectangle(cx, cy, width, height, 0x000000, 0.35).setDepth(-24);

    const stars = this.add.particles(0, 0, 'particle', {
      x: { min: 0, max: width },
      y: { min: 0, max: height * 0.66 },
      speedY: { min: 2, max: 9 },
      speedX: { min: -1.5, max: 1.5 },
      lifespan: { min: 2400, max: 4200 },
      scale: { start: 0.35, end: 0 },
      alpha: { start: 0.36, end: 0 },
      frequency: 110,
      quantity: 1,
      tint: [0x6ee6ff, 0xff66d8, 0x8f6dff],
      blendMode: 'ADD',
    }).setDepth(-23);

    const neonFrame = this.add.rectangle(cx, cy, width - 30, height - 30, 0x000000, 0)
      .setStrokeStyle(2, 0x42d8ff, 0.28)
      .setDepth(-22);

    this.tweens.add({
      targets: [beamA, beamB],
      alpha: '+=0.06',
      duration: 2600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.tweens.add({
      targets: stars,
      alpha: { from: 0.85, to: 1 },
      duration: 1700,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.tweens.add({
      targets: vignette,
      alpha: { from: 0.3, to: 0.4 },
      duration: 2200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.tweens.add({
      targets: [beamA, beamB],
      x: '+=24',
      duration: 2800,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });

    this.tweens.add({
      targets: neonFrame,
      alpha: { from: 0.18, to: 0.34 },
      duration: 1600,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }
}
