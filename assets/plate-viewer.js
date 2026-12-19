// Enhance only local figures produced by BriefingCore. The article remains usable without a dialog.
(() => {
  'use strict';
  if (typeof HTMLDialogElement === 'undefined' || !HTMLDialogElement.prototype.showModal) return;
  const directory = new URL('illustrations/', document.currentScript.src).href;
  let viewer;

  function button(label) {
    const el = document.createElement('button');
    el.type = 'button';
    el.textContent = label;
    return el;
  }

  function openPlate(source, caption) {
    if (viewer?.open) return;
    const dialog = document.createElement('dialog');
    dialog.className = 'plate-viewer';
    dialog.setAttribute('aria-label', '그림 크게 보기');
    const bar = document.createElement('div');
    bar.className = 'plate-bar';
    const zoom = button('확대');
    const close = button('닫기');
    close.autofocus = true;
    bar.append(zoom, close);

    const pane = document.createElement('div');
    pane.className = 'plate-scroll';
    pane.tabIndex = 0;
    pane.setAttribute('role', 'region');
    pane.setAttribute('aria-label', '확대한 그림은 방향키나 손가락으로 이동할 수 있습니다');
    const full = source.cloneNode(false);
    full.loading = 'eager';
    pane.append(full);
    dialog.append(bar, pane);
    if (caption) {
      const note = document.createElement('p');
      note.textContent = caption.textContent;
      dialog.append(note);
    }

    zoom.addEventListener('click', () => {
      const enlarged = pane.classList.toggle('is-zoomed');
      zoom.textContent = enlarged ? '화면에 맞추기' : '확대';
      pane.scrollTo(0, 0);
      if (enlarged) pane.focus({preventScroll: true});
    });
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      dialog.remove();
      if (viewer === dialog) viewer = null;
    });
    viewer = dialog;
    document.body.append(dialog);
    dialog.showModal();
  }

  function enhance() {
    if (viewer?.open) viewer.close();
    const main = document.getElementById('main');
    if (!main?.dataset.briefingDate) return;
    for (const image of main.querySelectorAll('#content .briefing-plate > img')) {
      // A summary already toggles its article. Keep its keyboard and touch handling intact.
      if (image.closest('summary') || !image.src.startsWith(directory)) continue;
      const figure = image.parentElement;
      const trigger = button('크게 보기');
      trigger.className = 'plate-open';
      trigger.setAttribute('aria-haspopup', 'dialog');
      trigger.addEventListener('click', () => openPlate(image, figure.querySelector('figcaption')));
      function unavailable() {
        const note = document.createElement('span');
        note.textContent = '그림을 불러오지 못했습니다. ' + image.alt;
        trigger.replaceWith(note);
      }
      image.addEventListener('error', unavailable, {once: true});
      image.replaceWith(trigger);
      trigger.prepend(image);
      if (image.complete && !image.naturalWidth) unavailable();
    }
  }

  document.addEventListener('briefing-date-change', enhance);
  enhance();
})();
