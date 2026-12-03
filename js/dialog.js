/* LearnTW · In-app dialogs (replace alert / confirm / prompt) */

/* ================= in-app dialog: replaces the browser's alert / confirm / prompt ================= */
let dlgQ = Promise.resolve();
let autoYes = false;

function uiDialog(o) {
  const run = () => new Promise(res => {
    const d = $("dlg");
    const i = $("dlgi");
    const ok = $("dlgo");
    const cc = $("dlgc");
    const prev = document.activeElement;
    $("dlgt").textContent = o.title || "";
    $("dlgb").textContent = o.body || "";
    $("dlgz").textContent = o.zi || (o.input != null ? "填" : o.danger ? "慎" : o.note ? "注" : "問");
    ok.textContent = o.ok || (o.note ? "OK" : o.input != null ? "Save" : "OK");
    cc.textContent = o.cancel || "Cancel";
    d.className = "dlg" + (o.danger ? " danger" : "") + (o.note ? " note" : "");
    i.classList.toggle("hid", o.input == null);
    if (o.input != null) {
      i.type = o.type || "text";
      i.value = o.input;
      i.placeholder = o.placeholder || "";
      i.inputMode = o.type === "number" ? "numeric" : "";
    }
    const done = v => {
      d.classList.add("out");
      document.removeEventListener("keydown", key, true);
      setTimeout(() => {
        d.className = "dlg hid";
        if (prev && prev.focus) {
          try {
            prev.focus();
          }
          catch (e) {
          }
        }
        res(v);
      }, 170);
    };
    const key = e => {
      if (e.key === "Escape") {
        e.preventDefault();
        e.stopPropagation();
        done(o.input != null ? null : false);
      } else if (e.key === "Enter" && !e.isComposing) {
        e.preventDefault();
        e.stopPropagation();
        ok.click();
      }
    };
    ok.onclick = () => done(o.input != null ? i.value : true);
    cc.onclick = () => done(o.input != null ? null : false);
    d.onclick = e => {
      if (e.target === d) {
        done(o.input != null ? null : false);
      }
    };
    document.addEventListener("keydown", key, true);
    setTimeout(() => {
      if (o.input != null) {
        i.focus();
        i.select();
      } else {
        ok.focus();
      }
    }, 40);
  });
  const p = dlgQ.then(run);
  dlgQ = p.catch(() => {
  });
  return p;
}
const uiAlert = (title, body) => uiDialog({ title, body, note: true });
const uiConfirm = (title, body, o) => autoYes ? Promise.resolve(true) : uiDialog({ title, body, ...(o || {}) });
const uiPrompt = (title, body, value, o) => uiDialog({ title, body, input: value == null ? "" : String(value), ...(o || {}) });
