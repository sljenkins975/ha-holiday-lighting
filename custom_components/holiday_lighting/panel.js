// Holiday Lighting · Home Assistant custom panel. No external assets or network endpoints.
const PANEL_VERSION = "v1.1.1";
const escapeText = (val) =>
  String(val ?? "").replace(
    /[&<>"']/g,
    (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" })[c],
  );
const E = escapeText;
const clone = (x) => JSON.parse(JSON.stringify(x));
const fmt = (d, opts = { month: "short", day: "numeric" }) =>
  d ? new Date(d + "T12:00:00").toLocaleDateString("en-US", opts) : "";
const clock = (v) => {
  if (!v) return "—";
  const [h, m] = v.split(":").map(Number);
  return (h % 12 || 12) + ":" + String(m).padStart(2, "0") + (h < 12 ? " AM" : " PM");
};
const option = (v, t, current) =>
  `<option value="${E(v)}" ${current === v ? "selected" : ""}>${E(t)}</option>`;
const toggle = (path, on, label) =>
  `<label class="switch"><input type="checkbox" role="switch" data-path="${E(path)}" aria-label="${E(label)}" ${on ? "checked" : ""}><span></span></label>`;
const glyphs = {
  home: '<path d="m3 11 9-8 9 8M5 10v10h5v-6h4v6h5V10"/>',
  outside:
    '<path d="M2 4q10 9 20 0M5 6v5M12 9v5M19 6v5"/><rect x="3" y="11" width="4" height="5" rx="2"/><rect x="10" y="14" width="4" height="5" rx="2"/><rect x="17" y="11" width="4" height="5" rx="2"/>',
  refresh: '<path d="M19 10a7.5 7.5 0 1 0-.6 6M19 4v6h-6"/>',
  menu: '<path d="M3 6h18M3 12h18M3 18h18"/>',
  sun: '<circle cx="12" cy="12" r="4"/><path d="M12 2v2m0 16v2M2 12h2m16 0h2M5 5l1.5 1.5m11 11L19 19M5 19l1.5-1.5m11-11L19 5"/>',
  play: '<path d="M7 4v16l13-8z"/>',
  check: '<path d="m4 12 5 5 11-11"/>',
  cal: '<rect x="3" y="5" width="18" height="16" rx="3"/><path d="M7 3v4m10-4v4M3 10h18"/>',
  arrow: '<path d="m8 5 7 7-7 7"/>',
  clock: '<circle cx="12" cy="12" r="9"/><path d="M12 7v5l3 2"/>',
};
const icon = (name) =>
  `<svg aria-hidden="true" width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${glyphs[name]}</svg>`;
function illustration(theme) {
  const palettes = {
    Christmas: ["#fa7454", "#f8cd72", "#66e2b8", "#fbe6b5"],
    Halloween: ["#ff8748", "#b690ff"],
    Valentine: ["#ff7b97", "#ffc2dc"],
    Shamrock: ["#65e0a3", "#ffcf69"],
    Autumn: ["#fa7841", "#ffbe4b"],
    "July 4th": ["#f66c5a", "#fff6de", "#6ea8ff"],
    "New Year": ["#ffd777", "#edfcff", "#82a8f4"],
  };
  const colors = Object.hasOwn(palettes, theme) ? palettes[theme] : ["#ffe2a9", "#ffcc65"];
  const tree = (x, y, s, fill) =>
    `<g transform="translate(${x} ${y}) scale(${s})" fill="${fill}"><path d="M-3 0v-13h-27l15-22h-11l16-24h-8L0-92l18 33h-8l16 24H15l15 22H3V0Z"/></g>`;
  const lights = (x, y, w, h, n) =>
    Array.from(
      { length: n },
      (_, i) =>
        `<circle cx="${x + (i * w) / (n - 1)}" cy="${y + (i * h) / (n - 1)}" r="2.55" fill="${colors[i % colors.length]}"/>`,
    ).join("");
  const stars = Array.from(
    { length: 37 },
    (_, i) =>
      `<circle cx="${((i * 117) % 493) + 19}" cy="${((i * 43) % 90) + 8}" r="${i % 4 === 0 ? 1.3 : 0.75}" fill="#f2ddb4" opacity="${0.35 + (i % 4) * 0.15}"/>`,
  ).join("");
  return `<svg class="art" viewBox="0 0 520 206" aria-hidden="true">
  <defs><linearGradient id="hill"><stop stop-color="#214a44"/><stop offset="1" stop-color="#3f6d61"/></linearGradient><linearGradient id="night" x2="0%" y2="100%"><stop stop-color="#ffd281"/><stop offset="1" stop-color="#f5934c"/></linearGradient></defs>
  ${stars}<circle cx="414" cy="49" r="32" fill="#f8d696" opacity=".09"/><circle cx="414" cy="49" r="22" fill="#ffdfa0"/>
  <path d="M0 178Q125 90 232 140T519 92V207H0" fill="url(#hill)"/>
  ${[
    [132, 179, 0.94],
    [173, 176, 1.18],
    [375, 167, 0.92],
    [416, 165, 1.18],
    [507, 161, 1.54],
  ]
    .map(([x, y, s]) => tree(x, y, s, "#29584f"))
    .join("")}
  <path d="M0 183Q153 178 280 162T520 151V207H0" fill="#51796a"/>
  <path fill="#34575a" d="M241 107h148v67H241z"/><path fill="#163639" d="m241 107 26-52h96l36 52zM330 39h16v36h-16Z"/>
  <path d="M196 102v74h96v-74l-48-54Z" fill="#e5b78b"/><path d="m182 112 62-70 62 70" fill="none" stroke="#102f34" stroke-width="10" stroke-linejoin="round"/>
  <g fill="url(#night)" stroke="#163637" stroke-width="3"><circle cx="244" cy="91" r="10"/><path d="M207 124h16v29h-16zM264 124h16v29h-16zM309 122h24v27h-24zM349 122h24v27h-24zM232 126q12-14 24 0v49h-24z"/></g>
  <path d="M244 81v20m-10-10h20M207 137h16m41 0h16m29-4h24m16 0h24m-52-11v27m40 0v-27" stroke="#27403d" stroke-width="2"/>
  ${lights(187, 112, 57, -63, 9)}${lights(251, 57, 49, 55, 8)}${lights(308, 111, 81, 0, 10)}
  ${tree(129, 192, 1.38, "#123834")}${tree(76, 194, 0.74, "#193d39")}${tree(452, 180, 1.53, "#143934")}${tree(405, 186, 0.79, "#214941")}
  <path d="M0 206q159-45 276-25t244-10v35" fill="#153a36"/><path d="M196 207q89-15 35-32h23q64 17 8 32" fill="#8ba18b" opacity=".75"/>
  ${lights(436, 95, 27, 7, 4)}${lights(428, 119, 47, 9, 6)}${lights(416, 144, 68, 8, 8)}
  </svg>`;
}
const css = `
/* Show the panel menu only in the narrow layout. */
@media (width > 870px){header button[data-action="menu"]{display:none}}
:host{display:block;height:100%;min-height:0;--ink:#172e2a;--muted:#566b64;--line:#dce3dc;--green:#11574a;--accent:var(--green);background:#f3f5f1;color:var(--ink);font:15px/1.42 -apple-system,BlinkMacSystemFont,"Segoe UI",Roboto,Arial,sans-serif;color-scheme:light}
*{box-sizing:border-box}h1,h2,h3,p{margin:0}button,select,input{font:inherit;color:inherit}input,select{min-width:0;max-width:100%;background:white}button,select,summary,.switch,input[type=checkbox],input[type=range]{cursor:pointer}
button{border:0;border-radius:11px;padding:10px 14px;display:inline-flex;gap:7px;align-items:center;justify-content:center;font-weight:600;background:#eef2ed;line-height:1.25}button:not(:disabled):hover{filter:brightness(.96)}button:disabled{opacity:.55;cursor:default}button:focus-visible,input:focus-visible,select:focus-visible,summary:focus-visible{outline:3px solid #66b699;outline-offset:3px}
#screen{height:100%;overflow-y:auto;position:relative}main{width:min(1100px,100% - 56px);margin:auto;padding-bottom:22px}header,.flex,.setting,.test,.track,footer,.actions,.subhead{display:flex;align-items:center;gap:12px}.between,header,.setting,.test,.subhead{justify-content:space-between}
header{padding:24px 0 20px}h1{font-size:clamp(22px,3vw,30px);letter-spacing:-1px;line-height:1.15}h2{font-size:22px;letter-spacing:-.55px}h3{font-size:15px}p,.minor,small{color:var(--muted);font-size:14px}small{display:block;font-size:13px}.iconbtn{padding:9px;background:none}.actions{gap:7px}.master{border:1px solid #d5ded6;border-radius:80px;padding:8px 12px 8px 16px;background:#fff;display:flex;gap:12px;align-items:center;font-size:14px;font-weight:600}
.switch{width:43px;height:25px;flex:none;position:relative;display:inline-flex}.switch input{position:absolute;width:100%;height:100%;opacity:0;margin:0;z-index:2}.switch span{width:100%;height:100%;background:#9ca9a4;border-radius:18px;position:absolute;transition:background .15s}.switch span:after{content:'';background:white;box-shadow:0 1px 3px #10211040;border-radius:100%;width:19px;height:19px;position:absolute;top:3px;left:3px;transition:transform .15s}.switch input:checked+span{background:var(--green)}.switch input:checked+span:after{transform:translateX(18px)}.switch input:focus-visible+span{outline:3px solid #e39b39;outline-offset:3px}
.hero{position:relative;isolation:isolate;display:flex;align-items:center;overflow:hidden;color:#fff;background:linear-gradient(113deg,#11312e 20%,#184842 75%,#205248);border-radius:22px;padding:24px 30px;min-height:213px}.art{position:absolute;right:0;bottom:-1px;height:100%;max-width:59%;z-index:-1}.intro{max-width:54%}.kicker{display:flex;align-items:center;gap:8px;font-size:12px;font-weight:650;letter-spacing:1.6px;text-transform:uppercase;color:#c1ded0}.kicker svg{width:16px}.hero h2{font:normal clamp(34px,4.3vw,50px)/1.1 Georgia,serif;letter-spacing:-1px;color:#fff4dc;margin:7px 0 6px;word-break:break-word}.hero p{color:#e2f1e9}.next{margin:14px 0 0;display:flex;align-items:center;gap:8px;color:#bfdbce;font-size:14px}.next b{color:#fff}.next svg{width:16px}.theme{display:flex;flex-wrap:wrap;align-items:center;justify-content:space-between;gap:8px;padding:16px 22px;border:1px solid var(--line);background:#fff;border-radius:16px;margin:16px 0}.theme .flex{flex-wrap:wrap}.theme select{min-width:180px}.badge{font-size:12px;font-weight:650;color:var(--green);background:#e6f2e9;border-radius:15px;padding:5px 9px;display:inline-flex;gap:6px;align-items:center}.badge.idle{color:#556961;background:#f0f3f0}.badge:before{content:'';width:7px;height:7px;border-radius:8px;background:currentColor}
.zones{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:16px;align-items:start}article{background:#fff;padding:21px 23px 18px;border-radius:20px;border:1px solid var(--line);box-shadow:0 4px 12px #143c2f04}article.in{--accent:#a44720;--soft:#fff0e1;--slider:#cc6028}article.out{--accent:#0b635c;--soft:#e2f2ed;--slider:#137565}.symbol{width:44px;height:44px;flex:none;display:grid;place-items:center;background:var(--soft);border-radius:14px;color:var(--accent)}.symbol svg{width:25px;height:25px}.zone-head{padding:0 0 16px;border-bottom:1px solid var(--line)}.zone-head h2{line-height:1.2}.zone-head small{margin-top:3px}.row{margin-top:16px}label.caption,.caption{font-size:14px;font-weight:600;display:block}.caption span{font-weight:400;color:var(--muted);font-size:13px}.track{gap:9px;align-items:center;padding:3px 0 2px}.track svg{width:19px;color:var(--muted);flex:none}.track svg:first-child{width:14px}.level{background:var(--soft);padding:3px 9px;color:var(--accent);border-radius:8px;font-variant-numeric:tabular-nums;font-weight:650}
input[type=range]{width:100%;height:30px;margin:0;appearance:none;background:transparent}input[type=range]::-webkit-slider-runnable-track{height:7px;border-radius:10px;background:linear-gradient(90deg,var(--slider) 0 var(--val),#e8ece8 var(--val) 100%)}input[type=range]::-webkit-slider-thumb{appearance:none;width:21px;height:21px;border-radius:50%;background:white;border:3px solid var(--slider);box-shadow:0 2px 4px #102f3620;margin-top:-7px}input[type=range]::-moz-range-thumb{width:15px;height:15px;background:white;border:3px solid var(--slider);border-radius:50%}input[type=range]::-moz-range-progress{background:var(--slider);height:6px}input[type=range]::-moz-range-track{background:#e8ece8;height:6px}
input[type=time],input[type=number],select{border:1px solid #cbd6cf;border-radius:10px;padding:8px 10px;height:42px;max-width:100%;background:#fbfcfa;font-variant-numeric:tabular-nums}select{padding-right:24px;text-overflow:ellipsis}input[type=checkbox]{accent-color:var(--green)}.timers{display:grid;grid-template-columns:minmax(0,1.15fr) minmax(0,1fr);gap:14px;margin-top:14px}.timers select,.timers input{width:100%;display:block;margin-top:6px;font-weight:400;font-size:15px}.startOption{display:flex;align-items:center;justify-content:space-between;flex-wrap:wrap;gap:7px;margin:10px 0 0}.startOption input{height:36px;max-width:125px}.startOption select{height:36px;padding-top:5px;padding-bottom:5px;max-width:140px}.startOption small{max-width:66%}
details{margin-top:14px;border-top:1px solid var(--line);padding-top:14px}summary{font-weight:600;font-size:14px;display:flex;justify-content:space-between;align-items:center;gap:8px;list-style:none}summary::-webkit-details-marker{display:none}summary svg{width:15px;height:15px}details[open] summary svg{transform:rotate(90deg)}.detail{margin:12px 0}.detail label{display:flex;align-items:center;gap:9px;padding:6px 0;font-size:14px}.detail input[type=checkbox]{width:17px;height:17px;margin:0;flex:none}.room{display:grid;grid-template-columns:auto minmax(0,1fr) minmax(82px,105px);gap:11px;align-items:center;margin-top:12px}.room input[type=number]{width:100%;height:38px}.room b{font-size:14px;overflow-wrap:anywhere}.room small{font-size:12px}.room .switch{transform:scale(.9);transform-origin:left}.pattern{display:flex;align-items:center;justify-content:space-between;gap:12px;margin:9px 0;font-size:14px}.pattern select{width:60%;font-size:14px;padding-right:4px}.pattern span{max-width:39%;word-break:break-word}.explain{font-size:13px;margin:10px 0;color:var(--muted)}.caps{padding:10px 12px;background:var(--soft);color:var(--accent);border-radius:10px;margin:12px 0;font-size:13px;overflow-wrap:anywhere}.test{border-top:1px solid var(--line);padding-top:14px;margin-top:15px;font-size:13px;flex-wrap:wrap}.test button{font-size:14px;color:var(--accent);background:var(--soft);padding:9px 12px}.test svg{width:15px}.notice{padding:13px 16px;background:#fff2d6;color:#6b4514;border-radius:12px;margin:12px 0;font-size:14px;overflow-wrap:anywhere}.notice p{color:inherit;margin:3px 0}.screenreader{position:absolute;height:1px;width:1px;overflow:hidden;clip-path:inset(50%)}
footer{position:sticky;bottom:0;background:#fbfcfaee;backdrop-filter:blur(14px);padding:14px 0 max(14px,env(safe-area-inset-bottom));border-top:1px solid var(--line);z-index:5}footer>div{display:flex;align-items:center;justify-content:space-between;gap:12px;width:min(1100px,100% - 56px);margin:auto}footer .minor{max-width:70%;overflow-wrap:anywhere}.save{background:#11574a;color:white;white-space:nowrap;padding:12px 20px}.error{color:#972f18!important}.loading{padding:40px}.loading button{margin-top:18px}.meta{font-size:13px;overflow-wrap:anywhere;margin-top:16px;color:var(--muted)}
@media(max-width:900px){main,footer>div{width:calc(100% - 32px)}article{padding:18px}.zones{gap:12px}.hero{padding:23px;min-height:184px}.art{height:auto;width:56%}.intro{max-width:58%}}
@media(max-width:735px){.zones{grid-template-columns:1fr}main,footer>div{max-width:545px;width:calc(100% - 24px)}header{padding:16px 1px;gap:5px}.actions,.flex{gap:7px}h1{font-size:21px;letter-spacing:-.65px}header .minor,header .master .label{display:none}header .master{border:0;padding:1px;background:none}.iconbtn{padding:7px 4px}.hero{padding:20px 19px 0;align-items:start;min-height:206px;border-radius:18px}.hero h2{margin:5px 0;font-size:35px}.hero p{font-size:13px;max-width:48%}.intro{max-width:100%;width:100%;padding-bottom:18px}.art{max-width:83%;width:82%;right:-7%;height:auto}.next{display:block;width:44%;margin-top:17px;font-size:12px;line-height:1.5}.next svg{display:none}.next b{display:block}.kicker{font-size:11px;letter-spacing:1.2px}.theme{padding:14px;gap:10px;margin:12px 0}.theme .flex{justify-content:space-between;width:100%}.theme select{min-width:135px;max-width:54%}.theme small{font-size:12px}.timers input,.timers select,input[type=time],input[type=number],select{font-size:16px}.room{grid-template-columns:auto minmax(0,1fr) 88px;gap:6px}footer .minor{font-size:12px}footer .actions{flex:none}.save{padding:11px;font-size:14px}footer button{font-size:13px;padding:10px}.startOption small{max-width:57%}.pattern select{font-size:16px}footer .save svg{display:none}}
@media(max-width:355px){.hero{min-height:192px}.theme span.badge{display:none}.theme select{min-width:0;max-width:60%}h1{font-size:19px}.timers{gap:8px}article{padding:14px}.art{width:86%;right:-9%}}
`;

const extraCSS = `
:host{line-height:1.42}.hide,[hidden]{display:none!important}.flex>*{min-width:0}.flex .symbol,.flex .switch,.theme b{flex-shrink:0}.zone-head small, .next, .zone-head h2{overflow-wrap:anywhere}.zone-head>.flex{min-width:0}.intro .next{flex-wrap:wrap}.startOption label{display:flex;gap:6px;align-items:center;color:var(--muted);font-size:13px}.startOption input[type=number]{width:77px}.startOption input[type=time]{max-width:150px}.level{font-size:15px}.room select{height:36px;padding:6px;width:auto;margin:0 0 0 3px}.room .mark{border:0;color:var(--green);padding:2px 0;background:none;font-size:12px;text-decoration:underline}.dim-off{opacity:.45;pointer-events:none}.subtitle{font-size:13px;color:var(--muted)}.smalllink{padding:0;color:var(--green);font-size:13px;background:transparent}.meta{line-height:1.6}.error{font-weight:600}.theme b{font-size:15px}.test .badge{max-width:100%;overflow-wrap:anywhere}.track input[type=range]{accent-color:var(--slider)}.pattern select{padding-right:12px}.status{display:inline-block;margin-left:4px}.startOption small{font-variant-numeric:tabular-nums}.timers label{min-width:0}.test button{min-height:40px}.caps:empty{display:none}.room .switch{margin-left:-2px}.room b+small{overflow-wrap:anywhere}input[type=time]::-webkit-date-and-time-value{text-align:left}.pattern span{overflow-wrap:anywhere}.room .switch{transform:none}.badge{line-height:1.3}.badge:before{flex:none}.save:disabled{opacity:.7}.test button:disabled{cursor:not-allowed}.kicker{line-height:1.3}.test .badge.idle{font-weight:550}#feedback{line-height:1.4}.panel-version{font-size:12px;color:var(--muted);margin-top:2px}.out .pattern select{min-width:0}
@media(min-width:736px){.theme select{max-width:min(300px,32vw)}.theme .flex{min-width:0}.hero .art{align-self:flex-end}.theme .flex b{white-space:nowrap}.theme>.flex{margin-right:auto}}
@media(max-width:735px){header .master .label{display:block;font-size:12px}header .master{gap:6px}.master .switch{transform:scale(.95)}.kicker{letter-spacing:.9px}.art{max-width:82%}.hero .next{width:42%}.theme b{font-size:14px}.next .sep{display:none}.test{gap:5px}.startOption{gap:6px}.theme .flex{gap:4px}.theme .badge{font-size:11px}.room .mark{padding:5px 0}.zone-head small{font-size:12px}.notice{font-size:13px}.zone-head .flex{gap:10px}}
@media(max-width:390px){header .master .label{display:block;font-size:11px}h1{font-size:19px}.switch{width:41px}.switch input:checked+span:after{transform:translateX(16px)}.startOption small{max-width:53%}.theme select{min-width:0}.test button{font-size:13px}.theme{padding:12px}.save{padding:11px 9px}.room input[type=number]{padding:6px}.room{grid-template-columns:43px minmax(0,1fr) 78px}}
`;
const stateLabel = (s) =>
  ({ on: "On", off: "Off", unavailable: "Offline", unknown: "Unknown" })[s] || "Unknown";
const checkbox = (path, on, label) =>
  `<label><input type="checkbox" data-path="${path}" ${on ? "checked" : ""}>${E(label)}</label>`;
const swatches = {
  Valentine: ["#fa1758", "#ff78ac"],
  Shamrock: ["#03e548", "#ffb319"],
  "July 4th": ["#ff0000", "#004cff"],
  Halloween: ["#ff5300", "#9d10ff"],
  Autumn: ["#ef5416", "#ffa81c"],
  Christmas: ["#ff0000", "#00ff00"],
  "New Year": ["#ffb818", "#485dff"],
  Normal: ["#ffddaa", "#ffe9ce"],
};
const readOnly = (yes) => (yes ? "disabled" : "");

class HolidayLightingPanel extends HTMLElement {
  constructor() {
    super();
    this.root = this.attachShadow({ mode: "open" });
    this.root.addEventListener("click", (e) => this.clickAction(e));
    this.root.addEventListener("input", (e) => this.input(e.target, false));
    this.root.addEventListener("change", (e) => this.input(e.target, true));
    this.busy = false;
    this.dirty = false;
    this.root.innerHTML = `<style>${css}</style><div class="loading">Loading holiday lighting…</div>`;
  }
  set hass(v) {
    this._hass = v;
    this.init();
  }
  get hass() {
    return this._hass;
  }
  connectedCallback() {
    this.init();
  }
  disconnectedCallback() {
    clearInterval(this.timer);
    this.timer = null;
  }
  init() {
    if (!this._hass || !this.isConnected || this.timer) return;
    this.timer = setInterval(() => {
      if (document.hidden || this.busy || this.dirty || this.root.activeElement?.matches("input,select"))
        return;
      this.call("state");
    }, 20000);
    if (!this.dirty) this.call("state");
  }
  async call(operation, payload = {}) {
    if (this.busy) return;
    this.busy = true;
    const polling = operation === "state";
    if (!polling) {
      this.feedback(operation === "save" ? "Saving…" : "Checking lights…");
      this.buttons();
    }
    if (!polling && this.root.querySelector("main")) this.root.querySelector("main").inert = true;
    try {
      const next = await this._hass.callWS({ type: "holiday_lighting/panel", operation, payload });
      if (polling && this.dirty) return;
      if (
        polling &&
        this.data &&
        JSON.stringify({ ...this.data, time: 0 }) === JSON.stringify({ ...next, time: 0 })
      ) {
        if (this.lastError && this.lastErrorNetwork) this.feedback();
        return;
      }
      this.data = next;
      this.draft = clone(next.settings);
      this.dirty = false;
      this.render();
      if (operation === "save")
        this.feedback(next.settings.enabled ? "Saved · Schedules enabled" : "Saved · Schedules paused");
      if (operation === "cancel") this.feedback("Test ended");
      if (operation === "refresh") this.feedback("Calendar and devices refreshed");
      if (operation === "test") this.feedback("Test started · Stops automatically in 60 seconds");
    } catch (e) {
      const msg = e?.message || "Unable to contact Home Assistant. Please retry.";
      if (!this.data)
        this.root.innerHTML = `<style>${css}</style><div class="loading"><h2>Holiday lighting</h2><p class="error">${E(msg)}</p><button data-action="refresh">Try again</button></div>`;
      else this.feedback(msg, true);
    } finally {
      this.busy = false;
      if (this.root.querySelector("main")) this.root.querySelector("main").inert = false;
      this.buttons();
    }
  }
  feedback(msg = "", error = false) {
    const target = this.root.querySelector("#feedback");
    if (!target) return;
    this.lastError = error;
    this.lastErrorNetwork = error && msg.includes("contact Home Assistant");
    target.textContent =
      msg ||
      (this.dirty
        ? "Unsaved changes"
        : this.data.settings.enabled
          ? "Schedules enabled"
          : "Schedules paused");
    target.classList.toggle("error", error);
  }
  buttons() {
    for (const b of this.root.querySelectorAll("button[data-action]")) {
      const op = b.dataset.action;
      if (op === "menu") continue;
      b.disabled =
        this.busy ||
        (op === "save" && !this.dirty) ||
        (["refresh", "test", "cancel"].includes(op) && this.dirty) ||
        b.hasAttribute("data-unavailable");
      if (op === "discard") b.hidden = !this.dirty;
    }
  }
  clickAction(e) {
    const b = e.target.closest("button[data-action]");
    if (!b || b.disabled) return;
    const { action, zone } = b.dataset;
    if (action === "menu") {
      this.dispatchEvent(new CustomEvent("hass-toggle-menu", { bubbles: true, composed: true }));
      return;
    }
    if (this.busy) return;
    if (action === "save") {
      for (const f of this.root.querySelectorAll("input,select")) if (!f.reportValidity()) return;
      this.call("save", { settings: this.draft, revision: this.data.revision });
    } else if (action === "discard") {
      this.draft = clone(this.data.settings);
      this.dirty = false;
      this.render();
    } else if (action === "follow") {
      const room = this.data.rooms[Number(b.dataset.room)];
      this.draft.rooms[room.id].enabled = null;
      this.changed(true);
    } else if (action === "refresh") this.call(action);
    else if (action === "test" || action === "cancel")
      this.call(action, { zone, theme: this.testTheme(zone) });
  }
  testTheme(zone) {
    const p = this.data.plans[zone];
    return (
      this.draft.override ||
      (p.inside && p.theme) ||
      this.data.event?.name ||
      (this.draft[zone].ordinary ? "Normal" : "Christmas")
    );
  }
  input(f, commit) {
    if (!f.matches("input,select") || !this.draft) return;
    const { path, room, field, pattern, part } = f.dataset;
    const checkbox = f.type === "checkbox";
    const menu = f.tagName === "SELECT";
    if ((checkbox || menu) !== commit) return;
    const v = checkbox
      ? f.checked
      : ["range", "number"].includes(f.type)
        ? f.value === ""
          ? null
          : Number(f.value)
        : f.value;
    let render = false;
    if (path) {
      const [section, key] = path.split(".");
      if (key) this.draft[section][key] = v;
      else this.draft[section] = v;
      if (f.type === "range") {
        f.style.setProperty("--val", v + "%");
        f.closest("article").querySelector(".level").textContent = v + "%";
        f.setAttribute("aria-valuetext", v + " percent");
      }
      if (key && ["start", "offset", "end"].includes(key)) {
        const text = this.root.querySelector('[data-schedule="' + section + '"]');
        if (text) text.textContent = "Save to update times";
      }
      render = menu || checkbox;
    } else if (room !== undefined) {
      const row = this.data.rooms[Number(room)];
      const item = (this.draft.rooms[row.id] ??= { enabled: null, level: 0 });
      item[field] = field === "level" ? v || 0 : v;
      render = checkbox;
    } else if (pattern !== undefined) {
      const theme = this.data.themes[Number(pattern)];
      const pair = Object.hasOwn(swatches, theme) ? swatches[theme] : ["#ff0000", "#00ff00"];
      const old = this.choice(theme).split("|");
      let value = v;
      if (part !== undefined) {
        old[Number(part)] = v;
        value = old.join("|");
      } else {
        const first = ["solid", "rotate"].includes(old[0]) ? old[1] : pair[0];
        if (v === "solid") value = "solid|" + first;
        if (v === "rotate") value = "rotate|" + first + "|" + pair[1] + "|10";
        render = true;
      }
      Object.defineProperty(this.draft.patterns, theme, {
        value,
        writable: true,
        enumerable: true,
        configurable: true,
      });
    } else return;
    this.changed(render);
  }
  changed(render) {
    this.dirty = true;
    if (render) this.render();
    else {
      this.feedback();
      this.buttons();
    }
  }
  roomOn(r) {
    return this.draft.rooms[r.id]?.enabled ?? r.marked;
  }
  controllers() {
    const rows = this.data.rooms;
    const theme = this.testTheme("indoor");
    return `<details id="controllers" open><summary>WLED controllers ${icon("arrow")}</summary>
    ${rows.length ? `<p class="explain">Set a percentage per controller or leave it blank for group brightness. Switches initially follow the Holiday Lights label.</p>` : '<div class="caps">No WLED presets found. Check the WLED integration and enable each Preset entity.</div>'}
    ${rows
      .map((r, i) => {
        const cfg = this.draft.rooms[r.id] || {};
        const on = this.roomOn(r);
        const status = !r.light
          ? "Check master light"
          : r.selected === "unavailable"
            ? "Preset offline"
            : !r.options.includes(theme)
              ? `Missing ${theme} preset`
              : stateLabel(r.state);
        return `<div class="room"><label class="switch"><input role="switch" type="checkbox" data-room="${i}" data-field="enabled" aria-label="Include ${E(r.name)}" ${on ? "checked" : ""}><span></span></label>
      <div><b title="${E(r.light)}">${E(r.name)}</b><small>${E(status)}${cfg.enabled == null ? " · " + (r.marked ? "Labeled" : "Unlabeled") : ""}</small>
      ${cfg.enabled != null ? `<button data-action="follow" data-room="${i}" class="mark">Follow label</button>` : ""}</div>
      <input type="number" aria-label="${E(r.name)} brightness percent" min="1" max="100" step="1" inputmode="numeric" data-room="${i}" data-field="level" value="${cfg.level || ""}" placeholder="Group" title="1–100 percent or leave blank" ${readOnly(!on)}></div>`;
      })
      .join("")}</details>`;
  }

  choice(theme) {
    return Object.hasOwn(this.draft.patterns, theme) ? this.draft.patterns[theme] : "keep";
  }
  effects() {
    const o = this.data.outside;
    const offline = ["unknown", "unavailable"].includes(o.state);
    const first = this.testTheme("outdoor");
    const names = [first, ...this.data.themes.filter((k) => k !== first)];
    const control = (name) => {
      const i = this.data.themes.indexOf(name);
      const current = this.choice(name);
      const [kind, color1, color2, speed] = current.split("|");
      const isColor = kind === "solid" || kind === "rotate";
      const matched = isColor ? kind : current;
      const supported = o.choices.some((x) => x.value === matched);
      let options = "",
        group = "";
      for (const c of o.choices) {
        if ((c.group || "") !== group) {
          if (group) options += "</optgroup>";
          group = c.group || "";
          if (group) options += `<optgroup label="${E(group)}">`;
        }
        options += option(c.value, c.label, matched);
      }
      if (group) options += "</optgroup>";
      if (!supported) options += option(current, "Saved option unavailable", current);
      const picker = (n, color) =>
        `<label>${kind === "solid" ? "Color" : "Color " + n}<input type="color" aria-label="${E(name)} color ${n}" data-pattern="${i}" data-part="${n}" value="${E(color)}"></label>`;
      return `<label class="pattern"><span>${E(name)}</span><select data-pattern="${i}" aria-label="${E(name)} outdoor style">${options}</select></label>
      ${
        isColor && supported
          ? `<div class="swatches">${picker(1, color1)}
        ${kind === "rotate" ? `${picker(2, color2)}<label>Switch every<select aria-label="${E(name)} interval" data-pattern="${i}" data-part="3">${[5, 10, 15, 30, 60].map((n) => option(String(n), n + " min", speed)).join("")}</select></label>` : ""}
      </div>`
          : ""
      }`;
    };
    const details = [];
    if (offline) details.push("Light unavailable. Refresh when it’s online.");
    else {
      if (o.effects.length)
        details.push(
          `${o.effects.length} built-in effect${o.effects.length === 1 ? "" : "s"} available. Match by name applies an effect only when it matches a holiday.`,
        );
      else if (o.color)
        details.push(
          "Home Assistant can set one color at a time for the whole string. No built-in effects reported.",
        );
      if (o.sources.length) details.push("Use a device selector only if it controls patterns.");
      if (!o.dim) details.push("This light doesn’t report brightness control.");
      if (!o.effects.length && !o.sources.length && !o.color)
        details.push(o.dim ? "Only power and brightness will change." : "Only power will change.");
    }
    const controls = o.choices.length > 1 || Object.keys(this.draft.patterns).length;
    return `<details id="effects" open><summary>Outdoor colors &amp; patterns ${icon("arrow")}</summary>
      <div class="caps">${E(details.join(" "))}</div>
      ${controls ? control(first) + `<details id="more"><summary>Other holidays ${icon("arrow")}</summary>${names.slice(1).map(control).join("")}</details>` : ""}
      ${o.effect ? `<small class="row">Current effect · ${E(o.effect)}</small>` : ""}
    </details>`;
  }
  zone(z) {
    const indoor = z === "indoor",
      name = indoor ? "Indoors" : "Outdoors",
      d = this.data,
      o = d.outside,
      cfg = this.draft[z],
      plan = d.plans[z];
    const n = d.rooms.filter((r) => this.roomOn(r)).length;
    const info = indoor
      ? `${n} of ${d.rooms.length} WLED controllers selected`
      : o.name + " · " + stateLabel(o.state);
    const title = indoor ? "Indoor" : "Outdoor";
    const dim = indoor || o.dim;
    const timeInput = (key) =>
      `<input required type="time" data-path="${z}.${key}" aria-label="${title} ${key} time" value="${E(cfg[key])}">`;
    const id = "brightness-" + z;
    const test = d.tests[z],
      testTheme = this.testTheme(z);
    const running = plan.active;
    const owned = indoor
      ? d.rooms.filter((r) => d.owned.includes(r.light)).length
      : Number(d.owned.includes(o.id));
    const canTest = !running && (indoor ? n > 0 : !["unknown", "unavailable"].includes(o.state));
    const badge = test
      ? "Test running"
      : owned
        ? `${owned} scheduled · On`
        : running
          ? "In schedule"
          : !d.settings.enabled || !d.settings[z].enabled
            ? "Paused"
            : !plan.valid_window
              ? "Check times"
              : !plan.theme
                ? "No holiday"
                : plan.inside
                  ? "Waiting"
                  : d.time >= plan.until
                    ? "Done for today"
                    : `Starts ${clock(plan.start)}`;
    const startText = cfg.mode === "sunset" ? "Sunset offset" : "Start time";
    const showSaved = ["mode", "end", "offset", "start", "christmas_eve", "new_years_eve"].every(
      (k) => cfg[k] === d.settings[z][k],
    );
    const scheduleInfo = showSaved
      ? plan.valid_window
        ? `${clock(plan.start)} – ${clock(plan.end)}${plan.overnight ? " (+1 day)" : ""}`
        : "Check start and end times"
      : "Save to update times";
    return `<article class="${indoor ? "in" : "out"}">
      <div class="flex between zone-head">
        <div class="flex"><div class="symbol">${icon(indoor ? "home" : "outside")}</div><div><h2>${name}</h2><small title="${indoor ? "WLED" : E(o.id)}">${E(info)}</small></div></div>
        ${toggle(z + ".enabled", cfg.enabled, title + " schedule")}
      </div>
      <div class="row setting"><label class="caption" for="${id}">Brightness</label><output class="level" for="${id}">${dim ? cfg.brightness + "%" : "Unavailable"}</output></div>
      <div class="track ${dim ? "" : "dim-off"}">${icon("sun")}<input type="range" min="1" max="100" id="${id}" data-path="${z}.brightness" value="${cfg.brightness}" style="--val:${cfg.brightness}%" aria-label="${title} brightness" aria-valuetext="${cfg.brightness} percent" ${readOnly(!dim)}>${icon("sun")}</div>
      <div class="timers">
        <label class="caption">Turn on<select data-path="${z}.mode" aria-label="${title} start mode">${option("sunset", "Sunset", cfg.mode)}${option("clock", "Fixed time", cfg.mode)}</select></label>
        <label class="caption">Turn off${timeInput("end")}</label>
      </div>
      <div class="startOption"><label>${startText}
        ${cfg.mode === "sunset" ? `<input required type="number" data-path="${z}.offset" min="-120" max="120" step="1" value="${E(cfg.offset)}" aria-label="${title} sunset offset in minutes"> min` : timeInput("start")}</label>
        <small data-schedule="${z}">${E(scheduleInfo)}</small>
      </div>
      <details id="options-${z}"><summary>Schedule options ${icon("arrow")}</summary><div class="detail">
        <small>Negative offsets start before sunset. An earlier off time ends the next day.</small>
        ${checkbox(z + ".ordinary", cfg.ordinary, "Use Normal on non-holiday nights")}
        ${indoor ? "<small>Needs a WLED preset named Normal.</small>" : ""}
        ${checkbox(z + ".christmas_eve", cfg.christmas_eve, "Christmas Eve · Extend through 12:30 AM on Dec 25")}
        ${checkbox(z + ".new_years_eve", cfg.new_years_eve, "New Year’s Eve · Extend through 12:30 AM on Jan 1")}
        <small>A later scheduled off time still applies.</small>
      </div></details>
      ${indoor ? this.controllers() : this.effects()}
      <div class="test">
        <span class="badge ${test || owned ? "" : "idle"}">${E(badge)}</span>
        <button data-action="${test ? "cancel" : "test"}" data-zone="${z}" ${!test && !canTest ? "data-unavailable disabled" : ""} aria-label="${test ? "End" : "Start"} ${z} test">
        ${test ? "End test" : icon("play") + "Test " + E(testTheme) + " · 60s"}</button>
      </div>
    </article>`;
  }
  render() {
    const root = this.root,
      d = this.data,
      cfg = this.draft;
    const scroll = root.querySelector("#screen")?.scrollTop || 0;
    const opened = new Map(
      [...root.querySelectorAll("details[id]")].map((item) => [item.id, item.open]),
    );
    const focus = root.activeElement;
    const ref = focus?.dataset.path
      ? "[data-path='" + focus.dataset.path + "']"
      : focus?.dataset.room !== undefined && focus.dataset.field
        ? "[data-room='" + focus.dataset.room + "'][data-field='" + focus.dataset.field + "']"
        : focus?.dataset.pattern !== undefined
          ? "select[data-pattern='" + focus.dataset.pattern + "']"
          : null;
    const holiday = d.calendar_ok ? d.event : null;
    const next = d.calendar_ok ? d.next : null;
    const title =
      cfg.override || holiday?.name || (d.calendar_ok ? "Between holidays" : "Calendar offline");
    const dates = cfg.override
      ? "Manual theme for this evening"
      : holiday
        ? fmt(holiday.start) + (holiday.start === holiday.end ? "" : " – " + fmt(holiday.end))
        : d.calendar_ok
          ? "No holiday scheduled today"
          : "Check your calendar connection";
    const when = fmt(d.today, { weekday: "long", month: "long", day: "numeric" });
    const notes = [];
    if (!d.calendar_ok) notes.push(`Check ${d.calendar}. The calendar could not be read.`);

    if (!d.plans.indoor.valid_window || !d.plans.outdoor.valid_window)
      notes.push("Choose a start and end time between 1 minute and 18 hours apart.");
    for (const [id, t] of Object.entries(d.messages)) {
      const label = d.rooms.find((r) => r.light === id)?.name || (d.outside.id === id ? "Outdoors" : id);
      notes.push(label + " · " + t);
    }
    root.innerHTML = `<style>${css}${extraCSS}
      .swatches{display:flex;align-items:center;justify-content:flex-end;gap:14px;flex-wrap:wrap;padding:6px 0 2px}
      .swatches label{display:flex;gap:7px;align-items:center;color:var(--muted);font-size:13px}
      .swatches input[type=color]{height:36px;width:43px;padding:3px;border-radius:9px;border:1px solid #bbcfc6;cursor:pointer}
      .swatches input[type=color]::-webkit-color-swatch-wrapper{padding:0}.swatches input[type=color]::-webkit-color-swatch{border:1px solid #0001;border-radius:6px}
      .swatches select{height:36px;width:88px;font-size:14px;padding:4px 6px}
      @media(max-width:980px){.swatches{justify-content:flex-start;gap:9px}}
      @media(max-width:735px){.swatches select{font-size:16px;width:96px}}
      @media(max-width:365px){header .master .label{display:none}}
      .art{mask-image:linear-gradient(to right,transparent 0%,#000 13%)}
      .pattern select{width:64%}.pattern span{max-width:35%}
      @media(max-width:570px){.pattern{flex-wrap:wrap;gap:5px}.pattern select{width:100%}.pattern span{max-width:100%;font-weight:500}}
    </style>
    <div id="screen"><main>
      <header><div class="flex"><button class="iconbtn" data-action="menu" title="Menu" aria-label="Main menu">${icon("menu")}</button><h1>Holiday lighting</h1></div>
      <div class="actions"><button class="iconbtn" data-action="refresh" title="Refresh calendar and devices" aria-label="Refresh">${icon("refresh")}</button>
      <div class="master"><span class="label">Schedules</span>${toggle("enabled", cfg.enabled, "Enable all schedules")}</div></div></header>
      <section class="hero"><div class="intro">
        <div class="kicker">${icon("cal")} ${E(when)}</div><h2>${E(title)}</h2><p>${E(dates)}</p>
        <div class="next">${next ? `Up next ${icon("arrow")} <b>${E(next.name)}</b><span class="sep">·</span> ${E(fmt(next.start))}` : d.calendar_ok ? "No upcoming holidays" : ""}</div></div>
        ${illustration(title)}
      </section>
      <section class="theme">
        <div class="flex"><b>Tonight’s theme</b>
          <select data-path="override" aria-label="Tonight’s theme">${option("", "Use calendar", cfg.override)}${d.themes.map((k) => option(k, k, cfg.override)).join("")}</select>
        </div>
        <small>${cfg.override ? "Returns to the calendar after tonight." : "The calendar sets the theme for both zones."}</small>
        <span class="badge ${cfg.override || !d.calendar_ok ? "idle" : ""}">${cfg.override ? "Override" : d.calendar_ok ? "Calendar connected" : "Offline"}</span>
      </section>
      ${!d.settings.enabled && cfg.enabled ? '<div class="notice">Disable the previous WLED holiday automation before saving. Any active schedule will start immediately.</div>' : ""}
      <div class="zones">${this.zone("indoor")}${this.zone("outdoor")}</div>
      <p class="meta">Tests use saved settings and only start lights that are off. They stop after 60 seconds. Times follow Home Assistant’s local clock.</p>
      ${notes.length ? `<div class="notice" role="status">${notes.map((t) => `<p>${E(t)}</p>`).join("")}</div>` : ""}
      <div class="meta">${E(d.calendar)} &nbsp; · &nbsp; ${E(d.outside.id)}</div>
    </main>
    <footer><div><div class="minor"><div id="feedback" role="status"></div><div class="panel-version">${PANEL_VERSION}</div></div><div class="actions">
      <button data-action="discard" hidden>Discard</button><button class="save" data-action="save">${icon("check")} Save changes</button>
    </div></div></footer></div>`;
    for (const det of root.querySelectorAll("details[id]"))
      if (opened.has(det.id)) det.open = opened.get(det.id);
    if (ref) root.querySelector(ref)?.focus({ preventScroll: true });
    root.querySelector("#screen").scrollTop = scroll;
    this.feedback();
    this.buttons();
  }
}
if (!customElements.get("holiday-lighting-panel"))
  customElements.define("holiday-lighting-panel", HolidayLightingPanel);
