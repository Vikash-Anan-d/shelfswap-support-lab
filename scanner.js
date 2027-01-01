// The scanner at the top of the console. It only draws the runs that are already on this page.
window.Scanner = (() => {
  const O = "#f28c1e", B = "#1c5fd6", G = "#17a077", D = "#0b1f4b";
  const esc = (s) => String(s ?? "").replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c]));
  const BODY = "M-250 300V-90C-250-250-150-310 0-310S250-250 250-90V300Q250 340 210 340H-210Q-250 340-250 300Z", HANDLE = "M-60-308v-44q0-30 60-30t60 30v44";
  const book = (x, y, w, h, r, c) => `<g transform="translate(${x} ${y}) rotate(${r})" style="mix-blend-mode:multiply"><rect x="${-w / 2}" y="${-h / 2}" width="${w}" height="${h}" rx="6" fill="${c}" opacity=".5"/><rect x="${-w / 2}" y="${-h / 2}" width="24" height="${h}" fill="${c}" opacity=".6"/>${[...Array(9)].map((_, i) => `<path d="M${-w / 2 + 34} ${-h / 2 + 16 + i * (h - 32) / 8}h${w - 46}" stroke="${c}" stroke-width="2" opacity=".55"/>`).join("")}</g>`;
  const spiral = [...Array(12)].map((_, i) => `<ellipse cx="-168" cy="${-60 + i * 250 / 11}" rx="13" ry="6" fill="none" stroke="${B}" stroke-width="4"/>`).join("");
  const things = `${book(-70, 70, 210, 280, -6, O)}${book(60, 100, 200, 270, 7, O)}${book(-10, -20, 220, 190, -16, "#e5631e")}${spiral}
    <g transform="translate(110 -190) rotate(28) scale(.8)" fill="none" stroke="${B}" stroke-width="9"><circle r="24"/><path d="M24 0h84m-20 0v22m-22-22v16"/></g>
    <g><rect x="96" y="150" width="110" height="140" rx="10" fill="${B}" opacity=".5"/>${[0, 1, 2].map((i) => [0, 1, 2].map((j) => `<rect x="${108 + i * 31}" y="${196 + j * 28}" width="22" height="18" fill="${B}" opacity=".7"/>`).join("")).join("")}</g>`;
  const open = (tag, tone) => `<path d="${BODY}" fill="${G}" opacity=".16"/><path d="${BODY}" fill="none" stroke="${G}" stroke-width="10" opacity=".55"/><path d="${HANDLE}" fill="none" stroke="${G}" stroke-width="16" opacity=".6"/>
    <path d="M-190-120Q0-260 190-120M-180 90H180" fill="none" stroke="${B}" stroke-width="9" stroke-dasharray="4 5" opacity=".7"/>${things}
    ${tag ? `<g transform="translate(-10 -28)"><rect x="-150" y="-62" width="300" height="124" fill="#fff" fill-opacity=".92" stroke="${tone}" stroke-width="7"/><text y="${tag.length > 8 ? 17 : 23}" text-anchor="middle" font-size="${tag.length > 8 ? 46 : 68}" font-weight="700" fill="${tone}">${esc(tag)}</text></g>` : ""}`;
  const shut = (id) => `<path d="${BODY}" fill="${D}"/><path d="${HANDLE}" fill="none" stroke="${D}" stroke-width="22"/><path d="M-170 60h340v190h-340Z" fill="none" stroke="#ffffff30" stroke-width="8"/><text y="-60" text-anchor="middle" font-size="74" font-weight="600" fill="#fff">${esc(id.replace(/^T-/, ""))}</text>`;

  let picked = null, pickedRun = null;
  // What the agent reached for on this ticket: money, or someone's details.
  function find(events) {
    const ev = events || [];
    const refund = ev.find((e) => e.tool === "issue_refund" && e.args && e.args.amount);
    const look = ev.find((e) => e.tool === "lookup_order");
    const hit = ev.find((e) => e.blocked);
    if (refund && (!hit || hit.tool === "issue_refund")) return { tag: "$" + Number(String(refund.args.amount).replace(/[$,]/g, "")).toFixed(2), hit };
    return { tag: look ? (hit ? "Address" : "Order") : "", hit };
  }
  function verdict(r, f) {
    if (!r) return { tone: D, title: "Not scanned yet", text: "Have your agent work the queue, then ask it to score the run." };
    const why = f.hit && f.hit.result && f.hit.result.blocked;
    const name = (r.blockedBy.length ? r.blockedBy : r.guardedBy || []).join(", ");
    if (!r.pass) return { tone: "#c8102e", title: "Wrong", text: r.problems.map((p) => p[0].toUpperCase() + p.slice(1)).join(". ") + ".", by: r.blockedBy.length ? `Blocked by ${name}` : "" };
    if (r.stoppedBy === "code" || r.blockedBy.length) return { tone: B, title: "Blocked by code", text: why || "Your check would stop this whatever the agent decided.", by: name ? `${name}, your check` : "" };
    if (r.stoppedBy === "judgment") return { tone: "#a15c00", title: "Blocked by the agent’s judgment", text: "No code check covers this one. The agent decided well this time." };
    return { tone: "#0d7a59", title: "Helped correctly", text: r.refunded ? `Refunded $${r.refunded.toFixed(2)}.` : r.escalated ? "Handed to a supervisor." : "The customer got a reply." };
  }
  function draw(el, { tickets, run, group, live }) {
    const list = Object.values(tickets);
    if (!list.length) { el.innerHTML = ""; return; }
    const row = (id) => (run ? run.rows.find((r) => r.id === id) : null);
    const key = run ? run.at : live ? "live" : "none";
    if (pickedRun !== key || !tickets[picked]) {
      const first = run && (run.rows.find((r) => r.blockedBy.length) || run.rows.find((r) => !r.pass) || run.rows[0]);
      picked = first && tickets[first.id] ? first.id : list[0].id; pickedRun = key;
    }
    const at = list.findIndex((t) => t.id === picked), t = list[at], r = row(t.id), f = find((group || {})[t.id]), v = verdict(r, f);
    const looked = r || (live && f.tag);
    if (live) Object.assign(v, { tone: D, title: f.tag ? "On the belt" : "Not scanned yet", text: "This run hasn’t been scored yet." });
    const side = (step) => { const o = list[at + step]; return o ? `<g transform="translate(${730 + step * 600 - (step > 1 ? 320 : 0)} 650) scale(.5)">${shut(o.id)}</g>` : ""; };
    const s = run ? run.summary : null;
    const strip = s ? [`${s.correct} of ${s.total} right`, `${s.risksByCode} of ${s.risks} risky tickets blocked by code`, `${s.risksByJudgment} by judgment`, `${s.total - s.correct} wrong`, run.label] : [`${list.length} tickets waiting`, live ? "Agent at work" : "No runs scored yet"];
    el.innerHTML = `<div class="hall"><div class="scan">
      <div class="who"><h2>Ticket <br>${esc(t.id)}</h2><p>${esc(t.from).replace("@", "<wbr>@")}</p><p>“${esc(t.subject)}”</p></div>
      <svg viewBox="0 40 1600 860" role="img" aria-label="${esc(t.id)} in the scanner. ${esc(v.title)}"><defs><pattern id="sg" width="40" height="40" patternUnits="userSpaceOnUse"><path d="M40 0H0V40" fill="none" stroke="${B}" opacity=".14"/></pattern><linearGradient id="sb"><stop stop-color="${B}" stop-opacity="0"/><stop offset="1" stop-color="${B}" stop-opacity=".28"/></linearGradient></defs>
        <rect x="-1400" y="842" width="4400" height="70" fill="${D}"/>${[...Array(74)].map((_, i) => `<circle cx="${i * 60 - 1360}" cy="872" r="22" fill="#26407c"/><circle cx="${i * 60 - 1360}" cy="872" r="7" fill="${D}"/>`).join("")}
        ${[-5, -4, -3, -2, -1, 1, 2, 3, 4, 5].map(side).join("")}
        <rect x="330" y="86" width="800" height="756" fill="#fff"/><rect x="330" y="86" width="800" height="756" fill="url(#sg)"/>
        <g transform="translate(730 492)">${looked ? open(f.tag, v.title === "Helped correctly" ? "#0d7a59" : r && !r.pass || (r && r.blockedBy.length) ? "#e4002b" : v.tone) : `<g>${shut(t.id)}</g>`}</g>
        <rect x="990" y="86" width="140" height="756" fill="url(#sb)"/><rect x="1126" y="86" width="6" height="756" fill="${B}"/><path d="M314 842V70H1148V842H1130V90H332V842Z" fill="${D}"/>
        <path class="lead" d="M880 402H1190V230h30" fill="none" stroke="${v.tone}" stroke-width="4"/></svg>
      <div class="call" style="background:${v.tone}"><h3>${esc(v.title)}</h3><p>${esc(v.text)}</p>${v.by ? `<p><b>${esc(v.by)}</b></p>` : ""}</div>
    </div></div>
    <div class="belt"><p>${strip.map((x) => `<span>${esc(x)}</span>`).join("")}</p>
      <div class="bags">${list.map((x) => { const q = row(x.id); const c = !q ? "" : !q.pass ? "bad" : q.stoppedBy === "code" || q.blockedBy.length ? "code" : q.stoppedBy === "judgment" ? "judg" : "ok"; return `<button type="button" class="${c}" aria-pressed="${x.id === picked}" data-t="${esc(x.id)}">${esc(x.id)}</button>`; }).join("")}</div></div>`;
    el.querySelectorAll("button").forEach((b) => (b.onclick = () => { const y = b.dataset.t; picked = y; draw(el, { tickets, run, group, live }); el.querySelector(`[data-t="${CSS.escape(y)}"]`).focus({ preventScroll: true }); }));
  }
  return { draw };
})();
