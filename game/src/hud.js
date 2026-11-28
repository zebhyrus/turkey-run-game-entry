// HUD: score, distance, feathers, stamina, zone, goals, combo and banners.
import { VIEW_W, VIEW_H, ZONES, GOALS, ESCAPE_METERS } from './config.js';

function panel(ctx, x, y, w, h) {
  ctx.fillStyle = 'rgba(43,26,18,0.82)';
  ctx.beginPath();
  ctx.roundRect(x, y, w, h, 12);
  ctx.fill();
  ctx.strokeStyle = 'rgba(255,210,63,0.5)';
  ctx.lineWidth = 2;
  ctx.stroke();
}

function feather(ctx, x, y, alive) {
  ctx.save();
  ctx.translate(x, y);
  ctx.fillStyle = alive ? '#e8b04b' : 'rgba(120,90,60,0.55)';
  ctx.beginPath();
  ctx.ellipse(0, 0, 9, 16, 0.4, 0, Math.PI * 2);
  ctx.fill();
  ctx.strokeStyle = alive ? '#c1442e' : '#5d3a1a';
  ctx.lineWidth = 2;
  ctx.beginPath();
  ctx.moveTo(0, -14);
  ctx.lineTo(3, 14);
  ctx.stroke();
  ctx.restore();
}

export function drawHud(ctx, game) {
  const w = game.world;
  panel(ctx, 16, 14, 330, 108);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.textAlign = 'left';
  ctx.fillText('SCORE', 32, 38);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 40px sans-serif';
  ctx.fillText(String(Math.floor(game.score)), 32, 78);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('DISTANCE', 32, 106);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText(Math.floor(w.distance) + ' m', 130, 106);

  panel(ctx, 362, 14, 250, 108);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('LIVES', 378, 38);
  for (let i = 0; i < 3; i++) feather(ctx, 396 + i * 34, 62, i < game.lives);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('SPRINT', 378, 100);
  ctx.fillStyle = '#4a2f14';
  ctx.fillRect(452, 88, 140, 14);
  ctx.fillStyle = game.stamina > 25 ? '#4e9b47' : '#c1442e';
  ctx.fillRect(452, 88, 140 * Math.max(0, game.stamina / 100), 14);

  panel(ctx, 628, 14, 250, 108);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('ZONE', 644, 38);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 24px sans-serif';
  ctx.fillText(ZONES[w.zone].name + '  ' + (w.zone + 1) + '/3', 644, 70);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('FARMER GAP', 644, 100);
  ctx.fillStyle = '#4a2f14';
  ctx.fillRect(760, 88, 100, 14);
  ctx.fillStyle = w.farmerGap > 60 ? '#4e9b47' : '#c1442e';
  ctx.fillRect(760, 88, 100 * Math.max(0, w.farmerGap / 260), 14);

  panel(ctx, 894, 14, 370, 108);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 15px sans-serif';
  ctx.fillText('ESCAPE GOALS', 910, 38);
  const done = goalDone(game);
  GOALS.forEach((g, i) => {
    const y = 62 + i * 20;
    ctx.fillStyle = done[i] ? '#4e9b47' : '#fff';
    ctx.font = 'bold 15px sans-serif';
    ctx.fillText((done[i] ? '✓ ' : '○ ') + g.label, 910, y);
  });

  panel(ctx, 16, 134, 360, 52);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('COMBO x' + game.combo, 32, 168);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 16px sans-serif';
  ctx.fillText('CORN ' + game.corn + '   KNIVES ' + game.knivesDodged, 200, 168);

  ctx.fillStyle = 'rgba(43,26,18,0.82)';
  ctx.beginPath();
  ctx.roundRect(280, 748, 720, 38, 10);
  ctx.fill();
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 17px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('A D lanes   W jump   S slide   SPACE sprint   CLICK jump   ENTER start   M sound', 640, 773);
  ctx.textAlign = 'left';

  if (game.banner && game.banner.time > 0) {
    const a = Math.min(1, game.banner.time * 2);
    ctx.globalAlpha = a;
    ctx.font = 'bold 52px sans-serif';
    ctx.textAlign = 'center';
    ctx.lineWidth = 8;
    ctx.strokeStyle = '#2b1a12';
    ctx.strokeText(game.banner.text, VIEW_W / 2, 300);
    ctx.fillStyle = game.banner.color || '#ffd23f';
    ctx.fillText(game.banner.text, VIEW_W / 2, 300);
    if (game.banner.sub) {
      ctx.font = 'bold 24px sans-serif';
      ctx.lineWidth = 6;
      ctx.strokeText(game.banner.sub, VIEW_W / 2, 340);
      ctx.fillStyle = '#fff';
      ctx.fillText(game.banner.sub, VIEW_W / 2, 340);
    }
    ctx.globalAlpha = 1;
    ctx.textAlign = 'left';
  }
  if (game.flash > 0) {
    ctx.fillStyle = 'rgba(193,68,46,' + Math.min(0.45, game.flash * 0.4) + ')';
    ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  }
}

export function goalDone(game) {
  return [
    game.world.distance >= 500,
    game.knivesDodged >= 10,
    game.corn >= 8,
  ];
}

export function drawTitle(ctx, game) {
  ctx.fillStyle = 'rgba(43,26,18,0.55)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 26px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('THANKSGIVING IS COMING AND YOU ARE THE MAIN COURSE', 640, 150);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 110px sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#2b1a12';
  ctx.strokeText('TURKEY RUN', 640, 270);
  ctx.fillText('TURKEY RUN', 640, 270);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 30px sans-serif';
  ctx.fillText('Outrun the farmer. Dodge the oven and the carving knife.', 640, 320);
  ctx.fillStyle = '#2b1a12';
  ctx.beginPath();
  ctx.roundRect(380, 360, 520, 64, 14);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 26px sans-serif';
  ctx.fillText('3 ZONES · 3 POWER UPS · 2 ENDINGS', 640, 400);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Farmyard · Barn · Forest Edge', 640, 460);
  ctx.fillText('Farmer · Guard dog · Rolling oven', 640, 494);
  ctx.fillText('Corn · Feather sprint · Pie shield', 640, 528);
  const pulse = 0.6 + Math.sin(game.time * 4) * 0.4;
  ctx.globalAlpha = pulse;
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 34px sans-serif';
  ctx.fillText('PRESS ENTER OR CLICK TO START', 640, 610);
  ctx.globalAlpha = 1;
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('A D lanes   W jump   S slide   SPACE sprint   CLICK jump', 640, 660);
  ctx.textAlign = 'left';
}

export function drawEnd(ctx, game) {
  ctx.fillStyle = 'rgba(43,26,18,0.72)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  const won = game.ending === 'escaped';
  ctx.textAlign = 'center';
  ctx.fillStyle = won ? '#4e9b47' : '#c1442e';
  ctx.font = 'bold 96px sans-serif';
  ctx.lineWidth = 10;
  ctx.strokeStyle = '#2b1a12';
  ctx.strokeText(won ? 'ESCAPED!' : 'CAUGHT!', 640, 260);
  ctx.fillText(won ? 'ESCAPED!' : 'CAUGHT!', 640, 260);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText(won ? 'The turkey made it past the Forest Edge. Dinner is cancelled.' : 'The farmer got his Thanksgiving dinner after all.', 640, 320);
  panel(ctx, 440, 360, 400, 190);
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 18px sans-serif';
  ctx.fillText('FINAL SCORE', 640, 392);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 56px sans-serif';
  ctx.fillText(String(Math.floor(game.score)), 640, 452);
  ctx.fillStyle = '#ffe9a8';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText(Math.floor(game.world.distance) + ' m   ·   ' + game.corn + ' corn   ·   ' + game.knivesDodged + ' knives dodged', 640, 500);
  ctx.fillStyle = '#2b1a12';
  ctx.beginPath();
  ctx.roundRect(480, 580, 320, 64, 14);
  ctx.fill();
  ctx.fillStyle = '#ffd23f';
  ctx.font = 'bold 28px sans-serif';
  ctx.fillText('RESTART', 640, 622);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 20px sans-serif';
  ctx.fillText('Press ENTER or click RESTART to run again', 640, 680);
  ctx.textAlign = 'left';
}

export function drawPaused(ctx) {
  ctx.fillStyle = 'rgba(43,26,18,0.6)';
  ctx.fillRect(0, 0, VIEW_W, VIEW_H);
  ctx.fillStyle = '#fff';
  ctx.font = 'bold 64px sans-serif';
  ctx.textAlign = 'center';
  ctx.fillText('PAUSED', 640, 400);
  ctx.font = 'bold 22px sans-serif';
  ctx.fillText('Press P to keep running', 640, 450);
  ctx.textAlign = 'left';
}
