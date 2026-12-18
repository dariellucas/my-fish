/**
 * "Bộ não" nhẹ cho cá — chạy offline, không cần backend.
 *
 * 1) Bầy đàn (boids): tách nhau, bám theo nhau, bơi cùng hướng.
 * 2) Ra quyết định (utility AI): mỗi con có tính cách riêng, tự chấm điểm
 *    các việc có thể làm (khám phá, nghỉ, tìm bạn thân, soi đồ trang trí,
 *    trốn, lên mặt nước, về với đàn) rồi chọn việc điểm cao nhất.
 *
 * Tính cách và bạn thân được lưu cùng bản ghi cá (state / companion record).
 */

/**
 * face = sắc thái nét mặt mặc định (độ lệch, xem face.js).
 * idle = cử chỉ nhỏ thỉnh thoảng làm (glance liếc, wink nháy mắt, lick liếm môi, tongue lè lưỡi).
 * w = trọng số từng hoạt động.
 * speed / seek = nhân tốc độ bơi thường / khi đuổi mồi.
 * social = lực hút bầy. space = khoảng cách riêng tư (nhân).
 * hoverStandoff = đứng cách con trỏ bao nhiêu px khi bị gọi tới chơi.
 */
export const PERSONALITIES = {
  shy: {
    id: "shy",
    name: "Nhát",
    icon: "😳",
    speed: 0.85,
    seek: 0.9,
    social: 0.5,
    space: 1.5,
    hoverStandoff: 90,
    // Mặt: lông mày xếch lo lắng, đồng tử to, má đỏ, hay liếc ra sau.
    face: { browLift: 0.3, browSlant: -0.8, eyeScale: 0.08, pupil: 0.25, mouthCurve: -0.2, mouthW: -0.2, blush: 1 },
    idle: ["glance"],
    w: { explore: 0.5, rest: 0.7, friend: 0.8, decor: 0.3, hide: 1.5, surface: 0.1, school: 0.6 },
    lines: {
      hide: ["Trốn một chút...", "Đừng nhìn mình~", "Ở đây yên tâm hơn"],
      friend: ["Đi với bạn cho đỡ sợ"],
    },
  },
  curious: {
    id: "curious",
    name: "Tò mò",
    icon: "🧐",
    speed: 1.05,
    seek: 1,
    social: 0.8,
    space: 0.9,
    hoverStandoff: 0,
    // Mặt: một lông mày nhướn, mắt to, đồng tử giãn, hay nhìn quanh.
    face: { browNear: 0.8, browSlant: 0.1, eyeScale: 0.1, pupil: 0.2, mouthOpen: 0.06 },
    idle: ["glance"],
    w: { explore: 1, rest: 0.3, friend: 0.6, decor: 1.6, hide: 0, surface: 0.6, school: 0.4 },
    lines: {
      decor: ["Cái này là gì nhỉ?", "Ồ, nhìn kìa!", "Để mình xem~"],
      explore: ["Bên kia có gì ta?"],
    },
  },
  greedy: {
    id: "greedy",
    name: "Tham ăn",
    icon: "😋",
    speed: 1,
    seek: 1.35,
    social: 0.9,
    space: 1,
    hoverStandoff: 20,
    // Mặt: mắt sáng lấp lánh, miệng hé cười thèm, thỉnh thoảng liếm môi.
    face: { browLift: 0.15, pupil: 0.15, mouthCurve: 0.3, mouthOpen: 0.1, blush: 0.3, sparkle: 0.6 },
    idle: ["lick"],
    w: { explore: 0.9, rest: 0.4, friend: 0.5, decor: 0.3, hide: 0, surface: 1.1, school: 0.6 },
    lines: {
      surface: ["Có đồ ăn không ta?", "Mình ngửi thấy mùi ngon~"],
      rest: ["Ăn xong ngủ... zzz"],
    },
  },
  playful: {
    id: "playful",
    name: "Nghịch",
    icon: "🤪",
    speed: 1.2,
    seek: 1.1,
    social: 1.2,
    space: 0.8,
    hoverStandoff: 0,
    // Mặt: cười toe lệch, mày tinh nghịch, hay nháy mắt và lè lưỡi.
    face: { browLift: 0.4, browSlant: 0.15, lidLow: 0.3, mouthCurve: 0.8, mouthW: 0.25, blush: 0.4 },
    idle: ["wink", "tongue"],
    w: { explore: 0.9, rest: 0.2, friend: 1.3, decor: 0.5, hide: 0, surface: 1.3, school: 0.9 },
    lines: {
      surface: ["Phụt bong bóng nào!", "Hehe~"],
      friend: ["Đuổi bắt nhé!", "Chơi với mình đi!"],
    },
  },
  calm: {
    id: "calm",
    name: "Điềm đạm",
    icon: "😌",
    speed: 0.8,
    seek: 0.9,
    social: 1.1,
    space: 1,
    hoverStandoff: 30,
    // Mặt: mí hơi sụp, mắt cười hiền, miệng mỉm nhỏ.
    face: { lid: 0.3, lidLow: 0.2, browLift: -0.1, pupil: -0.1, mouthCurve: 0.3, mouthW: -0.1, blush: 0.1 },
    idle: [],
    w: { explore: 0.4, rest: 1.2, friend: 0.8, decor: 0.6, hide: 0.1, surface: 0.2, school: 1.3 },
    lines: {
      rest: ["Thư giãn~", "Yên bình quá..."],
      school: ["Bơi cùng đàn thôi"],
    },
  },
};

const PERSONALITY_IDS = Object.keys(PERSONALITIES);

export function isPersonality(id) {
  return typeof id === "string" && Object.prototype.hasOwnProperty.call(PERSONALITIES, id);
}

export function randomPersonality() {
  return PERSONALITY_IDS[Math.floor(Math.random() * PERSONALITY_IDS.length)];
}

/** Id ổn định của một con cá trong bể ("main" = cá tạo lúc đầu). */
export function fishId(fish) {
  return fish.rosterId || "main";
}

const rnd = (a, b) => a + Math.random() * (b - a);
const clamp = (v, a, b) => Math.max(a, Math.min(b, v));

export class Brain {
  /**
   * @param {object} fish
   * @param {{ personality?: string, friendId?: string }} store
   *   Object được lưu xuống localStorage (state hoặc record companion).
   */
  constructor(fish, store) {
    this.fish = fish;
    this.store = store;
    if (!isPersonality(store.personality)) store.personality = randomPersonality();
    this.activity = "explore";
    this.timeLeft = 0;
    this.cruise = 1;
    this.anchor = null;
  }

  get p() {
    return PERSONALITIES[this.store.personality] || PERSONALITIES.curious;
  }

  tick(dt) {
    this.timeLeft = Math.max(0, this.timeLeft - dt);
  }

  /** Cá có thể làm bạn: lớn, đang bơi tự do, không phải mình. */
  candidates(world) {
    return world.fishes.filter(
      (o) => o !== this.fish && !o.dependent && !o.departing
    );
  }

  /** Bạn thân: lưu lại để các lần mở app sau vẫn nhớ. */
  friend(world) {
    const list = this.candidates(world);
    if (!list.length) return null;
    let found = list.find((o) => fishId(o) === this.store.friendId);
    if (found) return found;
    const mySpecies = this.fish.state.species;
    const same = list.filter((o) => o.state.species === mySpecies);
    const pool = same.length && Math.random() < 0.7 ? same : list;
    found = pool[Math.floor(Math.random() * pool.length)];
    this.store.friendId = fishId(found);
    return found;
  }

  mates(world) {
    const sp = this.fish.state.species;
    return this.candidates(world).filter((o) => o.state.species === sp);
  }

  area(bounds) {
    const padX = Math.max(40, bounds.w * 0.05);
    const padY = Math.max(36, bounds.h * 0.06);
    const bottom = Math.max(padY, 72);
    return { x0: padX, x1: bounds.w - padX, y0: padY, y1: bounds.h - bottom };
  }

  /** Chọn đích bơi tiếp theo. Ghi thẳng vào fish.wanderTx/Ty/Retarget. */
  choose(world, bounds) {
    const f = this.fish;
    const area = this.area(bounds);
    let plan = null;
    if (this.timeLeft > 0) {
      // Đang ở lại một hoạt động: chọn điểm mới quanh đích, nhưng đừng quá gần
      // chỗ đang đứng (tránh giật liên tục khi đã tới nơi).
      for (let i = 0; i < 4; i++) {
        plan = this.plan(this.activity, world, area, true);
        if (!plan || Math.hypot(plan.x - f.x, plan.y - f.y) >= 45) break;
      }
      if (plan && Math.hypot(plan.x - f.x, plan.y - f.y) < 45) {
        plan.rest = rnd(1, 2.2);
      }
    }
    if (!plan) {
      const act = this.pickActivity(world);
      this.anchor = null;
      plan = this.plan(act, world, area, false) || this.plan("explore", world, area, false);
      this.activity = plan.act;
      this.timeLeft = plan.dur;
      this.announce(world, plan.act);
    }
    f.wanderTx = clamp(plan.x, area.x0, area.x1);
    f.wanderTy = clamp(plan.y, area.y0, area.y1);
    f.wanderRetarget = plan.retarget;
    this.cruise = plan.cruise;
    if (plan.rest) f.restT = plan.rest;
  }

  pickActivity(world) {
    const f = this.fish;
    const p = this.p;
    const w = p.w;
    const e = f.energy;
    const hasDecor = world.decor.length > 0;
    const friend = this.friend(world);
    const mates = this.mates(world);

    let mateDist = 0;
    if (mates.length) {
      const c = centroid(mates);
      mateDist = Math.hypot(c.x - f.x, c.y - f.y);
    }

    const score = {
      explore: w.explore * (0.6 + e * 0.6),
      rest: w.rest * Math.max(0, 1 - e) * 1.4,
      friend: friend
        ? w.friend * (Math.hypot(friend.x - f.x, friend.y - f.y) > 140 ? 1 : 0.4)
        : 0,
      decor: hasDecor ? w.decor : 0,
      hide: hasDecor ? w.hide * (1.15 - e * 0.5) : 0,
      surface: w.surface * (0.4 + e * (f.isLively ? 1.3 : 0.7)),
      school: mates.length ? w.school * (mateDist > 180 ? 1.3 : 0.45) : 0,
    };

    let best = "explore";
    let bestScore = -1;
    for (const [act, base] of Object.entries(score)) {
      if (base <= 0) continue;
      let s = base * (0.75 + Math.random() * 0.5);
      if (act === this.activity && act !== "explore") s *= 0.55;
      if (s > bestScore) {
        bestScore = s;
        best = act;
      }
    }
    return best;
  }

  /**
   * @param {boolean} again true = đang ở lại hoạt động cũ, chỉ chọn điểm mới quanh đó.
   * @returns {{act:string,x:number,y:number,dur:number,retarget:number,cruise:number,rest?:number}|null}
   */
  plan(act, world, area, again) {
    const f = this.fish;
    const lively = f.isLively ? 1.6 + Math.random() * 2.2 : f.isSluggish ? 2.6 + Math.random() * 2.2 : 2 + Math.random() * 2.2;

    switch (act) {
      case "explore":
        return {
          act,
          x: rnd(area.x0, area.x1),
          y: rnd(area.y0, area.y1),
          dur: 0,
          retarget: lively,
          cruise: 1,
        };
      case "rest": {
        const rest = rnd(2, 5);
        return { act, x: f.x, y: f.y, dur: 0, retarget: rest + 0.5, cruise: 0.5, rest };
      }
      case "friend": {
        const fr = this.friend(world);
        if (!fr) return null;
        const a = Math.random() * Math.PI * 2;
        const r = rnd(55, 105);
        return {
          act,
          x: fr.x + Math.cos(a) * r,
          y: fr.y + Math.sin(a) * r * 0.6,
          dur: again ? 0 : rnd(4, 9),
          retarget: rnd(1.4, 2.8),
          cruise: 0.95,
        };
      }
      case "decor":
      case "hide": {
        if (!world.decor.length) return null;
        if (!again || !this.anchor) {
          this.anchor =
            act === "hide"
              ? nearest(world.decor, f)
              : world.decor[Math.floor(Math.random() * world.decor.length)];
        }
        const d = this.anchor;
        const hide = act === "hide";
        return {
          act,
          x: d.x + (Math.random() - 0.5) * (hide ? 110 : 140),
          y: d.y - (hide ? rnd(8, 30) : rnd(30, 70)),
          dur: again ? 0 : hide ? rnd(6, 12) : rnd(4, 8),
          retarget: hide ? rnd(2.4, 4) : rnd(1.8, 3),
          cruise: hide ? 0.5 : 0.7,
        };
      }
      case "surface":
        return {
          act,
          x: rnd(area.x0, area.x1),
          y: area.y0 + Math.random() * 50,
          dur: again ? 0 : rnd(3, 6),
          retarget: rnd(1.4, 2.4),
          cruise: 1.1,
        };
      case "school": {
        const mates = this.mates(world);
        if (!mates.length) return null;
        const c = centroid(mates);
        return {
          act,
          x: c.x + (Math.random() - 0.5) * 90,
          y: c.y + (Math.random() - 0.5) * 60,
          dur: again ? 0 : rnd(5, 10),
          retarget: rnd(1.6, 2.8),
          cruise: 0.9,
        };
      }
      default:
        return null;
    }
  }

  announce(world, act) {
    const lines = this.p.lines?.[act];
    if (!lines || !world.say || Math.random() > 0.3) return;
    world.say(this.fish, lines);
  }

  /**
   * Lực bầy đàn (px/s²). Chỉ gọi khi cá bơi tự do.
   * Tách nhau luôn bật; bám đàn + cùng hướng tắt lúc nghỉ / trốn.
   */
  steer(world) {
    const f = this.fish;
    const p = this.p;
    const calm = f.restT > 0 || this.activity === "hide" || this.activity === "rest";
    const sepR = 92 * p.space;
    const flockR = 260;
    const friendId = this.store.friendId;

    let sx = 0;
    let sy = 0;
    let ax = 0;
    let ay = 0;
    let cx = 0;
    let cy = 0;
    let wsum = 0;

    for (const o of world.fishes) {
      if (o === f || o.dependent || o.departing) continue;
      const dx = o.x - f.x;
      const dy = o.y - f.y;
      const d = Math.hypot(dx, dy);
      if (d < 0.001) continue;
      if (d < sepR) {
        const push = 1 - d / sepR;
        sx -= (dx / d) * push;
        sy -= (dy / d) * push;
      }
      if (d < flockR) {
        const sameSpecies = o.state.species === f.state.species;
        let wt = sameSpecies ? 1 : 0.25;
        if (fishId(o) === friendId) wt += 1.5;
        ax += o.vx * wt;
        ay += o.vy * wt;
        cx += o.x * wt;
        cy += o.y * wt;
        wsum += wt;
      }
    }

    let outX = sx * 240;
    let outY = sy * 240;

    if (wsum > 0 && !calm) {
      const k = p.social * (0.5 + f.energy * 0.6);
      outX += (ax / wsum - f.vx) * 0.9 * k;
      outY += (ay / wsum - f.vy) * 0.9 * k;
      const tx = cx / wsum - f.x;
      const ty = cy / wsum - f.y;
      const dist = Math.hypot(tx, ty);
      if (dist > sepR) {
        const pull = Math.min(1, (dist - sepR) / flockR) * 55 * k;
        outX += (tx / dist) * pull;
        outY += (ty / dist) * pull;
      }
    }
    return { ax: outX, ay: outY };
  }
}

function centroid(list) {
  let x = 0;
  let y = 0;
  for (const o of list) {
    x += o.x;
    y += o.y;
  }
  const n = list.length || 1;
  return { x: x / n, y: y / n };
}

function nearest(points, from) {
  let best = points[0];
  let bestD = Infinity;
  for (const pt of points) {
    const d = Math.hypot(pt.x - from.x, pt.y - from.y);
    if (d < bestD) {
      bestD = d;
      best = pt;
    }
  }
  return best;
}
