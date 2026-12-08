// chatgpt.js: page helpers for drawing the frames in ChatGPT, run in the chat's tab with the browser tool's
// "run JavaScript" (paste the whole file once per page load; the page blocks eval, so paste it, do not load it).
// Proven on 38 + 10 frames (Dec 2026). Selectors change now and then: if one breaks, look at the page and fix it here.
//
//   amSend('Same style and same cast. Tall vertical portrait image. Frame 02: ...')   types the text and sends it
//   amBusy()            true while ChatGPT is still drawing (the send button shows "Stop")
//   await amNext('02')  waits for a picture this page has not seen before, saves it as ~/Downloads/ink-02.png
//
// Loop one frame at a time: amSend, then amNext, then the next frame. Never start a second loop while one is
// waiting: a stalled amNext from an old loop will wake up and save the next picture under its own (wrong) name.
// Call amStop() before restarting. ChatGPT keeps only about three pictures in the page, so pictures are told apart
// by their address, never by counting them.

window.amSeen = window.amSeen || new Set();
window.amRun = (window.amRun || 0) + 1;
// Pictures in an A/B "Which image do you like more?" pair have an empty alt, so big blob pictures count too (Dec 2026).
const amImgs = () => [...new Set([...document.querySelectorAll('img[alt^="Generated image"], main img[src^="blob:"]')].filter((i) => i.alt.startsWith('Generated image') || i.naturalWidth > 500).map((i) => i.src).filter(Boolean))];
amImgs().forEach((s) => amSeen.add(s.split('?')[0]));   // pictures already on the page are old ones

// Only a visible Stop button counts: ChatGPT now keeps a hidden one in the page (Dec 2026), which read as busy forever.
window.amBusy = () => [...document.querySelectorAll('form button[aria-label="Stop"], button[data-testid="stop-button"]')].some((b) => b.offsetParent !== null);

window.amSend = (text) => {
  const box = document.querySelector('#prompt-textarea, div.ProseMirror[contenteditable="true"]');
  if (!box) return 'no message box';
  box.focus();
  document.execCommand('selectAll', false, null);
  document.execCommand('insertText', false, text);
  setTimeout(() => {
    const b = document.querySelector('button[data-testid="send-button"], form button[aria-label*="Send"]');
    if (b && !b.disabled) b.click();
  }, 400);
  return 'sent';
};

window.amSave = async (src, name) => {
  const blob = await (await fetch(src)).blob();
  const a = document.createElement('a');
  a.href = URL.createObjectURL(blob); a.download = name; document.body.appendChild(a); a.click(); a.remove();
  return `${name} ${blob.size} bytes`;
};

window.amStop = () => { window.amRun++; return 'old loops will stop'; };

window.amNext = async (nn, timeoutS = 240) => {
  const run = window.amRun, t0 = Date.now();
  await new Promise((r) => setTimeout(r, 4000));               // let the reply start
  while (Date.now() - t0 < timeoutS * 1000) {
    if (run !== window.amRun) return 'stopped (a newer loop is running)';
    window.scrollTo(0, document.body.scrollHeight);
    document.querySelector('main div[class*="overflow-y-auto"]')?.scrollBy(0, 1e6);
    const fresh = amImgs().find((s) => !amSeen.has(s.split('?')[0]));
    if (fresh && !amBusy()) {
      await new Promise((r) => setTimeout(r, 2500));             // the first src can be a blurred preview
      const last = amImgs().find((s) => !amSeen.has(s.split('?')[0])) || fresh;
      amSeen.add(last.split('?')[0]);
      return amSave(last, `ink-${nn}.png`);
    }
    await new Promise((r) => setTimeout(r, 3000));
  }
  return amBusy() ? 'timeout, still drawing: call amNext again' : 'timeout, no new picture (a refusal? read the chat)';
};

'inkcast helpers ready';
