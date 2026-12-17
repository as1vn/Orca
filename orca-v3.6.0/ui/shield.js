// invisible layer shown over both panes while dragging the split divider, so the pages can't swallow the mouse
let raf = 0, x = 0;
addEventListener('pointermove', e => {
  if (e.buttons === 0) return orca.send('dragend');
  x = e.clientX;
  if (!raf) raf = requestAnimationFrame(() => { raf = 0; orca.send('drag', x); });
});
addEventListener('pointerup', () => orca.send('dragend'));
addEventListener('pointerdown', () => orca.send('dragend'));
addEventListener('pointercancel', () => orca.send('dragend'));
