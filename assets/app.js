/*
  Leading the Startup: case study site.
  You should not need to edit this file to add a case. See README.md.
  Cases live in cases/*.js and are listed in cases/manifest.js.
*/
{
  const SITE = Object.assign({ title: "Case studies", tagline: "", intro: "", course: "", team: [], reflexes: [], cases: [], comingSoon: [] }, window.SITE || {});
  const CASES = [];
  const FAILED = [];
  window.CaseLibrary = { register(c) { if (c && c.id) CASES.push(c); } };

  const main = document.getElementById("main");
  const esc = s => String(s == null ? "" : s).replace(/[&<>"']/g, ch => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[ch]));
  const plain = html => { const d = document.createElement("div"); d.innerHTML = html || ""; return d.textContent || ""; };
  const REFLEX_VAR = { "team leader": "--r-team", "avoider": "--r-avoid", "dictator": "--r-dict", "fixer": "--r-fix" };
  const reflexColor = name => `var(${REFLEX_VAR[String(name).toLowerCase()] || "--muted"})`;
  const reflexInfo = name => (SITE.reflexes || []).find(r => r.name.toLowerCase() === String(name).toLowerCase());

  /* Saved progress, per browser. Works without it if storage is blocked. */
  const store = {
    get(id) { try { return JSON.parse(localStorage.getItem("lts:" + id)) || {}; } catch (e) { return {}; } },
    set(id, v) { try { localStorage.setItem("lts:" + id, JSON.stringify(v)); } catch (e) { /* ignore */ } },
  };

  /* Load every case file listed in the manifest, then start. */
  function loadCases() {
    const files = SITE.cases || [];
    let left = files.length;
    if (!left) return start();
    files.forEach(f => {
      const s = document.createElement("script");
      s.src = "cases/" + f;
      s.onload = () => { if (--left === 0) start(); };
      s.onerror = () => { FAILED.push(f); if (--left === 0) start(); };
      document.body.appendChild(s);
    });
  }

  function start() {
    CASES.sort((a, b) => (a.number || 99) - (b.number || 99));
    window.addEventListener("hashchange", route);
    route();
  }

  function route() {
    const id = decodeURIComponent(location.hash.replace(/^#/, ""));
    const c = CASES.find(x => x.id === id);
    if (c) renderCase(c); else renderHome();
    window.scrollTo(0, 0);
  }

  /* ---------- Home ---------- */
  function teaser(c) {
    const t = plain((c.story || [])[0]);
    return t.length > 160 ? t.slice(0, t.lastIndexOf(" ", 157)) + "…" : t;
  }

  function renderHome() {
    document.title = SITE.title;
    const cards = CASES.map(c => {
      const st = store.get(c.id);
      const done = Object.keys(st.picks || {}).length;
      const total = (c.questions || []).length;
      const status = done === 0 ? `${total} decisions` : done < total ? `${done} of ${total} answered` : "Completed";
      return `<a class="card" href="#${esc(c.id)}">
        <span class="num">Case ${esc(c.number)}</span>
        <h3>${esc(c.title)}</h3>
        <span class="topic">${esc(c.topic)}</span>
        <p class="teaser">${esc(teaser(c))}</p>
        <span class="foot"><span>${esc(c.author)}</span><span class="go">${done ? (done < total ? "Continue" : "Review") : "Start case"} · ${esc(status)}</span></span>
      </a>`;
    });
    const have = new Set(CASES.map(c => c.number));
    (SITE.comingSoon || []).filter(s => !have.has(s.number)).forEach(s => {
      cards.push(`<div class="card soon" aria-disabled="true"><span class="num">Case ${esc(s.number)}</span><h3>${esc(s.note || "Coming soon")}</h3><p class="teaser">This case is still being written.</p></div>`);
    });
    const failed = FAILED.length ? `<p class="nudge" role="alert">Could not load: ${FAILED.map(esc).join(", ")}. Check the file name in cases/manifest.js.</p>` : "";
    const reflexes = (SITE.reflexes || []).map(r => `<div><dt><span class="swatch" style="background:${reflexColor(r.name)}"></span>${esc(r.name)}</dt><dd>${esc(r.text)}</dd></div>`).join("");

    main.innerHTML = `
      <header class="strip"><div class="wrap">
        <span class="kicker">${esc(SITE.course)}</span>
        <h1>${esc(SITE.title)}</h1>
        <p class="sub">${esc(SITE.tagline)}</p>
      </div></header>
      <section class="band"><div class="wrap intro">
        <div>
          <p>${esc(SITE.intro)}</p>
          <ol class="steps">
            <li><b>1</b><span>Read the company's situation and the people involved.</span></li>
            <li><b>2</b><span>Choose what the leader should do at five decision points.</span></li>
            <li><b>3</b><span>See why every option works or falls short, with the research behind it.</span></li>
          </ol>
        </div>
        ${reflexes ? `<aside class="key"><h2>The four reflexes</h2><p class="nudge">Every decision offers one response of each type.</p><dl>${reflexes}</dl></aside>` : ""}
      </div></section>
      <section class="band" style="padding-top:0"><div class="wrap">
        <h2 class="sec-title">Cases</h2>
        ${failed}
        <div class="grid">${cards.join("") || '<p class="nudge">No cases yet.</p>'}</div>
      </div></section>
      <footer class="band foot-band"><div class="wrap">
        <span>${esc(SITE.course)}</span>
        <span>${(SITE.team || []).map(esc).join(" · ")}</span>
      </div></footer>`;
  }

  /* ---------- Case ---------- */
  function renderCase(c) {
    document.title = `${c.title} | ${SITE.title}`;
    const st = Object.assign({ picks: {}, current: 0 }, store.get(c.id));
    const ui = { open: {}, showAll: false };
    Object.keys(st.picks).forEach(qi => {
      const q = c.questions[qi];
      if (!q) return;
      const right = q.options.find(o => o.correct);
      ui.open[qi] = new Set([st.picks[qi], right && right.letter]);
    });

    const ctx = (c.context || []).map(row => {
      const items = (row.items || []).length
        ? `<ul>${row.items.map(it => `<li>${it.name ? `<b>${esc(it.name)}:</b> ` : ""}${esc(it.text)}</li>`).join("")}</ul>` : "";
      return `<div class="row"><span class="k">${esc(row.label)}</span><div>${row.value || ""}${items}</div></div>`;
    }).join("");

    main.innerHTML = `
      <header class="strip"><div class="wrap">
        <a class="crumb" href="#">← All cases</a>
        <span class="kicker">Case ${esc(c.number)} · ${esc(c.topic)}</span>
        <h1>${esc(c.title)}</h1>
        <div class="meta-row"><span>Written by ${esc(c.author)}</span><span>${(c.questions || []).length} decisions</span></div>
      </div></header>
      <section class="band"><div class="wrap case-layout">
        <article class="story-col">
          ${c.objective ? `<p class="objective"><b>Learning objective</b>${esc(c.objective)}</p>` : ""}
          ${ctx ? `<section><h2 class="label">Context</h2><div class="ctx">${ctx}</div></section>` : ""}
          <section class="story"><h2 class="label">Story</h2>${(c.story || []).map(p => `<p>${p}</p>`).join("")}</section>
          <button class="btn jump" id="jump" type="button">Go to the decisions ↓</button>
        </article>
        <aside class="panel" id="decide" aria-label="Decisions"></aside>
        <section class="sources">
          <h2 class="label">Sources</h2>
          ${c.textbook ? `<p class="textbook" style="margin-bottom:10px">Main textbook source: ${c.textbook}</p>` : ""}
          <ol>${(c.sources || []).map(s => `<li>${s}</li>`).join("")}</ol>
        </section>
      </div></section>
      <footer class="band foot-band"><div class="wrap"><span>${esc(SITE.course)}</span><a href="#">Back to all cases</a></div></footer>`;

    const panel = document.getElementById("decide");
    document.getElementById("jump").addEventListener("click", () => panel.scrollIntoView({ behavior: "smooth", block: "start" }));

    const N = c.questions.length;
    const save = () => store.set(c.id, { picks: st.picks, current: st.current });
    const answeredCount = () => Object.keys(st.picks).length;
    const bestCount = () => Object.entries(st.picks).filter(([qi, l]) => { const o = c.questions[qi] && c.questions[qi].options.find(x => x.letter === l); return o && o.correct; }).length;

    function head() {
      const steps = c.questions.map((q, i) => {
        const pick = st.picks[i];
        let cls = "";
        if (pick != null) { const o = q.options.find(x => x.letter === pick); cls = o && o.correct ? "ok" : "no"; }
        return `<button type="button" class="${cls}" data-go="${i}" ${st.current === i ? 'aria-current="step"' : ""} aria-label="Question ${i + 1}${pick != null ? ", answered" : ""}">${i + 1}</button>`;
      }).join("");
      const all = answeredCount() === N;
      return `<div class="panel-head">
        <div class="row"><h2>Decisions</h2><span class="score">${answeredCount()} of ${N} answered${answeredCount() ? ` · ${bestCount()} best` : ""}</span></div>
        <div class="stepper">${steps}<button type="button" data-go="${N}" ${st.current === N ? 'aria-current="step"' : ""} ${all ? "" : "disabled"} style="padding:0 12px">Results</button></div>
      </div>`;
    }

    function optionHTML(qi, o, q) {
      const pick = st.picks[qi];
      const answered = pick != null;
      const open = answered && (ui.showAll || (ui.open[qi] && ui.open[qi].has(o.letter)));
      let cls = "";
      if (answered && o.correct) cls = "right";
      else if (answered && (open || o.letter === pick)) cls = "wrong";
      const info = reflexInfo(o.reflex);
      const fb = open ? `<div class="fb" id="fb-${qi}-${esc(o.letter)}">
          <div class="verdict"><strong>${o.correct ? "Best choice" : "Not the best choice"}</strong>
            <span class="badge" style="color:${reflexColor(o.reflex)}" ${info ? `title="${esc(info.text)}"` : ""}>${esc(o.reflex)}</span>
            ${o.letter === pick ? '<span class="yours">Your choice</span>' : ""}</div>
          <p>${esc(o.feedback)}</p>
          ${(o.references || []).length ? `<div class="refs"><b>${o.references.length > 1 ? "References" : "Reference"}</b><ul>${o.references.map(r => `<li>${esc(r)}</li>`).join("")}</ul></div>` : ""}
        </div>` : "";
      const hint = answered && !open ? `<span class="hint">Show why</span>` : "";
      return `<div class="opt ${cls}">
        <button type="button" id="opt-${qi}-${esc(o.letter)}" data-opt="${esc(o.letter)}" aria-expanded="${open}">
          <span class="l">${esc(o.letter)}</span><span>${esc(o.text)}</span>${hint}
        </button>${fb}</div>`;
    }

    function questionView(qi) {
      const q = c.questions[qi];
      const answered = st.picks[qi] != null;
      return `<div class="panel-body">
        <span class="trait">Leadership trait: ${esc(q.trait)}</span>
        <p class="prompt">${esc(q.prompt)}</p>
        ${answered ? "" : '<p class="nudge">Choose the response you think is best. You will then see feedback on every option.</p>'}
        <div class="opts">${q.options.map(o => optionHTML(qi, o, q)).join("")}</div>
        <div class="tools">
          <button type="button" class="btn ghost" data-go="${qi - 1}" ${qi === 0 ? "disabled" : ""}>Previous</button>
          ${answered ? `<button type="button" class="linkish" id="toggle-all">${ui.showAll ? "Hide extra explanations" : "Explain every option"}</button>` : ""}
          <button type="button" class="btn" data-go="${qi + 1}" ${qi + 1 === N && answeredCount() < N ? "disabled" : ""}>${qi + 1 < N ? "Next question" : "See results"}</button>
        </div>
      </div>`;
    }

    function resultsView() {
      if (answeredCount() < N) {
        const missing = c.questions.map((q, i) => st.picks[i] == null ? i + 1 : null).filter(Boolean);
        return `<div class="panel-body"><p>Answer every question to see your results. Still open: question ${missing.join(", ")}.</p></div>`;
      }
      const counts = {};
      Object.entries(st.picks).forEach(([qi, l]) => {
        const o = c.questions[qi].options.find(x => x.letter === l);
        if (o) { const k = o.reflex.toLowerCase(); counts[k] = (counts[k] || 0) + 1; }
      });
      const names = (SITE.reflexes || []).length ? SITE.reflexes.map(r => r.name) : ["Team Leader", "Avoider", "Dictator", "Fixer"];
      const bars = names.map(n => {
        const v = counts[n.toLowerCase()] || 0;
        return `<div class="bar"><span>${esc(n)}</span><span class="t"><span class="f" style="display:block;width:${(v / N) * 100}%;background:${reflexColor(n)}"></span></span><span class="n">${v}</span></div>`;
      }).join("");
      const others = names.filter(n => n.toLowerCase() !== "team leader").map(n => [n, counts[n.toLowerCase()] || 0]).sort((a, b) => b[1] - a[1]);
      let take;
      if (!others.length || others[0][1] === 0) take = `You chose the Team Leader response every time. Look back at the other options to see why each one falls short.`;
      else {
        const [n] = others[0];
        const info = reflexInfo(n);
        take = `When you missed, your most common reflex was <b>${esc(n)}</b>${info ? `: ${esc(info.text.charAt(0).toLowerCase() + info.text.slice(1))}` : "."} Revisit those questions and compare your choice with the Team Leader option.`;
      }
      const idx = CASES.indexOf(c);
      const next = CASES[idx + 1];
      return `<div class="panel-body">
        <div><div class="result-score">${bestCount()}/${N}</div><p class="nudge">best responses chosen</p></div>
        <div><h3 class="label" style="font-size:16px;margin-bottom:8px">Your first choices by reflex</h3><div class="bars">${bars}</div></div>
        <p class="takeaway">${take}</p>
        <div class="tools">
          <button type="button" class="btn ghost" data-go="0">Review answers</button>
          <button type="button" class="linkish" id="retry">Try again</button>
          ${next ? `<a class="btn" style="display:inline-flex;align-items:center;text-decoration:none" href="#${esc(next.id)}">Next case</a>` : `<a class="btn" style="display:inline-flex;align-items:center;text-decoration:none" href="#">All cases</a>`}
        </div>
      </div>`;
    }

    function draw(focusId) {
      st.current = Math.max(0, Math.min(st.current, N));
      panel.innerHTML = head() + (st.current === N ? resultsView() : questionView(st.current));
      if (focusId) { const el = document.getElementById(focusId); if (el) el.focus({ preventScroll: true }); }
    }

    panel.addEventListener("click", e => {
      const go = e.target.closest("[data-go]");
      if (go && !go.disabled) {
        st.current = Number(go.dataset.go);
        ui.showAll = false;
        save(); draw();
        panel.scrollTop = 0;
        if (window.matchMedia("(max-width:1000px)").matches) panel.scrollIntoView({ block: "start" });
        return;
      }
      const ob = e.target.closest("[data-opt]");
      if (ob) {
        const qi = st.current, l = ob.dataset.opt, q = c.questions[qi];
        if (st.picks[qi] == null) {
          st.picks[qi] = l;
          const right = q.options.find(o => o.correct);
          ui.open[qi] = new Set([l, right && right.letter]);
          save();
        } else {
          const set = ui.open[qi] || (ui.open[qi] = new Set());
          if (set.has(l)) set.delete(l); else set.add(l);
        }
        draw(ob.id);
        return;
      }
      if (e.target.id === "toggle-all") { ui.showAll = !ui.showAll; draw("toggle-all"); return; }
      if (e.target.id === "retry") { st.picks = {}; st.current = 0; ui.open = {}; ui.showAll = false; save(); draw(); }
    });

    draw();
  }

  loadCases();
}
