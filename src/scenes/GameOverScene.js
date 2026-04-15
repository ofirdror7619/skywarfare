import * as Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * GameOverScene - shown when city HP reaches 0.
 */
export default class GameOverScene extends Phaser.Scene {
  constructor() {
    super({ key: 'GameOverScene' });
  }

  init(data) {
    this.finalScore = data.score ?? 0;
    this.finalWave = data.wave ?? 1;
  }

  create() {
    const { WIDTH, HEIGHT } = GAME_CONFIG;
    const cx = WIDTH / 2;

    const back = this.add.rectangle(cx, HEIGHT / 2, WIDTH, HEIGHT, 0x030512, 1).setDepth(10);
    const fogA = this.add.circle(cx - 220, HEIGHT / 2 - 100, 260, 0x0d2d42, 0.2).setDepth(10);
    const fogB = this.add.circle(cx + 220, HEIGHT / 2 + 80, 300, 0x3a1132, 0.18).setDepth(10);
    const vignette = this.add.rectangle(cx, HEIGHT / 2, WIDTH, HEIGHT, 0x000000, 0.36).setDepth(10);

    [back, fogA, fogB, vignette].forEach((obj) => obj.setAlpha(0));
    this.tweens.add({
      targets: [back, fogA, fogB, vignette],
      alpha: { from: 0, to: 1 },
      duration: 550,
      ease: 'Sine.easeOut',
    });

    const frame = this.add.graphics().setDepth(11);
    frame.fillStyle(0x081326, 0.88);
    frame.fillRoundedRect(cx - 250, HEIGHT / 2 - 180, 500, 380, 16);
    frame.lineStyle(2, 0x68e8ff, 0.75);
    frame.strokeRoundedRect(cx - 250, HEIGHT / 2 - 180, 500, 380, 16);
    frame.fillStyle(0x12253a, 0.85);
    frame.fillRoundedRect(cx - 250, HEIGHT / 2 - 180, 500, 46, { tl: 16, tr: 16, bl: 0, br: 0 });
    frame.fillStyle(0x6be7ff, 0.2);
    frame.fillRect(cx - 224, HEIGHT / 2 - 142, 448, 1);

    const heading = this.add.text(cx, HEIGHT / 2 - 124, 'MISSION FAILED', {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '50px',
      fontStyle: '700',
      color: '#ff5f83',
      stroke: '#280311',
      strokeThickness: 5,
      letterSpacing: 4,
      shadow: { offsetX: 0, offsetY: 0, color: '#ff4f74', blur: 12, fill: true },
    }).setOrigin(0.5).setDepth(12);

    const subtitle = this.add.text(cx, HEIGHT / 2 - 86, 'DEFENSE GRID BREACHED', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '14px',
      fontStyle: '600',
      color: '#88abc6',
      letterSpacing: 2,
    }).setOrigin(0.5).setDepth(12);

    const scoreCard = this.add.rectangle(cx, HEIGHT / 2 - 18, 420, 66, 0x0c1e31, 0.88)
      .setStrokeStyle(1, 0x4ec9f2, 0.65)
      .setDepth(12);

    const scoreLabel = this.add.text(cx - 170, HEIGHT / 2 - 34, 'FINAL SCORE', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '13px',
      fontStyle: '700',
      color: '#85abc8',
      letterSpacing: 1.6,
    }).setOrigin(0, 0.5).setDepth(12);

    const scoreValue = this.add.text(cx + 170, HEIGHT / 2 - 34, String(this.finalScore).padStart(6, '0'), {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '33px',
      fontStyle: '700',
      color: '#b7f8ff',
      shadow: { offsetX: 0, offsetY: 0, color: '#65e8ff', blur: 10, fill: true },
    }).setOrigin(1, 0.5).setDepth(12);

    const waveLabel = this.add.text(cx - 170, HEIGHT / 2 + 2, 'WAVES SURVIVED', {
      fontFamily: '"Exo 2", "Segoe UI", sans-serif',
      fontSize: '13px',
      fontStyle: '700',
      color: '#85abc8',
      letterSpacing: 1.6,
    }).setOrigin(0, 0.5).setDepth(12);

    const waveValue = this.add.text(cx + 170, HEIGHT / 2 + 2, `${Math.max(0, this.finalWave - 1)}`, {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '26px',
      fontStyle: '700',
      color: '#9edbff',
    }).setOrigin(1, 0.5).setDepth(12);

    const playAgain = this._createActionButton({
      x: cx,
      y: HEIGHT / 2 + 88,
      label: 'REDEPLOY',
      width: 330,
      height: 52,
      colors: {
        fill: 0x35101f,
        fillHover: 0x4c1429,
        border: 0xff5f83,
        accent: 0xff7a9b,
        text: '#ff9db5',
      },
      onClick: () => this.scene.start('GameScene'),
    });

    const mainMenu = this._createActionButton({
      x: cx,
      y: HEIGHT / 2 + 152,
      label: 'RETURN TO COMMAND',
      width: 330,
      height: 46,
      colors: {
        fill: 0x102337,
        fillHover: 0x16314c,
        border: 0x66d8ff,
        accent: 0x8ae8ff,
        text: '#99e7ff',
      },
      onClick: () => this.scene.start('MenuScene'),
    });

    const uiItems = [
      frame,
      heading,
      subtitle,
      scoreCard,
      scoreLabel,
      scoreValue,
      waveLabel,
      waveValue,
      playAgain,
      mainMenu,
    ];

    uiItems.forEach((item) => item.setAlpha(0));
    this.tweens.add({
      targets: uiItems,
      alpha: 1,
      duration: 320,
      delay: 220,
      ease: 'Sine.easeOut',
    });

    this.tweens.add({
      targets: [fogA, fogB],
      x: '+=14',
      y: '-=10',
      duration: 3200,
      yoyo: true,
      repeat: -1,
      ease: 'Sine.easeInOut',
    });
  }

  _createActionButton({ x, y, label, width, height, colors, onClick }) {
    const container = this.add.container(x, y).setDepth(12);

    const bg = this.add.rectangle(0, 0, width, height, colors.fill, 0.94)
      .setStrokeStyle(2, colors.border, 0.95);
    const leftCut = this.add.triangle(-width / 2 + 18, 0, 0, 0, 14, -height / 2 + 4, 14, height / 2 - 4, colors.accent, 0.22)
      .setOrigin(0.5);
    const rightTag = this.add.rectangle(width / 2 - 24, 0, 24, height - 10, colors.accent, 0.16).setOrigin(0.5);
    const line = this.add.rectangle(0, height / 2 - 1, width - 8, 1, colors.accent, 0.5).setOrigin(0.5);

    const text = this.add.text(0, 0, label, {
      fontFamily: 'Oxanium, "Exo 2", "Segoe UI", sans-serif',
      fontSize: '21px',
      fontStyle: '700',
      color: colors.text,
      letterSpacing: 2,
    }).setOrigin(0.5);

    const hit = this.add.rectangle(0, 0, width, height, 0xffffff, 0)
      .setInteractive({ useHandCursor: true });

    hit.on('pointerover', () => {
      bg.setFillStyle(colors.fillHover, 0.98);
      text.setScale(1.02);
    });

    hit.on('pointerout', () => {
      bg.setFillStyle(colors.fill, 0.94);
      text.setScale(1);
    });

    hit.on('pointerdown', onClick);

    container.add([bg, leftCut, rightTag, line, text, hit]);
    return container;
  }
}
