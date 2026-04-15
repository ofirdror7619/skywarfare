import * as Phaser from 'phaser';
import { GAME_CONFIG } from '../config/gameConfig.js';

/**
 * UIScene — runs in parallel on top of GameScene.
 * Renders HUD: styled health / score panels, wave badge, and transient messages.
 */
export default class UIScene extends Phaser.Scene {
  constructor() {
    super({ key: 'UIScene' });
  }

  init(data) {
    this.gameScene = data.gameScene;
  }

  create() {
    const { WIDTH, COLORS } = GAME_CONFIG;

    this.healthPanel = this._createHudPanel(24, 18, 420, 68, false);
    this.scorePanel = this._createHudPanel(WIDTH - 304, 18, 280, 68, true);
    this.wavePanel = this.add.container(WIDTH / 2, 50).setScrollFactor(0);
    this._buildWaveBadge();

    this._buildHealthHud();
    this._buildReloadHud();
    this._buildScoreHud();

    // Transient message
    this.msgText = this.add.text(WIDTH / 2, 100, '', {
      font: 'bold 28px monospace',
      color: COLORS.SUCCESS_TEXT,
      stroke: '#000000',
      strokeThickness: 4,
    }).setOrigin(0.5).setAlpha(0).setScrollFactor(0);

    // Listen to GameScene events
    const gs = this.gameScene;
    gs.events.on('stats', this._onStats, this);
    gs.events.on('intercept', () => this._flashMessage('INTERCEPTED!', COLORS.SUCCESS_TEXT), this);
    gs.events.on('impact', () => this._flashMessage('CITY HIT!', COLORS.DANGER_TEXT), this);
    gs.events.on('waveStart', (w) => this._flashMessage(`WAVE ${w}`, '#ffdd44'), this);
    gs.events.on('launcherFired', this._onLauncherFired, this);

    this._updateReloadIndicator();

    this.events.once(Phaser.Scenes.Events.SHUTDOWN, () => {
      gs.events.off('stats', this._onStats, this);
      gs.events.off('launcherFired', this._onLauncherFired, this);
    });
  }

  update() {
    this._updateReloadIndicator();
  }

  // ── Handlers ───────────────────────────────────────────────────────────────

  _onStats({ score, hp, wave }) {
    this.scoreValue.setText(String(score).padStart(6, '0'));
    this.waveLabel.setText(`WAVE ${wave}`);
    this._updateHP(hp);
  }

  _onLauncherFired() {
    this._updateReloadIndicator(true);
  }

  _createHudPanel(x, y, width, height, mirror = false) {
    const container = this.add.container(x, y).setScrollFactor(0);
    const g = this.add.graphics();
    const notch = 18;
    const pts = mirror
      ? [
          { x: notch, y: 0 },
          { x: width, y: 0 },
          { x: width - notch, y: height },
          { x: 0, y: height },
        ]
      : [
          { x: 0, y: 0 },
          { x: width - notch, y: 0 },
          { x: width, y: height / 2 },
          { x: width - notch, y: height },
          { x: 0, y: height },
          { x: 14, y: height / 2 },
        ];

    g.fillStyle(0x07111f, 0.82);
    g.fillPoints(pts, true);
    g.lineStyle(3, 0xc9ab6a, 0.95);
    g.strokePoints(pts, true, true);

    g.lineStyle(1.5, 0x2f77d1, 0.7);
    g.strokePoints(pts.map((p) => ({ x: p.x + 8, y: p.y + 8 })), true, true);

    g.fillStyle(0x123052, 0.28);
    g.fillRect(20, 10, width - 40, height - 20);

    container.add(g);
    return container;
  }

  _buildHealthHud() {
    const iconBox = this.add.container(40, 19);
    const iconBg = this.add.rectangle(0, 0, 44, 30, 0x17304d, 0.95).setStrokeStyle(2, 0xc9ab6a);
    const shield1 = this.add.text(-8, -1, '🛡', { font: '18px Arial', color: '#9fd5ff' }).setOrigin(0.5);
    const shield2 = this.add.text(8, -1, '🛡', { font: '18px Arial', color: '#d7ecff' }).setOrigin(0.5);
    iconBox.add([iconBg, shield1, shield2]);

    const label = this.add.text(106, 19, 'HEALTH', {
      font: 'bold 21px Orbitron, monospace',
      color: '#d6dde7',
    }).setOrigin(0.5);

    const heartTray = this.add.rectangle(274, 19, 164, 34, 0x10233b, 0.95).setStrokeStyle(2, 0xc9ab6a);

    this.hpContainer = this.add.container(202, 4);
    this._buildHPHearts(GAME_CONFIG.CITY_HP);

    this.healthPanel.add([iconBox, label, heartTray, this.hpContainer]);
  }

  _buildReloadHud() {
    this.reloadContainer = this.add.container(28, 96).setScrollFactor(0);

    this.reloadIndicator = this.add.image(0, 0, 'ready-indicator').setOrigin(0, 0);
    const scale = Math.min(320 / this.reloadIndicator.width, 100 / this.reloadIndicator.height, 1);
    this.reloadIndicator.setScale(scale);

    this.reloadTimeText = this.add.text(
      this.reloadIndicator.displayWidth * 0.5,
      this.reloadIndicator.displayHeight * 0.75,
      '',
      {
        font: 'bold 22px Orbitron, monospace',
        color: '#d6e8ff',
        stroke: '#000000',
        strokeThickness: 4,
      },
    ).setOrigin(0.5);

    this.reloadContainer.add([this.reloadIndicator, this.reloadTimeText]);
  }

  _buildScoreHud() {
    const coin = this.add.container(40, 19);
    const coinOuter = this.add.circle(0, 0, 16, 0xf8c53f).setStrokeStyle(3, 0xffe38a);
    const coinInner = this.add.text(0, 0, '$', {
      font: 'bold 20px Arial',
      color: '#fff1a6',
    }).setOrigin(0.5);
    coin.add([coinOuter, coinInner]);

    this.scoreValue = this.add.text(78, 19, '000000', {
      font: 'bold 28px Orbitron, monospace',
      color: '#c5e8ff',
    }).setOrigin(0, 0.5);

    const pauseBox = this.add.rectangle(236, 19, 36, 34, 0x2b4b71, 0.95).setStrokeStyle(2, 0xc9ab6a);
    const pauseText = this.add.text(236, 18, 'II', {
      font: 'bold 22px monospace',
      color: '#ffe17f',
    }).setOrigin(0.5);

    this.scorePanel.add([coin, this.scoreValue, pauseBox, pauseText]);
  }

  _buildWaveBadge() {
    const g = this.add.graphics();
    g.fillStyle(0x08101d, 0.85);
    g.fillRoundedRect(-58, -18, 116, 36, 10);
    g.lineStyle(2, 0x4ea6ff, 0.8);
    g.strokeRoundedRect(-58, -18, 116, 36, 10);
    this.waveLabel = this.add.text(0, 0, 'WAVE 1', {
      font: 'bold 18px Orbitron, monospace',
      color: '#d8e9ff',
    }).setOrigin(0.5);
    this.wavePanel.add([g, this.waveLabel]);
  }

  _updateReloadIndicator(forceFlash = false) {
    const ironDome = this.gameScene?.ironDome;
    if (!ironDome || !this.reloadIndicator || !this.reloadTimeText) return;

    const remainingMs = ironDome.getCooldownRemaining();
    const ready = remainingMs <= 0;
    const desiredTexture = ready ? 'ready-indicator' : 'not-ready-indicator';

    if (this.reloadIndicator.texture.key !== desiredTexture) {
      this.reloadIndicator.setTexture(desiredTexture);
      const scale = Math.min(320 / this.reloadIndicator.width, 100 / this.reloadIndicator.height, 1);
      this.reloadIndicator.setScale(scale);

      this.reloadTimeText.setPosition(
        this.reloadIndicator.displayWidth * 0.5,
        this.reloadIndicator.displayHeight * 0.75,
      );
    }

    if (ready) {
      this.reloadTimeText.setText('');
      this.reloadIndicator.setAlpha(1);
      return;
    }

    const secondsLeft = Math.ceil(remainingMs / 1000);
    this.reloadTimeText.setText(`0:${String(secondsLeft).padStart(2, '0')}`);

    if (forceFlash) {
      this.tweens.killTweensOf(this.reloadIndicator);
      this.reloadIndicator.setAlpha(0.8);
      this.tweens.add({
        targets: this.reloadIndicator,
        alpha: 1,
        duration: 180,
        ease: 'Sine.easeOut',
      });
    }
  }

  _buildHPHearts(total) {
    this.hearts = [];
    for (let i = 0; i < total; i++) {
      const slot = this.add.rectangle(i * 34, 15, 28, 24, 0x1a2637, 0.6).setStrokeStyle(1, 0x503623, 0.8);
      const t = this.add.text(i * 34, 15, '❤', {
        font: '23px Arial',
        color: '#ff3d3d',
      }).setOrigin(0.5);
      this.hpContainer.add(slot);
      this.hpContainer.add(t);
      this.hearts.push(t);
    }
  }

  _updateHP(hp) {
    this.hearts.forEach((h, i) => {
      h.setColor(i < hp ? '#ff3d3d' : '#4a4a4a');
      h.setAlpha(i < hp ? 1 : 0.45);
    });
  }

  _flashMessage(text, color = '#ffffff') {
    this.msgText.setText(text).setColor(color).setAlpha(1);
    this.tweens.killTweensOf(this.msgText);
    this.tweens.add({
      targets: this.msgText,
      alpha: 0,
      duration: 900,
      ease: 'Linear',
      delay: 700,
    });
  }
}
