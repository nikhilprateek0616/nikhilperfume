// Edit this list to change perfumes, prices and notes.
const PERFUMES = [
  { id:1, name:"Cherry Static",   family:"Sweet",  mood:"Bold",    price:1499, color:"#ff4f7b", notes:"Black cherry, rose, vanilla" },
  { id:2, name:"Iris After Dark", family:"Floral", mood:"Dreamy",  price:1699, color:"#9b7bff", notes:"Iris, violet, white musk" },
  { id:3, name:"Salt Signal",     family:"Fresh",  mood:"Chill",   price:1299, color:"#3fd6c6", notes:"Sea salt, bergamot, driftwood" },
  { id:4, name:"Amber Overtime",  family:"Woody",  mood:"Magnetic",price:1899, color:"#ff9a3c", notes:"Amber, oud, sandalwood" },
  { id:5, name:"Peach Receipt",   family:"Sweet",  mood:"Playful", price:1399, color:"#ff8f70", notes:"Peach, caramel, tonka" },
  { id:6, name:"Soft Launch",     family:"Floral", mood:"Tender",  price:1599, color:"#f58bd8", notes:"Peony, pear, cashmere" },
  { id:7, name:"Green Flag",      family:"Fresh",  mood:"Bright",  price:1199, color:"#8fd66a", notes:"Lime, mint, green tea" },
  { id:8, name:"Night Shift",     family:"Woody",  mood:"Quiet",   price:1999, color:"#5f86ff", notes:"Leather, cedar, smoke" }
];

const $ = s => document.querySelector(s);
const money = n => "₹" + n.toLocaleString("en-IN");
const byId = id => PERFUMES.find(p => p.id === id);

// Browser storage, with a fallback if it is blocked
const memory = {};
const store = {
  get(key, fallback){
    try { const v = localStorage.getItem("pp_" + key); return v ? JSON.parse(v) : fallback; }
    catch { return memory[key] ?? fallback; }
  },
  set(key, value){
    memory[key] = value;
    try { localStorage.setItem("pp_" + key, JSON.stringify(value)); } catch {}
  }
};

let session = store.get("session", null);   // logged-in email
let bag = store.get("bag", []);             // perfume ids
let currentMood = PERFUMES[0];
let currentTab = "overview";

const users = () => store.get("users", {});
const me = () => session ? users()[session] : null;
function updateMe(changes){
  const all = users();
  all[session] = { ...all[session], ...changes };
  store.set("users", all);
}

// Small helper for building elements safely
function el(tag, props = {}, ...children){
  const node = Object.assign(document.createElement(tag), props);
  node.append(...children);
  return node;
}

let toastTimer;
function toast(msg){
  const t = $("#toast");
  t.textContent = msg;
  t.classList.add("show");
  clearTimeout(toastTimer);
  toastTimer = setTimeout(() => t.classList.remove("show"), 2200);
}

/* ---------- Hero mood switcher ---------- */
function setMood(p){
  currentMood = p;
  document.documentElement.style.setProperty("--mood", p.color);
  $("#moodName").textContent = p.name;
  $("#labelName").textContent = p.name;
  $("#moodNotes").textContent = `${p.notes}. 50 ml, ${money(p.price)}`;
  document.querySelectorAll("#moods button").forEach(b =>
    b.setAttribute("aria-pressed", b.textContent === p.mood));
}
PERFUMES.slice(0, 4).forEach(p =>
  $("#moods").append(el("button", { type:"button", textContent:p.mood, onclick:() => setMood(p) })));
$("#moodAdd").onclick = () => addToBag(currentMood.id);

/* ---------- Collection ---------- */
let filter = "All";
["All","Sweet","Floral","Fresh","Woody"].forEach(f =>
  $("#filters").append(el("button", { type:"button", textContent:f, onclick:() => { filter = f; renderGrid(); } })));

function miniBottle(){
  const b = el("div", { className:"bottle" });
  b.innerHTML = '<span class="cap"></span><span class="neck"></span><span class="glass"><span class="liquid"></span><span class="label">P</span></span>';
  return b;
}

function renderGrid(){
  document.querySelectorAll("#filters button").forEach(b =>
    b.setAttribute("aria-pressed", b.textContent === filter));
  const saved = me()?.saved ?? [];
  $("#grid").replaceChildren(...PERFUMES
    .filter(p => filter === "All" || p.family === filter)
    .map(p => {
      const save = el("button", { className:"save", type:"button",
        textContent: saved.includes(p.id) ? "Saved ♥" : "Save ♡",
        onclick:() => toggleSave(p.id) });
      save.setAttribute("aria-pressed", saved.includes(p.id));
      const card = el("article", { className:"card" },
        el("div", { className:"shelf" }, miniBottle()),
        el("h3", { textContent:p.name }),
        el("p", { textContent:`${p.family}: ${p.notes}` }),
        el("div", { className:"row" }, el("span", { className:"price", textContent:money(p.price) }), save),
        el("button", { className:"btn", type:"button", textContent:"Add to bag", onclick:() => addToBag(p.id) }));
      card.style.setProperty("--c", p.color);
      return card;
    }));
}

function toggleSave(id){
  if(!me()){ toast("Log in to save perfumes"); openAuth(); return; }
  const saved = me().saved;
  updateMe({ saved: saved.includes(id) ? saved.filter(x => x !== id) : [...saved, id] });
  renderGrid();
  if(!$("#dashboard").hidden) renderPanel();
}

/* ---------- Scent finder ---------- */
$("#quiz").onsubmit = e => {
  e.preventDefault();
  const answers = [...new FormData(e.target).values()];
  const score = f => answers.filter(a => a === f).length;
  const family = [...answers].sort((a, b) => score(b) - score(a))[0];
  const match = PERFUMES.find(p => p.family === family);
  $("#quizResult").textContent = `Your match is ${match.name}: ${match.notes.toLowerCase()}.`;
  if(me()) updateMe({ profile: family });
};

/* ---------- Bag ---------- */
function addToBag(id){
  bag.push(id);
  saveBag();
  toast(`${byId(id).name} added to bag`);
}
function saveBag(){
  store.set("bag", bag);
  $("#bagCount").textContent = bag.length;
}
function renderBag(){
  $("#bagList").replaceChildren(...bag.map((id, i) =>
    el("li", {},
      el("span", { textContent:`${byId(id).name}, ${money(byId(id).price)}` }),
      el("button", { type:"button", textContent:"Remove", onclick:() => { bag.splice(i, 1); saveBag(); renderBag(); } }))));
  const total = bag.reduce((sum, id) => sum + byId(id).price, 0);
  $("#bagTotal").textContent = bag.length ? `Total: ${money(total)}` : "Your bag is empty. Add a perfume to start.";
  $("#checkoutBtn").hidden = !bag.length;
}
$("#bagBtn").onclick = () => { renderBag(); $("#bagDialog").showModal(); };
$("#checkoutBtn").onclick = () => {
  if(!me()){ $("#bagDialog").close(); toast("Log in to place your order"); openAuth(); return; }
  const order = {
    ref: "PP" + Date.now().toString().slice(-6),
    date: new Date().toLocaleDateString("en-IN"),
    total: bag.reduce((sum, id) => sum + byId(id).price, 0),
    items: bag.map(id => byId(id).name)
  };
  updateMe({ orders: [order, ...me().orders] });
  bag = []; saveBag();
  $("#bagDialog").close();
  currentTab = "orders";
  location.hash = "dashboard";
  route();
  toast("Demo order placed");
};

/* ---------- Login and sign up (demo only) ---------- */
let signup = false;
function setAuthMode(isSignup){
  signup = isSignup;
  $("#authTitle").textContent = $("#authSubmit").textContent = signup ? "Create account" : "Log in";
  $("#nameField").hidden = !signup;
  $("#switchAuth").textContent = signup ? "Have an account? Log in" : "New here? Create an account";
  $("#authError").textContent = "";
}
function openAuth(){
  $("#authForm").reset();
  setAuthMode(false);
  $("#authDialog").showModal();
}
async function hash(text){
  if(!window.crypto?.subtle) return btoa(unescape(encodeURIComponent(text)));
  const buf = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(text));
  return [...new Uint8Array(buf)].map(b => b.toString(16).padStart(2, "0")).join("");
}
$("#switchAuth").onclick = () => setAuthMode(!signup);
$("#authForm").onsubmit = async e => {
  e.preventDefault();
  const f = e.target.elements;
  const name = f.namedItem("name").value.trim();
  const email = f.namedItem("email").value.trim().toLowerCase();
  const password = f.namedItem("password").value;
  const fail = msg => $("#authError").textContent = msg;

  if(!/^\S+@\S+\.\S+$/.test(email)) return fail("Enter a valid email address.");
  if(password.length < 6) return fail("Use at least 6 characters for the password.");

  const all = users();
  const pass = await hash(password);
  if(signup){
    if(!name) return fail("Enter your name.");
    if(all[email]) return fail("This email already has an account. Log in instead.");
    all[email] = { name, pass, saved:[], orders:[], profile:"" };
    store.set("users", all);
  } else if(!all[email] || all[email].pass !== pass){
    return fail("Email or password is wrong. New here? Create an account.");
  }
  session = email;
  store.set("session", session);
  $("#authDialog").close();
  currentTab = "overview";
  location.hash = "dashboard";
  route();
};
$("#logoutBtn").onclick = () => {
  session = null;
  store.set("session", null);
  location.hash = "home";
  route();
  toast("Logged out");
};

/* ---------- Dashboard ---------- */
function renderPanel(){
  const u = me();
  if(!u) return;
  $("#dashHello").textContent = `Hi, ${u.name}`;
  $("#dashEmail").textContent = session;
  document.querySelectorAll("[data-tab]").forEach(b =>
    b.toggleAttribute("aria-current", false));
  $(`[data-tab=${currentTab}]`).setAttribute("aria-current", "page");

  const list = (rows, empty) => rows.length
    ? el("ul", { className:"list" }, ...rows.map(([a, b]) =>
        el("li", {}, el("span", { textContent:a }), el("span", { textContent:b }))))
    : el("p", { textContent:empty });
  const orderRows = u.orders.map(o => [`${o.ref} on ${o.date}: ${o.items.join(", ")}`, money(o.total)]);
  const stat = (value, label) => el("div", { className:"stat" }, el("strong", { textContent:value }), label);
  const panel = $("#panel");

  if(currentTab === "overview"){
    const spent = u.orders.reduce((s, o) => s + o.total, 0);
    panel.replaceChildren(
      el("h2", { textContent:"Overview" }),
      el("div", { className:"stats" },
        stat(u.orders.length, "Orders"),
        stat(u.saved.length, "Saved perfumes"),
        stat(Math.floor(spent / 100), "Reward points"),
        stat(u.profile || "Not set", "Scent family")),
      el("h3", { textContent:"Latest orders" }),
      list(orderRows.slice(0, 3), "No orders yet. Add a perfume to your bag to place your first one."));
  } else if(currentTab === "orders"){
    panel.replaceChildren(el("h2", { textContent:"My orders" }),
      list(orderRows, "No orders yet. Add a perfume to your bag to place your first one."));
  } else if(currentTab === "saved"){
    panel.replaceChildren(el("h2", { textContent:"Saved perfumes" }),
      list(u.saved.map(id => [byId(id).name, money(byId(id).price)]), "Nothing saved yet. Tap “Save” on any perfume."));
  } else {
    const input = el("input", { value:u.name, required:true, maxLength:40 });
    const form = el("form", {}, el("label", {}, "Your name", input),
      el("button", { className:"btn", textContent:"Save name" }));
    form.onsubmit = e => {
      e.preventDefault();
      if(!input.value.trim()) return toast("Enter your name");
      updateMe({ name: input.value.trim() });
      renderPanel();
      toast("Name saved");
    };
    panel.replaceChildren(el("h2", { textContent:"Profile" }), form);
  }
}
document.querySelectorAll("[data-tab]").forEach(b =>
  b.onclick = () => { currentTab = b.dataset.tab; renderPanel(); });

/* ---------- Navigation ---------- */
function route(){
  const showDash = location.hash === "#dashboard" && !!me();
  $("#dashboard").hidden = !showDash;
  $("#site").hidden = showDash;
  $("#accountBtn").textContent = me() ? "Dashboard" : "Log in";
  renderGrid();
  if(showDash){ renderPanel(); window.scrollTo(0, 0); }
  else if(location.hash.length > 1) document.getElementById(location.hash.slice(1))?.scrollIntoView();
}
window.addEventListener("hashchange", route);
$("#accountBtn").onclick = () => {
  if(!me()) return openAuth();
  location.hash = "dashboard";
};
$("#menuBtn").onclick = () => {
  const open = $("#links").classList.toggle("open");
  $("#menuBtn").setAttribute("aria-expanded", open);
};
$("#links").addEventListener("click", () => {
  $("#links").classList.remove("open");
  $("#menuBtn").setAttribute("aria-expanded", false);
});
document.querySelectorAll("[data-close]").forEach(b => b.onclick = () => b.closest("dialog").close());

$("#year").textContent = new Date().getFullYear();
saveBag();
setMood(currentMood);
route();
