'use strict';

const feedbackInk = '#356c69';
const feedbackCopper = '#a65a3f';
const feedbackBlue = '#39688b';

function feedbackVisible(point, radius) {
  const scale = baseScale * camera.zoom;
  return Math.abs(point.x - camera.x) < width / (2 * scale) + radius
    && Math.abs(point.y + sheetOffset() - camera.y) < height / (2 * scale * tilt) + radius;
}

function feedbackArc(point, radius, amount, color = feedbackInk, strokeWidth = 2) {
  if (!feedbackVisible(point, radius) || amount <= 0) return;
  ctx.beginPath();
  ctx.ellipse(point.x, point.y, radius, radius * .86, 0, -Math.PI / 2, -Math.PI / 2 + TAU * Math.min(1, amount));
  ctx.lineWidth = strokeWidth;
  ctx.strokeStyle = color;
  ctx.stroke();
}

function feedbackSignal(point, radius, color = feedbackInk) {
  const wave = reduced.matches ? .4 : (1 + Math.sin(elapsed * 5)) / 2;
  ctx.globalAlpha = .81 - wave * .36;
  feedbackArc(point, radius + wave * 6, 1, color);
  ctx.globalAlpha = 1;
}

function feedbackWire(curves, color = feedbackInk, reverse = false) {
  if (!curves?.length) return;
  traceCurves(ctx, curves);
  ctx.strokeStyle = color;
  ctx.lineWidth = 2.6;
  ctx.lineCap = 'round';
  ctx.globalAlpha = .69;
  if (!reduced.matches) {
    ctx.setLineDash([7, 17]);
    ctx.lineDashOffset = elapsed * (reverse ? 42 : -42);
  }
  ctx.stroke();
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

function feedbackRail(object, towardStart) {
  const end = towardStart ? object.rail.start : object.rail.finish;
  feedbackSignal(end, object.radius + 8, feedbackCopper);
  if (!feedbackVisible(object, 48)) return;
  const p = object.rail.point(object.position);
  const direction = towardStart ? -1 : 1;
  const x = object.x + p.tx * direction * (object.radius + 21);
  const y = object.y + p.ty * direction * (object.radius + 21);
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(Math.atan2(p.ty * direction, p.tx * direction));
  ctx.beginPath();
  ctx.moveTo(-7, -6);
  ctx.lineTo(2, 0);
  ctx.lineTo(-7, 6);
  ctx.strokeStyle = feedbackCopper;
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.restore();
}

function rollerWarning(roller, phase) {
  if (phase < 4.1 || phase >= 6.05 || !feedbackVisible(roller, roller.width)) return;
  const left = roller.x - roller.width / 2;
  const hot = phase >= 5.25;
  ctx.fillStyle = hot ? '#ae593544' : '#ac704130';
  ctx.fillRect(left, roller.y - 35, roller.width, 70);
  ctx.beginPath();
  ctx.moveTo(left, roller.y + 35);
  ctx.lineTo(left + roller.width, roller.y + 35);
  ctx.strokeStyle = hot ? '#a55f45' : '#ac734c';
  ctx.lineWidth = 1.8;
  ctx.stroke();
}

function suctionStreaks(drain, strength) {
  if (strength < .1 || !feedbackVisible(drain, 360)) return;
  ctx.strokeStyle = feedbackBlue;
  ctx.lineWidth = 1.55;
  ctx.lineCap = 'round';
  const shift = reduced.matches ? .32 : elapsed * .85;
  for (let i = 0; i < 12; i++) {
    const phase = (i / 12 + shift) % 1;
    const angle = i * 2.39996 + phase * .8;
    const radius = 49 + (1 - phase) * 315;
    ctx.globalAlpha = strength * Math.sin(Math.PI * phase) * .52;
    ctx.beginPath();
    ctx.moveTo(drain.x + Math.cos(angle) * (radius + 20), drain.y + Math.sin(angle) * (radius + 20));
    ctx.lineTo(drain.x + Math.cos(angle + .055) * radius, drain.y + Math.sin(angle + .055) * radius);
    ctx.stroke();
  }
  ctx.globalAlpha = 1;
}

function drawFirstTrace() {
  if (weight.seated) return;
  ctx.save();
  ctx.strokeStyle = '#3d665d';
  ctx.globalAlpha = tutorial.stage === 'move' || tutorial.stage === 'maze' ? .69 : .38;
  ctx.lineWidth = 4;
  ctx.lineCap = 'round';
  ctx.setLineDash([1, 15]);
  ctx.beginPath();
  ctx.moveTo(spawn.x, spawn.y + 49);
  ctx.lineTo(spawn.x, topoLayout.paths[0].points[0][1]);
  for (const {points} of topoLayout.paths.slice(0, 2)) {
    ctx.bezierCurveTo(...points[1], ...points[2], ...points[3]);
  }
  ctx.stroke();
  ctx.restore();
}

const chapterFeedback = {
  // The first failed push turns passive ink into a visual target.
  1() {
    drawFirstTrace();
    if (tutorial.stage === 'block' || tutorial.stage === 'push') feedbackRail(weight, false);
    if (tutorial.stage === 'ink') {
      for (const pool of inkPools) {
        if (pool.amount >= .12) feedbackSignal(pool, 14 + Math.sqrt(pool.amount) * 25, feedbackBlue);
      }
      feedbackArc(weight, weight.radius + 9, drop.ink / requiredInk, feedbackCopper, 3);
    }
    if (tutorial.stage === 'button') feedbackSignal(plate, 31, feedbackCopper);
    if (tutorial.stage === 'shed') {
      const [x, y] = topoLayout.gate.points[0];
      feedbackSignal({x, y}, 38);
    }
  },

  // The same shuttle changes destination when the heavy sink is seated.
  2() {
    if (tutorial.stage === 'approach' || tutorial.stage === 'shed') {
      const entry = topoLayout.paths[0].points[0];
      const color = drop.bodyRadius > passage.maxRadius ? feedbackCopper : feedbackInk;
      feedbackSignal({x: entry[0], y: entry[1] + 31}, 33, color);
    }
    if (tutorial.stage === 'spool' || tutorial.stage === 'reroute') feedbackRail(spool, weight.seated);
    if (spool.seated && !bypassOpened) feedbackWire(topoLayout.mechanismWire, feedbackCopper);
    if (bypassOpened && weight.seated && spool.atStart) feedbackWire(topoLayout.latchWire, feedbackBlue);
  },

  // Dry breaks keep their gap. Only a physically joined pair carries a pulse.
  3() {
    topoLayout.circuits.forEach((point, index) => {
      if (!feedbackVisible(point, 45)) return;
      if (mechanisms.links[index]) {
        feedbackArc(point, 29, 1, feedbackBlue, 2.6);
        const half = point.gap / 2;
        const phase = reduced.matches ? .5 : (elapsed * 1.52 + index * .3) % 1;
        oval(ctx, point.x - half + phase * point.gap, point.y - 2, 4, 3, '#dff8e9');
      } else if (Math.hypot(point.x - drop.x, point.y - drop.y) < 128) {
        feedbackArc(point, 29, .71, '#886d5a');
      }
    });
    if (mechanisms.firstLatched) feedbackArc(topoLayout.latch, 30, 1, feedbackCopper);
  },

  // The painted danger zone matches the roller timing and collision envelope.
  4() {
    topoLayout.rollers.forEach((roller, index) => rollerWarning(roller, mechanisms.rollerPhase(index)));
    if (mechanisms.shutterLatched && !mechanisms.exitSecured) {
      feedbackArc(plate, 44, mechanisms.shutterTimer / shutterWindow(), feedbackCopper, 3);
    }
  },

  // Players can compare the two portions from either side of the divide.
  5() {
    const difference = cupLoads[0] - drop.ink;
    const balanced = cupLoads[0] >= topoLayout.cupRequired && Math.abs(difference) <= topoLayout.balanceTolerance;
    const upperColor = balanced || difference > 0 ? feedbackInk : feedbackCopper;
    const lowerColor = balanced || difference < 0 ? feedbackInk : feedbackCopper;
    feedbackArc(topoLayout.cups[0], 52, cupLoads[0], upperColor, 4);
    feedbackArc(plate, 52, drop.ink, lowerColor, 4);
    feedbackArc(plate, 59, mechanisms.balanceCharge / .8, feedbackInk, 2);
    if (mechanisms.balanceReady) feedbackWire(topoLayout.exitWire);
  },

  // The two brackets get separate colours and the drive direction is visible.
  6() {
    const movingRight = !mechanisms.surveyed && !weight.seated;
    const movingLeft = mechanisms.surveyed && !weight.atStart;
    if (!mechanisms.sealed && (movingRight || movingLeft)) feedbackRail(weight, movingLeft);
    if (gateOpening > .82) feedbackWire([topoLayout.gate.points], feedbackCopper);
    if (lowerOpening > .82) feedbackWire([topoLayout.lowerGate.points], feedbackBlue);
  },

  // The fragile strip and the dry detour have different visual states.
  7() {
    const seam = topoLayout.fragile;
    if (mechanisms.fracture > 0) {
      const warning = mechanisms.fracture / seam.duration;
      feedbackArc(drop, drop.bodyRadius + 13, warning, feedbackCopper, 3);
    } else if (!mechanisms.bridgeLatched && drop.y < seam.top) {
      feedbackArc({x: passage.x, y: seam.top}, 42, 1, drop.ink > seam.mass ? feedbackCopper : feedbackInk);
    }
    if (mechanisms.bridgeLatched) feedbackWire([topoLayout.gate.points], feedbackBlue);
  },

  // Active ink advances along the currently usable stroke.
  8() {
    if (mechanisms.phase === 0 && gateOpening > .72) feedbackWire([topoLayout.gate.points], feedbackBlue);
    if (mechanisms.phase === 1 && lowerOpening > .72) feedbackWire([topoLayout.lowerGate.points], feedbackCopper);
    if (mechanisms.printAge >= 0) feedbackArc(topoLayout.printMark, 47, mechanisms.printAge / 1.4, feedbackBlue, 3);
  },

  // The two levers show their contribution before the captive is released.
  9() {
    if (!mechanisms.released) {
      feedbackArc(topoLayout.cups[0], 46, cupLoads[0] / topoLayout.cupRequired);
      feedbackArc(plate, 44, mechanisms.charge / .62, feedbackCopper, 4);
      if (mechanisms.companion.awake > .55) feedbackSignal(topoLayout.captive, 45, '#92724c');
    } else if (!unlocked) feedbackWire([topoLayout.gate.points], feedbackBlue);
  },

  // The narrow lane distinguishes obstruction, waiting and live progress.
  10() {
    if (mechanisms.blocked) feedbackArc(plate, 54, 1, feedbackCopper, 3);
    if (mechanisms.assignment && !mechanisms.arrived) {
      if (mechanisms.holding) feedbackWire([topoLayout.lowerGate.points], feedbackBlue);
      const body = mechanisms.companion;
      const progress = (body.y - 1285) / (topoLayout.pilot.y - 1285);
      feedbackArc(plate, 54, progress, feedbackBlue, 4);
      feedbackArc(body, body.radius + 12, 1, mechanisms.holding ? feedbackBlue : feedbackCopper);
    }
  },

  // Hatches identify which face of the same sheet the player is standing on.
  11() {
    const color = mechanisms.layer === 'under' ? feedbackBlue : feedbackCopper;
    for (const hatch of topoLayout.hatches) feedbackArc(hatch, 46, .84, color, 2.8);
    if (mechanisms.layer === 'under' && mechanisms.topLoad >= topoLayout.cupRequired) {
      feedbackWire([topoLayout.underside.gate.points], feedbackBlue);
    }
  },

  // During feed, the contact behaves like a progress dial.
  12() {
    if (weight.seated && !mechanisms.running && !mechanisms.stopped) feedbackSignal(plate, 44);
    if (mechanisms.running) {
      feedbackArc(plate, 46, mechanisms.feedTime / 3.2, feedbackCopper, 4);
      feedbackWire(topoLayout.exitWire, feedbackBlue);
    }
  },

  // Suction strokes match the actual field. The pipe changes route on release.
  13() {
    suctionStreaks(topoLayout.drain, mechanisms.suction);
    if (mechanisms.redirected) {
      feedbackWire([topoLayout.mechanismWire[1]], feedbackBlue);
      feedbackArc(topoLayout.tank, 58, mechanisms.flushAge / .9, feedbackBlue, 3);
    }
  },

  // Each latching contact keeps a visible stamp after its ink is recovered.
  14() {
    topoLayout.fixPoints.forEach((point, index) => {
      if (mechanisms.fixed[index]) {
        feedbackArc(point, 36, 1, feedbackInk, 2.8);
        feedbackArc(point, 41, .65, feedbackInk, 1.2);
      } else if (cupLoads[index] >= topoLayout.cupRequired) feedbackSignal(point, 34, feedbackCopper);
    });
  },

  // The second driver and old ink bodies get their own act of awakening.
  15() {
    if (mechanisms.hold && !mechanisms.second.seated && Math.hypot(drop.x - mechanisms.second.x, drop.y - mechanisms.second.y) < 360) {
      feedbackRail(mechanisms.second, false);
    }
    if (mechanisms.awakened && mechanisms.wakeTime < 2.2) {
      for (let i = 0; i < mechanisms.crew.length; i++) {
        const age = mechanisms.wakeTime - i * .17;
        if (age >= 0 && age < 1.75) feedbackArc(mechanisms.crew[i], 17 + age * 21, 1 - age / 1.75, feedbackBlue);
      }
    }
  },

  // Arrivals form a visible cluster beneath the one collective exit.
  16() {
    if (mechanisms.returnOpen && !mechanisms.running) feedbackSignal(plate, 46);
    if (mechanisms.running) {
      feedbackArc(plate, 48, mechanisms.feedTime / 3.4, feedbackCopper, 3);
      for (const actor of mechanisms.party) {
        if (nearPoint(actor, well, 165)) feedbackArc(actor, actor.radius + 10, 1, '#827548');
      }
      if (unlocked) feedbackSignal(well, 54, '#a3844d');
    }
  },
};

function drawChapterFeedback() {
  ctx.save();
  chapterFeedback[levelNumber]();
  ctx.restore();
}
