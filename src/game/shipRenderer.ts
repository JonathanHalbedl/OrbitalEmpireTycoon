import { SHIP_CLASSES } from './catalog';
import { DroneId, GameState } from './types';

export interface ShipRenderParams {
  ctx: CanvasRenderingContext2D;
  x: number;
  y: number;
  heading: number;
  state: GameState;
  trimColor: string;
  thrust: number;
  time: number;
  drillSpin: number;
  scannerAngle: number;
  upgradeGlow: number;
}

/** Draws a high-craft industrial spacecraft whose chassis & hardware visibly evolve with every upgrade. */
export function drawEvolvingSpacecraft({
  ctx,
  x,
  y,
  heading,
  state,
  trimColor,
  thrust,
  time,
  drillSpin,
  scannerAngle,
  upgradeGlow,
}: ShipRenderParams) {
  const def = SHIP_CLASSES.find((sc) => sc.id === state.activeShip) ?? SHIP_CLASSES[0];
  const tier = def.tier;
  const drillLvl = state.shipModules.drillPower ?? 0;
  const armorLvl = state.shipModules.hullArmor ?? 0;
  const reactorLvl = state.shipModules.reactor ?? 0;
  const thrusterLvl = state.shipModules.thrusters ?? 0;
  const scannerLvl = state.shipModules.scanner ?? 0;
  const cargoLvl = state.shipModules.cargo ?? 0;

  const drillWeaponLvl = state.weapons.drill ?? 1;
  const laserLvl = state.weapons.laser ?? 0;
  const mortarLvl = state.weapons.mortar ?? 0;
  const hasLaser = laserLvl > 0;
  const hasChain = (state.weapons.chain ?? 0) > 0;
  const hasMortar = mortarLvl > 0;
  const hasSaws = (state.weapons.saws ?? 0) > 0;
  const hasSatellite = (state.weapons.satellite ?? 0) > 0;
  const totalModuleLvls = drillLvl + armorLvl + reactorLvl + thrusterLvl + scannerLvl + cargoLvl;
  const milestoneTier =
    drillWeaponLvl >= 50 || laserLvl >= 50 ? 3 : drillWeaponLvl >= 25 || laserLvl >= 25 ? 2 : drillWeaponLvl >= 10 || laserLvl >= 10 ? 1 : 0;

  const scale = 1.0 + (tier - 1) * 0.048 + Math.min(0.16, armorLvl * 0.004 + totalModuleLvls * 0.0012);

  const hullPrimary = def.hullColor;
  const hullLight = tier >= 6 ? '#F8FAFC' : '#E2E8F0';
  const hullDark = '#0F172A';
  const reactorColor =
    reactorLvl >= 20 ? '#E0F2FE' : reactorLvl >= 10 ? '#38BDF8' : reactorLvl >= 4 ? '#FBBF24' : '#F59E0B';
  const plumeColor =
    thrusterLvl >= 20 ? '#A78BFA' : thrusterLvl >= 10 ? '#22D3EE' : '#38BDF8';
  const drillMetal =
    drillLvl >= 25 ? '#FB923C' : drillLvl >= 12 ? '#FBBF24' : '#CBD5E1';

  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);
  ctx.scale(scale, scale);

  // Soft contact ambient glow under the craft so it pops clearly against deep space
  const underGlow = ctx.createRadialGradient(-2, 0, 4, -2, 0, 34);
  underGlow.addColorStop(0, upgradeGlow > 0.05 ? 'rgba(253, 224, 71, 0.34)' : `${trimColor}24`);
  underGlow.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = underGlow;
  ctx.beginPath();
  ctx.arc(-2, 0, 34, 0, Math.PI * 2);
  ctx.fill();

  // Retrofit blueprint halo flash when buying any upgrade
  if (upgradeGlow > 0.04) {
    ctx.save();
    ctx.globalAlpha = upgradeGlow * 0.7;
    ctx.strokeStyle = '#FDE047';
    ctx.lineWidth = 1.6;
    ctx.setLineDash([5, 4]);
    ctx.beginPath();
    ctx.arc(0, 0, 26 + (1 - upgradeGlow) * 16, 0, Math.PI * 2);
    ctx.stroke();
    ctx.setLineDash([]);
    ctx.restore();
  }

  // Weapon milestone resonance aura (visibly evolves at Lv. 10 / 25 / 50+!)
  if (milestoneTier > 0) {
    const auraR = 23 + milestoneTier * 3.5 + Math.sin(time * (4 + milestoneTier)) * 1.4;
    const auraColor = milestoneTier >= 3 ? '#FDE047' : milestoneTier === 2 ? '#38BDF8' : trimColor;
    ctx.save();
    ctx.strokeStyle = auraColor;
    ctx.globalAlpha = 0.24 + milestoneTier * 0.09 + Math.sin(time * 5) * 0.05;
    ctx.lineWidth = 1 + milestoneTier * 0.35;
    ctx.beginPath();
    ctx.ellipse(-1, 0, auraR, auraR * 0.68, 0, 0, Math.PI * 2);
    ctx.stroke();
    if (milestoneTier >= 2) {
      // Orbiting energy node pips around upgraded high-milestone hull
      for (let i = 0; i < milestoneTier; i++) {
        const oa = time * 2.2 + (i * Math.PI * 2) / milestoneTier;
        const ox = -1 + Math.cos(oa) * auraR;
        const oy = Math.sin(oa) * auraR * 0.68;
        ctx.fillStyle = auraColor;
        ctx.globalAlpha = 0.85;
        ctx.beginPath();
        ctx.arc(ox, oy, 1.5, 0, Math.PI * 2);
        ctx.fill();
      }
    }
    ctx.restore();
  }

  // Forward scanner sweep cone (scanner >= 2)
  if (scannerLvl >= 2) {
    const coneLen = 48 + Math.min(44, scannerLvl * 1.4);
    const sweep = Math.sin(time * 2.8) * 5;
    const coneGrad = ctx.createLinearGradient(16, 0, 16 + coneLen, 0);
    coneGrad.addColorStop(0, 'rgba(56, 189, 248, 0.22)');
    coneGrad.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = coneGrad;
    ctx.beginPath();
    ctx.moveTo(16, 0);
    ctx.lineTo(16 + coneLen, -12 + sweep);
    ctx.lineTo(16 + coneLen, 14 + sweep);
    ctx.closePath();
    ctx.fill();
  }

  // === 1. ION THRUSTER PLUMES WITH MACH SHOCK DIAMONDS ===
  const nozzleYs =
    thrusterLvl >= 18 || tier >= 7
      ? [-13.5, -8.5, -3.2, 3.2, 8.5, 13.5]
      : thrusterLvl >= 6 || tier >= 4
      ? [-11.8, -5.2, 5.2, 11.8]
      : tier >= 2
      ? [-7.2, 7.2]
      : [-4.8, 4.8];

  const flameScale = 1 + Math.min(0.85, thrusterLvl * 0.025 + (tier - 1) * 0.06);
  const flicker = 0.88 + Math.sin(time * 36) * 0.12 + Math.cos(time * 21) * 0.06;
  const flameLen = (11 + thrust * 17) * flameScale * flicker;

  for (const ey of nozzleYs) {
    const wPx = nozzleYs.length >= 6 ? 2.1 : 2.9;
    // Outer translucent ion plume
    const outer = ctx.createLinearGradient(-15, ey, -15 - flameLen * 1.15, ey);
    outer.addColorStop(0, 'rgba(255,255,255,0.95)');
    outer.addColorStop(0.22, plumeColor);
    outer.addColorStop(1, 'rgba(56, 189, 248, 0)');
    ctx.fillStyle = outer;
    ctx.beginPath();
    ctx.moveTo(-15, ey - wPx);
    ctx.lineTo(-15 - flameLen * 1.15, ey);
    ctx.lineTo(-15, ey + wPx);
    ctx.closePath();
    ctx.fill();

    // Inner white-hot Mach diamond
    ctx.fillStyle = 'rgba(255,255,255,0.88)';
    ctx.beginPath();
    ctx.moveTo(-15, ey - wPx * 0.48);
    ctx.lineTo(-15 - flameLen * 0.34, ey);
    ctx.lineTo(-15, ey + wPx * 0.48);
    ctx.closePath();
    ctx.fill();

    // Bell nozzle metallic housing
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#94A3B8';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(-12.5, ey - wPx * 0.75);
    ctx.lineTo(-15.5, ey - wPx * 1.05);
    ctx.lineTo(-15.5, ey + wPx * 1.05);
    ctx.lineTo(-12.5, ey + wPx * 0.75);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  // === 2. SWEPT WINGS / HEAVY SIDE NACELLES BY SHIP TIER ===
  if (tier >= 6) {
    // Swept Valkyrie/Leviathan/Titan delta wings
    const wingGrad = ctx.createLinearGradient(-16, -22, 8, 22);
    wingGrad.addColorStop(0, hullLight);
    wingGrad.addColorStop(0.5, '#334155');
    wingGrad.addColorStop(1, '#0F172A');
    ctx.fillStyle = wingGrad;
    ctx.strokeStyle = def.accentColor;
    ctx.lineWidth = 1;
    // Upper wing
    ctx.beginPath();
    ctx.moveTo(8, -8);
    ctx.lineTo(-5, -21);
    ctx.lineTo(-16, -19.5);
    ctx.lineTo(-13, -9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Lower wing
    ctx.beginPath();
    ctx.moveTo(8, 8);
    ctx.lineTo(-5, 21);
    ctx.lineTo(-16, 19.5);
    ctx.lineTo(-13, 9);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
  }

  if (tier >= 2 || thrusterLvl >= 3) {
    // Heavy machined engine nacelles with cooling vents
    const drawNacelle = (ny: number) => {
      const ng = ctx.createLinearGradient(0, ny - 3.5, 0, ny + 3.5);
      ng.addColorStop(0, '#64748B');
      ng.addColorStop(0.45, '#334155');
      ng.addColorStop(1, '#0F172A');
      ctx.fillStyle = ng;
      ctx.strokeStyle = thrusterLvl >= 12 ? plumeColor : '#94A3B8';
      ctx.lineWidth = 0.85;
      ctx.beginPath();
      ctx.roundRect(-15, ny - 3.2, 20, 6.4, 2);
      ctx.fill();
      ctx.stroke();
      // Glowing vent slots
      ctx.fillStyle = reactorColor;
      ctx.globalAlpha = 0.8;
      ctx.fillRect(-10, ny - 1.2, 3, 2.4);
      ctx.fillRect(-5, ny - 1.2, 3, 2.4);
      ctx.globalAlpha = 1;
    };
    drawNacelle(-13);
    drawNacelle(13);
  }

  // === 3. PRESSURIZED ORE CARGO CANISTERS (cargoLvl >= 1) ===
  if (cargoLvl >= 1) {
    const fillRatio = Math.min(1, 0.28 + cargoLvl * 0.045);
    const shimmer = 0.85 + Math.sin(time * 5) * 0.15;
    const drawCanister = (cyOff: number) => {
      ctx.fillStyle = '#0F172A';
      ctx.strokeStyle = '#94A3B8';
      ctx.lineWidth = 0.8;
      ctx.beginPath();
      ctx.roundRect(-10.5, cyOff - 2.1, 10, 4.2, 1.8);
      ctx.fill();
      ctx.stroke();
      // Glowing golden molten ore inside glass viewport
      ctx.fillStyle = '#F59E0B';
      ctx.globalAlpha = shimmer;
      ctx.beginPath();
      ctx.roundRect(-9.2, cyOff - 1.2, 7.4 * fillRatio, 2.4, 1);
      ctx.fill();
      ctx.globalAlpha = 1;
      // Glass highlight line
      ctx.fillStyle = 'rgba(255,255,255,0.45)';
      ctx.fillRect(-8.8, cyOff - 1.3, 6.2, 0.7);
    };
    drawCanister(-10.8);
    drawCanister(10.8);
  }

  // === 4. TWIN ARTICULATED LASER EMITTER RAILS (evolve with laser level!) ===
  if (hasLaser) {
    const railLen = 13 + Math.min(7, Math.floor(laserLvl / 5) * 1.4);
    const drawLaserPod = (ly: number) => {
      ctx.fillStyle = '#1E293B';
      ctx.strokeStyle = laserLvl >= 10 ? '#67E8F9' : '#38BDF8';
      ctx.lineWidth = laserLvl >= 25 ? 1.25 : 0.9;
      ctx.beginPath();
      ctx.roundRect(1, ly - 1.9, railLen, 3.8, 1);
      ctx.fill();
      ctx.stroke();
      // Focusing crystal emitter rings
      ctx.fillStyle = '#38BDF8';
      ctx.fillRect(railLen - 2.5, ly - 1.6, 2.2, 3.2);
      if (laserLvl >= 10) {
        ctx.fillStyle = '#BAE6FD';
        ctx.fillRect(railLen - 6.5, ly - 1.5, 1.6, 3);
      }
      ctx.fillStyle = '#E0F2FE';
      ctx.beginPath();
      ctx.arc(1 + railLen + 0.5, ly, laserLvl >= 10 ? 2.0 : 1.55, 0, Math.PI * 2);
      ctx.fill();
    };
    drawLaserPod(-13.8);
    drawLaserPod(13.8);
  }

  // === 5. MAIN MULTI-PLATE METALLIC CHASSIS ===
  const hullGrad = ctx.createLinearGradient(0, -11, 0, 11);
  hullGrad.addColorStop(0, hullLight);
  hullGrad.addColorStop(0.28, hullPrimary);
  hullGrad.addColorStop(0.75, '#334155');
  hullGrad.addColorStop(1, hullDark);

  ctx.fillStyle = hullGrad;
  ctx.strokeStyle = upgradeGlow > 0.05 ? '#FDE047' : '#CBD5E1';
  ctx.lineWidth = upgradeGlow > 0.05 ? 1.8 : 1.05;
  ctx.beginPath();
  if (tier >= 5) {
    // Heavy Dreadnought / Capital bow silhouette
    ctx.moveTo(21, -2.5);
    ctx.lineTo(13, -8.5);
    ctx.lineTo(-2, -11.5);
    ctx.lineTo(-14, -9.8);
    ctx.lineTo(-16.5, 0);
    ctx.lineTo(-14, 9.8);
    ctx.lineTo(-2, 11.5);
    ctx.lineTo(13, 8.5);
    ctx.lineTo(21, 2.5);
  } else if (tier >= 3) {
    // Wide industrial Harvester / Breaker chassis
    ctx.moveTo(20, 0);
    ctx.lineTo(12, -7.8);
    ctx.lineTo(-2, -10.8);
    ctx.lineTo(-14.5, -9.2);
    ctx.lineTo(-16.5, 0);
    ctx.lineTo(-14.5, 9.2);
    ctx.lineTo(-2, 10.8);
    ctx.lineTo(12, 7.8);
  } else {
    // Sleek compact Mining Pod / Cutter chassis
    ctx.moveTo(19, 0);
    ctx.lineTo(9, -6.5);
    ctx.lineTo(-4, -9.2);
    ctx.lineTo(-14.5, -8.2);
    ctx.lineTo(-16.2, 0);
    ctx.lineTo(-14.5, 8.2);
    ctx.lineTo(-4, 9.2);
    ctx.lineTo(9, 6.5);
  }
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Subtle recessed panel seam lines & specular dorsal ridge
  ctx.strokeStyle = 'rgba(15, 23, 42, 0.55)';
  ctx.lineWidth = 0.8;
  ctx.beginPath();
  ctx.moveTo(14, -6);
  ctx.lineTo(-12, -6);
  ctx.moveTo(14, 6);
  ctx.lineTo(-12, 6);
  ctx.moveTo(1, -9);
  ctx.lineTo(1, 9);
  ctx.stroke();

  // Top edge metallic highlight
  ctx.strokeStyle = 'rgba(255, 255, 255, 0.35)';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.moveTo(15, -3.6);
  ctx.lineTo(-11, -7.2);
  ctx.stroke();

  // Heavy bolted reactive armor flank plates (hullArmor >= 2)
  if (armorLvl >= 2) {
    const plateColor = armorLvl >= 15 ? '#64748B' : '#475569';
    ctx.fillStyle = plateColor;
    ctx.strokeStyle = armorLvl >= 10 ? '#FBBF24' : '#E2E8F0';
    ctx.lineWidth = 0.85;
    // Port plate
    ctx.beginPath();
    ctx.moveTo(12.5, -7.5);
    ctx.lineTo(2, -11.4);
    ctx.lineTo(-9, -10.2);
    ctx.lineTo(-7.5, -6.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();
    // Starboard plate
    ctx.beginPath();
    ctx.moveTo(12.5, 7.5);
    ctx.lineTo(2, 11.4);
    ctx.lineTo(-9, 10.2);
    ctx.lineTo(-7.5, 6.8);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Industrial rivet dots
    ctx.fillStyle = '#E2E8F0';
    for (const rx of [-5, -1, 4]) {
      ctx.beginPath();
      ctx.arc(rx, -8.5, 0.7, 0, Math.PI * 2);
      ctx.arc(rx, 8.5, 0.7, 0, Math.PI * 2);
      ctx.fill();
    }
  }

  // Industrial chevron hazard trim stripe
  ctx.fillStyle = trimColor;
  ctx.fillRect(-5.5, -4.4, 5.2, 8.8);
  ctx.fillStyle = 'rgba(15, 23, 42, 0.75)';
  ctx.beginPath();
  ctx.moveTo(-4.8, -4.4);
  ctx.lineTo(-3.2, -4.4);
  ctx.lineTo(-1.2, 4.4);
  ctx.lineTo(-2.8, 4.4);
  ctx.closePath();
  ctx.fill();

  // === 6. EVOLVING NOSE ROTATIONS-BOHRER ARRAY ===
  const drillLen = 8.5 + Math.min(13, drillLvl * 0.34 + (tier - 1) * 0.7);
  const drawAuger = (ox: number, oy: number, len: number, halfW: number, color: string) => {
    ctx.save();
    ctx.translate(ox, oy);
    // Metallic collar mount
    ctx.fillStyle = '#334155';
    ctx.fillRect(-2.5, -halfW * 1.18, 3.2, halfW * 2.36);

    const dg = ctx.createLinearGradient(0, -halfW, 0, halfW);
    dg.addColorStop(0, '#FFFFFF');
    dg.addColorStop(0.45, color);
    dg.addColorStop(1, '#1E293B');
    ctx.fillStyle = dg;
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 0.7;
    ctx.beginPath();
    ctx.moveTo(0, -halfW);
    ctx.lineTo(len, 0);
    ctx.lineTo(0, halfW);
    ctx.closePath();
    ctx.fill();
    ctx.stroke();

    // Animated spinning helical grooves
    ctx.strokeStyle = drillLvl >= 20 ? '#FFF7ED' : '#FFFFFF';
    ctx.globalAlpha = 0.72;
    ctx.lineWidth = 1.05;
    const shift = (drillSpin * 2.4) % 3.8;
    for (let fx = shift; fx < len - 1; fx += 3.8) {
      const hw = halfW * (1 - fx / len);
      ctx.beginPath();
      ctx.moveTo(fx, -hw);
      ctx.lineTo(fx + 1.5, hw);
      ctx.stroke();
    }
    ctx.globalAlpha = 1;

    // White-hot drill tip flare on upgraded drills
    if (drillLvl >= 5) {
      const tipR = 1.8 + Math.min(2.6, drillLvl * 0.08) + Math.sin(time * 24) * 0.4;
      const tg = ctx.createRadialGradient(len, 0, 0.2, len, 0, tipR * 2.2);
      tg.addColorStop(0, '#FFFFFF');
      tg.addColorStop(0.45, drillMetal);
      tg.addColorStop(1, 'rgba(251, 146, 60, 0)');
      ctx.fillStyle = tg;
      ctx.beginPath();
      ctx.arc(len, 0, tipR * 2.2, 0, Math.PI * 2);
      ctx.fill();
    }
    ctx.restore();
  };

  drawAuger(18.5, 0, drillLen, 3.3 + Math.min(2.0, drillLvl * 0.06 + (drillWeaponLvl >= 10 ? 0.5 : 0)), drillMetal);
  if (tier >= 3 || drillLvl >= 6 || drillWeaponLvl >= 10) {
    drawAuger(15.5, -6.9, drillLen * 0.74, 2.15, '#E2E8F0');
    drawAuger(15.5, 6.9, drillLen * 0.74, 2.15, '#E2E8F0');
  }
  if (drillLvl >= 18 || drillWeaponLvl >= 25) {
    // Rotating amber plasma containment ring around the bore head
    ctx.save();
    ctx.strokeStyle = `rgba(251, 146, 60, ${0.55 + Math.sin(time * 12) * 0.25})`;
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.ellipse(21, 0, 2.2, 6.6 + Math.sin(time * 8) * 0.8, 0, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // Saw-bay mounting clamps on bow shoulders
  if (hasSaws) {
    ctx.fillStyle = '#FB923C';
    ctx.fillRect(14.5, -9.2, 3.2, 2.1);
    ctx.fillRect(14.5, 7.1, 3.2, 2.1);
  }

  // === 7. EXPOSED DORSAL FUSIONS-REAKTOR BAY ===
  const reactorR = 3.2 + Math.min(2.2, reactorLvl * 0.08);
  const coreGlowR = reactorR + 4 + Math.min(6, reactorLvl * 0.18) + Math.sin(time * 8) * 1.1;
  const rg = ctx.createRadialGradient(-9.5, 0, 0.8, -9.5, 0, coreGlowR);
  rg.addColorStop(0, '#FFFFFF');
  rg.addColorStop(0.32, reactorColor);
  rg.addColorStop(1, 'rgba(0,0,0,0)');
  ctx.fillStyle = rg;
  ctx.beginPath();
  ctx.arc(-9.5, 0, coreGlowR, 0, Math.PI * 2);
  ctx.fill();

  // Turbine ring housing
  ctx.fillStyle = '#0F172A';
  ctx.strokeStyle = '#94A3B8';
  ctx.lineWidth = 0.9;
  ctx.beginPath();
  ctx.arc(-9.5, 0, reactorR + 0.8, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  ctx.fillStyle = reactorColor;
  ctx.beginPath();
  ctx.arc(-9.5, 0, reactorR * 0.65, 0, Math.PI * 2);
  ctx.fill();

  // Spinning reactor blades
  if (reactorLvl >= 1) {
    ctx.save();
    ctx.translate(-9.5, 0);
    ctx.rotate(time * (4 + reactorLvl * 0.15));
    ctx.strokeStyle = '#0F172A';
    ctx.lineWidth = 1;
    for (let i = 0; i < 3; i++) {
      const a = (i * Math.PI * 2) / 3;
      ctx.beginPath();
      ctx.moveTo(0, 0);
      ctx.lineTo(Math.cos(a) * reactorR, Math.sin(a) * reactorR);
      ctx.stroke();
    }
    ctx.restore();
  }

  // === 8. DORSAL WEAPON HARDPOINTS ===
  if (hasMortar) {
    ctx.fillStyle = '#334155';
    ctx.strokeStyle = '#F97316';
    ctx.lineWidth = 1.05;
    ctx.beginPath();
    ctx.roundRect(-7.5, -3.6, 11.5, 7.2, 2);
    ctx.fill();
    ctx.stroke();
    // Twin thermal barrel tubes
    ctx.fillStyle = '#0F172A';
    ctx.fillRect(0.5, -2.5, 5.2, 1.9);
    ctx.fillRect(0.5, 0.6, 5.2, 1.9);
    ctx.fillStyle = '#FB923C';
    ctx.beginPath();
    ctx.arc(5.5, -1.5, 1.1, 0, Math.PI * 2);
    ctx.arc(5.5, 1.5, 1.1, 0, Math.PI * 2);
    ctx.fill();
  }

  if (hasChain) {
    // Brass Tesla coil prongs with occasional ambient micro-arc
    ctx.fillStyle = '#22D3EE';
    ctx.strokeStyle = '#E0F2FE';
    ctx.lineWidth = 0.8;
    ctx.beginPath();
    ctx.arc(-1.8, -6.8, 2.1, 0, Math.PI * 2);
    ctx.arc(-1.8, 6.8, 2.1, 0, Math.PI * 2);
    ctx.fill();
    ctx.stroke();
    if (Math.sin(time * 18) > 0.72) {
      ctx.strokeStyle = 'rgba(103, 232, 249, 0.8)';
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.moveTo(-1.8, -5.2);
      ctx.lineTo(-1.8 + (Math.random() - 0.5) * 3, 0);
      ctx.lineTo(-1.8, 5.2);
      ctx.stroke();
    }
  }

  if (hasSatellite) {
    // Pulsing emerald orbital uplink dish
    ctx.save();
    ctx.strokeStyle = '#10B981';
    ctx.lineWidth = 1.2;
    ctx.beginPath();
    ctx.arc(-6, -6.2, 2.4 + Math.sin(time * 6) * 0.6, 0, Math.PI * 2);
    ctx.stroke();
    ctx.restore();
  }

  // === 9. ROTATING SPEKTRAL-SCANNER DISH & STROBE ===
  if (scannerLvl >= 1) {
    ctx.save();
    ctx.translate(-2.5, 0);
    ctx.rotate(scannerAngle);
    ctx.strokeStyle = '#38BDF8';
    ctx.lineWidth = 1.4;
    ctx.beginPath();
    ctx.arc(0, 0, 4.1, -0.95, 0.95);
    ctx.stroke();
    ctx.fillStyle = '#BAE6FD';
    ctx.beginPath();
    ctx.arc(4.2, 0, 1.0, 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  // === 10. GLASS COCKPIT CANOPY WITH SPECULAR GLINT ===
  const canopyGrad = ctx.createLinearGradient(5.5, -3, 14.5, 3);
  canopyGrad.addColorStop(0, '#E0F2FE');
  canopyGrad.addColorStop(0.45, '#38BDF8');
  canopyGrad.addColorStop(1, '#0369A1');
  ctx.fillStyle = canopyGrad;
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 0.7;
  ctx.beginPath();
  ctx.ellipse(9.8, 0, 4.8, 2.9, 0, 0, Math.PI * 2);
  ctx.fill();
  ctx.stroke();
  // Specular windshield glint
  ctx.fillStyle = 'rgba(255,255,255,0.75)';
  ctx.beginPath();
  ctx.ellipse(10.6, -1.0, 2.1, 0.7, -0.25, 0, Math.PI * 2);
  ctx.fill();

  // === 11. ELECTROMAGNETIC DEFLECTOR SHIELD ARC (hullArmor >= 5) ===
  if (armorLvl >= 5) {
    const shieldAlpha = Math.min(0.48, 0.14 + armorLvl * 0.008 + Math.sin(time * 4.5) * 0.05);
    ctx.strokeStyle = `rgba(56, 189, 248, ${shieldAlpha})`;
    ctx.lineWidth = armorLvl >= 18 ? 2.2 : 1.3;
    ctx.beginPath();
    ctx.arc(3, 0, 27, -1.15, 1.15);
    ctx.stroke();
    if (armorLvl >= 12) {
      ctx.globalAlpha = shieldAlpha * 0.45;
      ctx.lineWidth = 1;
      ctx.beginPath();
      ctx.ellipse(2, 0, 30, 21, 0, 0, Math.PI * 2);
      ctx.stroke();
      ctx.globalAlpha = 1;
    }
  }

  ctx.restore();
}

/** Draws a detailed orbiting drone unit. */
export function drawHighCraftDrone(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  heading: number,
  color: string,
  returning: boolean,
  type: DroneId,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(heading);

  // Subtle thruster flame
  ctx.fillStyle = returning ? '#FBBF24' : color;
  ctx.beginPath();
  ctx.moveTo(-4, -1.4);
  ctx.lineTo(-9.5, 0);
  ctx.lineTo(-4, 1.4);
  ctx.closePath();
  ctx.fill();

  // Metallic arrowhead hull with wing detail
  const g = ctx.createLinearGradient(0, -5, 0, 5);
  g.addColorStop(0, '#CBD5E1');
  g.addColorStop(0.5, '#334155');
  g.addColorStop(1, '#0F172A');
  ctx.fillStyle = g;
  ctx.strokeStyle = color;
  ctx.lineWidth = 1.1;

  ctx.beginPath();
  ctx.moveTo(type === 'hauler' ? 8.2 : 7, 0);
  ctx.lineTo(-4.5, type === 'hauler' ? -6 : -4.8);
  ctx.lineTo(-2.5, 0);
  ctx.lineTo(-4.5, type === 'hauler' ? 6 : 4.8);
  ctx.closePath();
  ctx.fill();
  ctx.stroke();

  // Sensor eye / glowing ore cargo
  ctx.fillStyle = returning ? '#FDE047' : '#E0F2FE';
  ctx.beginPath();
  ctx.arc(returning ? -1.2 : 2.5, 0, 1.4, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}

/** Draws a crisp industrial orbital relay satellite with solar cell arrays. */
export function drawRelaySatellite(
  ctx: CanvasRenderingContext2D,
  x: number,
  y: number,
  angleToCenter: number,
  time: number,
) {
  ctx.save();
  ctx.translate(x, y);
  ctx.rotate(angleToCenter);

  // Solar panel wings with photovoltaic grid
  const drawPanel = (py: number) => {
    ctx.fillStyle = '#064E3B';
    ctx.strokeStyle = '#34D399';
    ctx.lineWidth = 0.85;
    ctx.fillRect(-3.8, py, 7.6, 12);
    ctx.strokeRect(-3.8, py, 7.6, 12);
    ctx.strokeStyle = 'rgba(167, 243, 208, 0.35)';
    ctx.lineWidth = 0.6;
    ctx.beginPath();
    ctx.moveTo(0, py);
    ctx.lineTo(0, py + 12);
    ctx.moveTo(-3.8, py + 4);
    ctx.lineTo(3.8, py + 4);
    ctx.moveTo(-3.8, py + 8);
    ctx.lineTo(3.8, py + 8);
    ctx.stroke();
  };
  drawPanel(-17.5);
  drawPanel(5.5);

  // Central core module
  ctx.fillStyle = '#CBD5E1';
  ctx.strokeStyle = '#0F172A';
  ctx.lineWidth = 1;
  ctx.beginPath();
  ctx.roundRect(-5.5, -5.5, 11, 11, 2);
  ctx.fill();
  ctx.stroke();

  // Pulsing emerald orbital lance lens
  const pulse = 0.75 + Math.sin(time * 9) * 0.25;
  const lg = ctx.createRadialGradient(5.5, 0, 0.5, 5.5, 0, 6);
  lg.addColorStop(0, '#FFFFFF');
  lg.addColorStop(0.4, `rgba(16, 185, 129, ${pulse})`);
  lg.addColorStop(1, 'rgba(16, 185, 129, 0)');
  ctx.fillStyle = lg;
  ctx.beginPath();
  ctx.arc(5.5, 0, 6, 0, Math.PI * 2);
  ctx.fill();

  ctx.restore();
}
