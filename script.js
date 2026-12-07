// Teach the Fruit Robot: a tiny machine-learning demo for my AI in Robotics talk.

// ---------- Setup ----------
// S holds everything the demo needs to remember.
// train = examples I've taught it, cur = fruit on the belt, hist = were its guesses right?
const S = { train: [], cur: null, dim: false, hist: [] };
const $ = (id) => document.getElementById(id);
const rnd = (a, b) => a + Math.random() * (b - a);
const mix = (a, b, t) => a + (b - a) * t;

// Turn redness (0 to 1) into a color: green -> yellow -> red
const G = [77, 124, 15]; // green
const Y = [217, 177, 59]; // yellow
const R = [190, 38, 30]; // a real apple red
const hex = (c) =>
  "#" + c.map((v) => Math.round(v).toString(16).padStart(2, "0")).join("");
const colorOf = (r) =>
  r < 0.5
    ? hex(G.map((v, i) => mix(v, Y[i], r * 2)))
    : hex(Y.map((v, i) => mix(v, R[i], (r - 0.5) * 2)));

// ---------- The fruit ----------
// Each fruit is just 3 numbers: r = redness, s = size, shape (0 apple, 1 banana).
// I skip apples right at 0.5 so the answers aren't coin flips.
function apple() {
  let r;
  do {
    r = Math.random();
  } while (Math.abs(r - 0.5) < 0.06);
  return { kind: "apple", r, s: rnd(0.35, 1), shape: 0 };
}
function banana() {
  return { kind: "banana", r: 0.4, s: 0.85, shape: 1 };
}

// What the robot's "camera" reads. In dim light reds look darker,
// so it reads redness at only 55% of the real value.
const sense = (f) => [S.dim ? f.r * 0.55 : f.r, f.s, f.shape];

// ---------- The learning part (k-nearest neighbors) ----------
// Find the 3 taught examples closest to this fruit and let them vote.
// Closer examples get a bigger vote. Size counts half (it doesn't decide ripeness),
// shape counts triple (a banana should feel very different from an apple).
function predict(x) {
  if (!S.train.length) return null; // nothing learned yet
  const near = S.train
    .map((t) => ({
      y: t.y,
      d: Math.hypot(x[0] - t.x[0], (x[1] - t.x[1]) * 0.5, (x[2] - t.x[2]) * 3),
    }))
    .sort((a, b) => a.d - b.d);

  const votes = { ripe: 0, unripe: 0 };
  near.slice(0, 3).forEach((n) => (votes[n.y] += 1 / (n.d + 0.05)));
  const p = votes.ripe / (votes.ripe + votes.unripe); // share of the vote for "ripe"

  // If even the closest example is far away, it has never seen anything like this
  return { p, label: p >= 0.5 ? "ripe" : "unripe", novel: near[0].d > 0.6 };
}

// Teaching = saving what the robot saw plus my answer. That's all "learning" is here.
function teach(y) {
  const x = sense(S.cur),
    g = predict(x),
    fb = $("fb");
  if (g && !g.novel && S.cur.kind === "apple") {
    // score its guess first
    const ok = g.label === y;
    S.hist.push(ok);
    fb.className = "feedback " + (ok ? "ok" : "no");
    fb.textContent = ok
      ? "The robot guessed right."
      : "The robot guessed wrong. It learns from this one.";
  } else {
    fb.className = "feedback";
    fb.textContent = "Example saved.";
  }
  S.train.push({ x, y });
  next();
}

// ---------- Drawing ----------
// Simple SVG drawings, sized and colored from the fruit's numbers
function fruitSVG(f) {
  if (f.kind === "banana")
    return `<svg class="fruit in" viewBox="0 0 200 200" role="img" aria-label="A banana">
  <path d="M40 70 Q60 170 165 140 Q175 136 170 128 Q80 140 62 64 Z" fill="#E3C23F" stroke="#B8962A" stroke-width="3"/>
  <path d="M40 70 l-8 -12" stroke="#6b5a2a" stroke-width="7" stroke-linecap="round"/></svg>`;
  const rad = 38 + 44 * f.s,
    cy = 112;
  return `<svg class="fruit in" viewBox="0 0 200 200" role="img" aria-label="An apple">
  <ellipse cx="100" cy="${cy + rad * 0.95}" rx="${rad * 0.8}" ry="8" fill="#000" opacity=".15"/>
  <path d="M100 ${cy - rad * 0.75} C${100 + rad * 1.25} ${cy - rad * 1.15} ${100 + rad * 1.15} ${cy + rad * 1.05} 100 ${cy + rad * 0.9}
    C${100 - rad * 1.15} ${cy + rad * 1.05} ${100 - rad * 1.25} ${cy - rad * 1.15} 100 ${cy - rad * 0.75} Z" fill="${colorOf(f.r)}"/>
  <ellipse cx="${100 - rad * 0.38}" cy="${cy - rad * 0.25}" rx="${rad * 0.16}" ry="${rad * 0.28}" fill="#fff" opacity=".28"/>
  <path d="M100 ${cy - rad * 0.72} q2 -18 8 -24" stroke="#5a3d22" stroke-width="5" fill="none" stroke-linecap="round"/>
  <path d="M106 ${cy - rad * 0.85} q22 -14 34 -2 q-18 12 -34 2Z" fill="#4D7C0F"/></svg>`;
}

// Show the fruit and the robot's guess in words and bars
function show() {
  $("fruitBox").innerHTML = fruitSVG(S.cur);
  const g = predict(sense(S.cur));
  if (!g) {
    $("say").textContent = "I have no idea yet.";
    $("why").textContent = "I haven't seen a single example. Teach me.";
  } else if (g.novel) {
    $("say").textContent = "I've never seen anything like this.";
    $("why").textContent =
      `My best guess is ${g.label}, but it's really just a guess.`;
  } else {
    $("say").textContent = `I think it's ${g.label}.`;
    $("why").textContent =
      `${Math.round(Math.max(g.p, 1 - g.p) * 100)}% sure, from the closest examples you showed me.`;
  }
  const p = g ? g.p : 0;
  $("fR").style.width = p * 100 + "%";
  $("fU").style.width = (g ? 1 - p : 0) * 100 + "%";
  $("nR").textContent = g ? Math.round(p * 100) + "%" : "–";
  $("nU").textContent = g ? Math.round((1 - p) * 100) + "%" : "–";
  draw();
}

// The chart: x = color, y = size. Each small square is shaded by what the
// robot would guess there, so you can watch its "dividing line" form.
const plot = $("plot");
function draw() {
  const W = plot.clientWidth,
    H = plot.clientHeight;
  if (!W) return;
  const m = { l: 44, r: 10, t: 10, b: 40 },
    iw = W - m.l - m.r,
    ih = H - m.t - m.b;
  const X = (v) => m.l + v * iw,
    Yp = (v) => m.t + (1 - (v - 0.3) / 0.75) * ih;
  const ripeC = "#C2410C",
    unripeC = "#4D7C0F";
  let o = "";

  if (S.train.length >= 2) {
    // shade a 28 x 16 grid
    for (let i = 0; i < 28; i++)
      for (let j = 0; j < 16; j++) {
        const g = predict([(i + 0.5) / 28, 0.3 + ((j + 0.5) / 16) * 0.75, 0]);
        o += `<rect shape-rendering="crispEdges" x="${X(i / 28)}" y="${Yp(0.3 + ((j + 1) / 16) * 0.75)}" width="${iw / 28}" height="${ih / 16}"
      fill="${g.label === "ripe" ? ripeC : unripeC}" opacity="${(0.07 + 0.2 * Math.abs(g.p - 0.5) * 2).toFixed(2)}"/>`;
      }
  }
  // Frame, color strip, and axis labels
  o += `<rect x="${m.l}" y="${m.t}" width="${iw}" height="${ih}" fill="none" stroke="var(--rule)" stroke-width="1.5"/>
  <defs><linearGradient id="cg"><stop offset="0" stop-color="${unripeC}"/><stop offset=".5" stop-color="#D9B13B"/><stop offset="1" stop-color="${ripeC}"/></linearGradient></defs>
  <rect x="${m.l}" y="${m.t + ih + 6}" width="${iw}" height="6" rx="3" fill="url(#cg)"/>
  <text x="${m.l + iw / 2}" y="${H - 6}" text-anchor="middle" font-size="14" fill="var(--muted)">${W < 520 ? "Color →" : "Color: green → red"}</text>
  <text transform="translate(16 ${m.t + ih / 2}) rotate(-90)" text-anchor="middle" font-size="14" fill="var(--muted)">${W < 520 ? "Size →" : "Size: small → large"}</text>`;

  // Taught examples (bananas drawn as diamonds)
  S.train.forEach((t) => {
    const px = X(Math.min(t.x[0], 1)),
      py = Yp(t.x[1]),
      c = t.y === "ripe" ? ripeC : unripeC;
    o += t.x[2]
      ? `<rect x="${px - 8}" y="${py - 8}" width="16" height="16" fill="${c}" stroke="#fff" stroke-width="2" transform="rotate(45 ${px} ${py})"/>`
      : `<circle cx="${px}" cy="${py}" r="8" fill="${c}" stroke="#fff" stroke-width="2"/>`;
  });

  // Dashed ring = where the fruit on the belt lands (moves left when dimmed)
  const x = sense(S.cur),
    px = X(x[0]),
    py = Yp(x[1]);
  o += `<circle cx="${px}" cy="${py}" r="14" fill="none" stroke="var(--blue)" stroke-width="3" stroke-dasharray="5 4"/>`;
  if (S.cur.kind === "banana")
    o += `<text x="${px}" y="${py - 22}" text-anchor="middle" font-size="14" font-weight="700" fill="var(--blue)">banana: new shape</text>`;
  if (!S.train.length)
    o += `<text x="${m.l + iw / 2}" y="${m.t + ih / 2}" text-anchor="middle" font-size="16" fill="var(--muted)">Empty: nothing learned yet</text>`;
  plot.innerHTML = o;
}
const ro = new ResizeObserver(draw); // redraw if the window size changes
ro.observe($("fig"));

// ---------- Buttons ----------
function next(f) {
  S.cur = f || apple();
  $("sN").textContent = S.train.length;
  const h = S.hist.slice(-5);
  $("sA").textContent = h.length
    ? `${h.filter(Boolean).length} of ${h.length}`
    : "–";
  show();
}
function setDim(on) {
  S.dim = on;
  $("stage").classList.toggle("dim", on); // the darkening you see is only a CSS filter...
  $("bDim").textContent = on ? "Lights back on" : "Dim the lights";
  show(); // ...the robot's change happens in sense()
}
$("bRipe").onclick = () => teach("ripe");
$("bUnripe").onclick = () => teach("unripe");
$("bSkip").onclick = () => {
  $("fb").textContent = "";
  next();
};
$("bBan").onclick = () => {
  $("fb").textContent = "";
  next(banana());
};
$("bDim").onclick = () => setDim(!S.dim);
$("bReset").onclick = () => {
  S.train = [];
  S.hist = [];
  $("fb").textContent = "";
  setDim(false);
  next();
};

// Keyboard shortcuts so I don't have to aim the mouse while presenting
document.addEventListener("keydown", (e) => {
  if (e.metaKey || e.ctrlKey || e.altKey) return;
  const btn = { r: "bRipe", u: "bUnripe", n: "bSkip", b: "bBan", d: "bDim" }[
    e.key.toLowerCase()
  ];
  if (btn) $(btn).click();
});

next();