# Test board page

The page [`test-board.md`](test-board.md) § Steps 1 publishes once. Open this file only to copy the page below into `<scratchpad>/test-board/index.html`; a shell copy keeps it out of context (`awk '/^```html/{f=1;next}/^```$/{f=0}f' <this file> > index.html`). Copy as-is; the page fills itself from the database and carries the `TBPick` script it injects into visual questions.

```html
<title>Test board</title>
<style>
:root{--bg:#f7f7f5;--card:#fff;--text:#1d1d1b;--muted:#6b6b66;--line:#e3e2dc;--ok:#1f7a3f;--fail:#b3261e;--accent:#2f5fd0;--chip:#efeee9}
@media (prefers-color-scheme:dark){:root:not([data-theme="light"]){--bg:#161614;--card:#1f1f1c;--text:#ecebe6;--muted:#a3a29c;--line:#34332f;--ok:#5cc184;--fail:#f08a82;--accent:#8aa9ff;--chip:#2a2a26}}
:root[data-theme="dark"]{--bg:#161614;--card:#1f1f1c;--text:#ecebe6;--muted:#a3a29c;--line:#34332f;--ok:#5cc184;--fail:#f08a82;--accent:#8aa9ff;--chip:#2a2a26}
body{margin:0;background:var(--bg);color:var(--text);font:15px/1.45 system-ui,-apple-system,"Segoe UI",sans-serif}
main{max-width:760px;margin:0 auto;padding:20px 16px 48px}
h1{font-size:22px;margin:0 0 4px}h2{font-size:17px;margin:0}
.sub,.muted{color:var(--muted);font-size:13px}
.card{background:var(--card);border:1px solid var(--line);border-radius:12px;padding:16px;margin:16px 0}
.row{display:flex;gap:8px;flex-wrap:wrap;align-items:center;margin:6px 0}
.chip{background:var(--chip);border-radius:99px;padding:2px 10px;font-size:12px}
a{color:var(--accent)}
ol{padding-left:20px;margin:12px 0}li{margin:0 0 12px}
.see{color:var(--muted)}
button{font:inherit;border:1px solid var(--line);background:var(--card);color:var(--text);border-radius:8px;padding:6px 12px;min-height:40px;cursor:pointer}
button:disabled{opacity:.5;cursor:default}
button[aria-pressed="true"].ok{border-color:var(--ok);color:var(--ok)}
button[aria-pressed="true"].fail{border-color:var(--fail);color:var(--fail)}
button.primary{background:var(--accent);border-color:var(--accent);color:var(--bg)}
textarea,input{font:inherit;width:100%;box-sizing:border-box;border:1px solid var(--line);border-radius:8px;padding:6px 8px;background:var(--bg);color:var(--text)}
.msgs p{margin:6px 0}.msgs b{font-weight:600}
details{margin-top:24px}
.banner{background:var(--chip);border-radius:8px;padding:8px 12px;margin:12px 0}
.visual{display:block;width:100%;height:480px;border:1px solid var(--line);border-radius:10px;background:var(--bg);margin:8px 0}
select{font:inherit;min-height:40px;border:1px solid var(--line);border-radius:8px;background:var(--bg);color:var(--text)}
</style>
<main>
  <h1>Test board</h1>
  <div class="sub" id="sub">Loading…</div>
  <div id="banner"></div>
  <div id="summary"></div>
  <div id="cards"></div>
  <details id="done"><summary>Done</summary><ul id="doneList"></ul></details>
</main>
<script type="text/plain" id="pick">
// TBPick: injected into every visual question page. The page calls
// TBPick.button(el, () => ({ choice: { key: "value", ... }, answer: "one-line summary" })); first tap arms, second sends.
(() => {
  const up = (m) => parent.postMessage(Object.assign({ tb: 1 }, m), "*");
  const size = () => up({ type: "size", h: Math.ceil(document.body.getBoundingClientRect().height) });
  const all = [];
  let armed = null, sent = false;
  const show = (b, state, text) => { b.el.dataset.state = state; b.el.textContent = text || b.label; };
  const reset = () => { armed = null; all.forEach((b) => { b.el.disabled = false; show(b, ""); }); };
  addEventListener("message", (e) => {
    const m = e.data;
    if (e.source !== parent || !m || m.tb !== 1) return;
    if (m.type === "sent") { sent = true; if (armed) show(armed, "sent", "Sent"); }
    if (m.type === "error") reset();
  });
  addEventListener("load", () => { up({ type: "ready" }); size(); new ResizeObserver(size).observe(document.body); });
  window.TBPick = {
    button(el, get) {
      const b = { el, label: el.textContent };
      all.push(b);
      el.addEventListener("click", () => {
        if (sent) return;
        if (armed !== b) { reset(); armed = b; show(b, "armed", "Tap again to send"); return; }
        all.forEach((x) => (x.el.disabled = true));
        show(b, "sending", "Sending…");
        up(Object.assign({ type: "pick" }, get()));
      });
    },
    disarm: () => { if (!sent) reset(); },
  };
})();
</script>
<script>
(() => {
  let db = null, comments = null, cards = [], entries = [], summary = null, loaded = false, saving = false;
  const armed = {}, visuals = {};
  const $ = (id) => document.getElementById(id);
  const el = (tag, props = {}, kids = []) => { const n = Object.assign(document.createElement(tag), props); kids.forEach((k) => n.append(k)); return n; };
  const store = { get(k, d) { try { const v = localStorage.getItem(k); return v ? JSON.parse(v) : d; } catch { return d; } }, set(k, v) { try { localStorage.setItem(k, JSON.stringify(v)); } catch {} } };
  const PENDING = "tb-pending";
  const tickKey = (c) => "tb-ticks:" + c.lap + "#" + c.round;
  const banner = (t) => $("banner").replaceChildren(t ? el("div", { className: "banner", textContent: t }) : "");
  const chatHint = (p) => "Type it in chat instead (for example: pass " + p.lap + ").";

  async function sendPending(retried) {
    if (saving) return;
    const known = new Set(entries.map((e) => e.id));
    const pending = store.get(PENDING, []).filter((p) => !known.has(p.id));
    store.set(PENDING, pending);
    if (!pending.length) return;
    if (!db) { banner(loaded ? "Saving isn't available in this view. " + chatHint(pending[0]) : "Connecting… your answer is kept and sent in a moment."); return; }
    saving = true; render();
    try {
      for (const p of pending) await db.collection("entries").doc(p.id).set(p);
      store.set(PENDING, store.get(PENDING, []).filter((p) => !pending.some((q) => q.id === p.id)));
      banner("Sent. The agent picks it up on its next turn.");
    } catch (e) {
      const code = e && e.code;
      if (code === "unavailable" && !retried) { saving = false; setTimeout(() => sendPending(true), 1500 + Math.random() * 1000); return; }
      banner(code === "quota_exceeded" ? "The board is full. " + chatHint(pending[0]) : "Couldn't send. " + chatHint(pending[0]));
    }
    saving = false; render();
  }

  function ring(entry, sec) {
    if (!comments) return;
    const what = entry.kind === "verdict" ? entry.verdict.toUpperCase() : entry.kind === "answer" ? "ANSWER (" + entry.answer + (entry.choice ? " " + JSON.stringify(entry.choice) : "") + ")" : "MESSAGE";
    const card = cards.find((c) => c.lap === entry.lap) || {};
    const text = "Test board · " + what + " · lap " + entry.lap + " · " + (card.title || "") + " (round " + entry.round + ", id " + entry.id + ")" + (entry.text ? ": " + entry.text : "");
    comments.anchorFor(sec).then((anchor) => comments.sendToClaude({ anchor, text })).catch(() => {});
  }
  function queue(entry, sec) { const e = Object.assign({ id: "e-" + Date.now() + "-" + Math.random().toString(36).slice(2, 6), at: new Date().toISOString() }, entry); const p = store.get(PENDING, []); p.push(e); store.set(PENDING, p); ring(e, sec); sendPending(); }

  function stepItem(card, i, ticks) {
    const t = ticks[i] || (ticks[i] = { result: null, note: "" });
    const persist = () => store.set(tickKey(card), ticks);
    const mark = (val, label, cls) => el("button", { className: cls, textContent: label, ariaPressed: String(t.result === val), onclick: () => { t.result = t.result === val ? null : val; persist(); render(); } });
    const s = card.steps[i];
    return el("li", {}, [el("div", { textContent: s.try }), el("div", { className: "see", textContent: "You should see: " + s.see }), el("div", { className: "row" }, [mark("ok", "✓ Works", "ok"), mark("fail", "✗ Not right", "fail")]), el("input", { placeholder: "Note (optional)", value: t.note, oninput: (e) => { t.note = e.target.value; persist(); } })]);
  }

  function verdictRow(card, ticks, noteBox, sec) {
    const k = card.lap + "#" + card.round;
    const send = (v) => { const text = noteBox.value.trim(); if (v !== "pass" && !text && !ticks.some((t) => t && t.result === "fail")) { banner("Say what should change: mark a step ✗ or write a note."); noteBox.focus(); return; } armed[k] = null; queue({ lap: card.lap, round: card.round, kind: "verdict", verdict: v, text, results: ticks }, sec); };
    const btn = (v, label, cls) => el("button", { className: cls, disabled: saving, textContent: armed[k] === v ? "Tap again to " + { pass: "merge", change: "send", drop: "close the PR" }[v] : label, onclick: () => { if (armed[k] === v) send(v); else { armed[k] = v; render(); } } });
    return el("div", { className: "row" }, [btn("pass", "Pass", "primary"), btn("change", "Change", ""), btn("drop", "Drop", "")]);
  }

  function answerRow(card, noteBox, sec) {
    const k = card.lap + "#" + card.round;
    return el("div", { className: "row" }, (card.options || []).map((o, i) => el("button", { className: i === 0 ? "primary" : "", disabled: saving, title: o.description || "", textContent: armed[k] === o.label ? "Tap again: " + o.label : o.label, onclick: () => { if (armed[k] === o.label) { armed[k] = null; queue({ lap: card.lap, round: card.round, kind: "answer", answer: o.label, text: noteBox.value.trim() }, sec); } else { armed[k] = o.label; render(); } } })));
  }

  const validChoice = (card, ch) => !!ch && typeof ch === "object" && Object.keys(ch).length === (card.choices || []).length && (card.choices || []).every((c) => (c.values || []).includes(ch[c.key]));
  function pick(card, choice, answer, noteBox, sec) {
    if (!validChoice(card, choice)) return "That pick doesn't match this question's choices. Send a message on the card instead.";
    queue({ lap: card.lap, round: card.round, kind: "answer", answer: String(answer || Object.values(choice).join(", ")).slice(0, 200), choice, text: noteBox.value.trim() }, sec);
    return "";
  }
  function fallbackRow(card, noteBox, sec) {
    const k = card.lap + "#" + card.round + "#fallback";
    const sels = (card.choices || []).map((c) => el("select", { ariaLabel: c.key }, (c.values || []).map((v) => el("option", { value: v, textContent: c.key + ": " + v }))));
    const send = el("button", { className: "primary", textContent: "Send pick", onclick: () => { if (!armed[k]) { armed[k] = 1; send.textContent = "Tap again to send"; return; } armed[k] = 0; const choice = {}; (card.choices || []).forEach((c, i) => (choice[c.key] = sels[i].value)); const err = pick(card, choice, "", noteBox, sec); if (err) banner(err); } });
    return el("div", {}, [el("p", { className: "muted", textContent: "The visual didn't load here. Pick by name:" }), el("div", { className: "row" }, [...sels, send])]);
  }
  function visualCard(card) {
    const key = card.lap + "#" + card.round;
    if (visuals[key]) { visuals[key].card = card; return visuals[key]; }
    const sec = el("section", { className: "card" }), head = el("div"), tail = el("div"), noteBox = el("textarea", { rows: 2, placeholder: "Note (optional)" });
    const frame = el("iframe", { className: "visual", title: card.title });
    frame.setAttribute("sandbox", "allow-scripts");
    const inject = "<script>" + $("pick").textContent + "<\/script>";
    const html = String(card.visual || "");
    frame.srcdoc = /<head[^>]*>/i.test(html) ? html.replace(/<head[^>]*>/i, (m) => m + inject) : inject + html;
    const fallback = el("div", { hidden: true });
    const v = { sec, head, tail, frame, fallback, noteBox, card, ready: false };
    setTimeout(() => { if (!v.ready) { frame.hidden = true; fallback.replaceChildren(fallbackRow(v.card, noteBox, sec)); fallback.hidden = false; } }, 10000);
    sec.append(head, frame, fallback, noteBox, tail);
    return (visuals[key] = v);
  }
  addEventListener("message", (e) => {
    const v = Object.values(visuals).find((x) => x.frame.contentWindow === e.source);
    const m = e.data;
    if (!v || !m || m.tb !== 1) return;
    if (m.type === "ready") v.ready = true;
    else if (m.type === "size") v.frame.style.height = Math.min(Math.max(Number(m.h) || 0, 200), 1600) + "px";
    else if (m.type === "pick") { const err = pick(v.card, m.choice, m.answer, v.noteBox, v.sec); e.source.postMessage(err ? { tb: 1, type: "error" } : { tb: 1, type: "sent" }, "*"); if (err) banner(err); }
  });

  function cardNode(card) {
    const handled = new Set(card.handled || []);
    const mine = entries.concat(store.get(PENDING, [])).filter((e, i, a) => e.lap === card.lap && a.findIndex((x) => x.id === e.id) === i);
    const waiting = mine.some((e) => !handled.has(e.id) && (e.kind === "message" || e.round === card.round));
    const isQuestion = card.kind === "question";
    const label = waiting ? "Waiting for the agent" : isQuestion ? "Needs your answer" : { ready: "Ready to test", changing: "Change in progress", merging: "Merging" }[card.state] || card.state;
    const v = isQuestion && card.visual ? visualCard(card) : null;
    const sec = v ? v.sec : el("section", { className: "card" });
    const open = card.state === "ready" && !waiting;
    const kids = [el("div", { className: "row" }, [el("h2", { textContent: card.title }), el("span", { className: "chip", textContent: label })])];
    if (isQuestion) {
      kids.push(el("p", { textContent: card.question }));
      if (v) v.frame.style.display = v.noteBox.style.display = v.fallback.style.display = open ? "" : "none";
      else if (open) {
        kids.push(el("ul", {}, (card.options || []).map((o) => el("li", {}, [el("b", { textContent: o.label }), o.description ? " — " + o.description : ""]))));
        const noteBox = el("textarea", { rows: 2, placeholder: "Note (optional)" });
        kids.push(noteBox, answerRow(card, noteBox, sec));
      }
    } else {
      const link = (href, text) => /^https:\/\//.test(href || "") ? el("a", { href, target: "_blank", rel: "noopener", textContent: text }) : "";
      kids.push(el("div", { className: "row" }, [link(card.preview, "Open preview"), link(card.pr, "PR")]));
      if (open) {
        const ticks = store.get(tickKey(card), []);
        kids.push(el("ol", {}, (card.steps || []).map((_, i) => stepItem(card, i, ticks))));
        if (card.uncovered) kids.push(el("p", { className: "muted", textContent: "Checks couldn't cover: " + card.uncovered }));
        if (card.picked) kids.push(el("p", { className: "muted", textContent: "I picked: " + card.picked }));
        const noteBox = el("textarea", { rows: 2, placeholder: "What should change? (needed for Change or Drop)" });
        kids.push(noteBox, verdictRow(card, ticks, noteBox, sec));
      }
    }
    const thread = mine.map((e) => ({ at: e.at, who: "You", text: e.kind === "verdict" ? e.verdict.toUpperCase() + (e.text ? ": " + e.text : "") : e.kind === "answer" ? "ANSWER: " + e.answer + (e.text ? " — " + e.text : "") : e.text })).concat((card.replies || []).map((r) => ({ at: r.at, who: "Agent", text: r.text }))).sort((a, b) => String(a.at).localeCompare(String(b.at)));
    kids.push(el("div", { className: "msgs" }, thread.map((m) => el("p", {}, [el("b", { textContent: m.who + ": " }), String(m.text || "")]))));
    const ask = el("input", { placeholder: "Message the agent about this card" });
    kids.push(el("div", { className: "row" }, [ask, el("button", { textContent: "Send", disabled: saving, onclick: () => { const t = ask.value.trim(); if (t) queue({ lap: card.lap, round: card.round, kind: "message", text: t }, sec); } })]));
    if (v) { const at = kids.length - 2; v.head.replaceChildren(...kids.slice(0, at)); v.tail.replaceChildren(...kids.slice(at)); }
    else sec.append(...kids);
    return sec;
  }

  function summaryNode(sm) {
    const list = (head, items) => items.length ? [el("h3", { textContent: head + " (" + items.length + ")" }), el("ul", {}, items)] : [];
    const merged = (sm.merged || []).map((m) => el("li", {}, [/^https:\/\//.test(m.pr || "") ? el("a", { href: m.pr, target: "_blank", rel: "noopener", textContent: m.title }) : String(m.title || ""), m.watch ? " · watch for: " + m.watch : ""]));
    return el("section", { className: "card" }, [el("h2", { textContent: "Run finished" + (sm.run ? " · " + sm.run : "") }), el("p", { className: "muted", textContent: (sm.built || 0) + " laps built" + (sm.at ? " · " + new Date(sm.at).toLocaleString() : "") }), ...list("To test", (sm.toTest || []).map((t) => el("li", { textContent: t }))), ...list("Questions for you", (sm.questions || []).map((t) => el("li", { textContent: t }))), ...list("Merged without a test", merged)]);
  }

  function render() {
    const live = cards.filter((c) => c.state !== "done").sort((a, b) => (a.state === "ready" ? 0 : 1) - (b.state === "ready" ? 0 : 1) || String(b.at || "").localeCompare(String(a.at || "")));
    const done = cards.filter((c) => c.state === "done").sort((a, b) => String(b.at || "").localeCompare(String(a.at || "")));
    if (loaded) $("sub").textContent = live.length ? live.length + " on the board" : "Nothing to test right now.";
    $("summary").replaceChildren(summary ? summaryNode(summary) : "");
    const box = $("cards"), nodes = live.map(cardNode);
    nodes.forEach((n, i) => { const cur = box.children[i]; if (cur !== n) cur ? box.replaceChild(n, cur) : box.append(n); });
    while (box.children.length > nodes.length) box.lastElementChild.remove();
    $("doneList").replaceChildren(...done.map((d) => el("li", {}, [/^https:\/\//.test(d.pr || "") ? el("a", { href: d.pr, target: "_blank", rel: "noopener", textContent: d.title }) : String(d.title || ""), " · " + (d.outcome || "done") + (d.watch ? " · watch for: " + d.watch : "")])));
    $("done").hidden = !done.length;
  }

  async function boot() {
    render();
    try { db = window.claude && (await window.claude.use("db")); } catch { db = null; }
    try { const c = window.claude && (await window.claude.use("comments")); if (c && (await c.canSendToClaude()) === "available") comments = c; } catch { comments = null; }
    if (!db) { loaded = true; $("sub").textContent = "The board can't load in this view. Open it in the Claude app, or ask in chat."; return; }
    const slow = setTimeout(() => { if (!loaded) $("sub").textContent = "The board can't be reached yet. It keeps trying."; }, 10000);
    const fail = () => { banner("The board lost its connection. Reload the page."); };
    const first = () => { if (!loaded) { loaded = true; clearTimeout(slow); } };
    db.collection("cards").onSnapshot((s) => { cards = s.docs.map((d) => d.data()).filter((c) => c && c.lap); if (!s.metadata.fromCache) first(); render(); sendPending(); }, fail);
    db.collection("entries").onSnapshot((s) => { entries = s.docs.map((d) => d.data()); render(); sendPending(); }, fail);
    db.doc("board/summary").onSnapshot((d) => { summary = d.exists ? d.data() : null; render(); }, fail);
  }
  boot();
})();
</script>
```
