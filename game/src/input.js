// Keyboard and mouse input: lanes, jump, slide, sprint, start and restart.
export function createInput(canvas, hooks) {
  const keys = new Set();
  const state = { sprintHeld: false, muted: false, paused: false };

  function press(code) {
    if (code === 'KeyA' || code === 'ArrowLeft') hooks.laneDown();
    if (code === 'KeyD' || code === 'ArrowRight') hooks.laneUp();
    if (code === 'KeyW' || code === 'ArrowUp') hooks.jump();
    if (code === 'KeyS' || code === 'ArrowDown') hooks.slide();
    if (code === 'Space') { state.sprintHeld = true; hooks.sprint(true); }
    if (code === 'Enter') hooks.confirm();
    if (code === 'KeyM') { state.muted = !state.muted; hooks.mute(state.muted); }
    if (code === 'KeyP') { state.paused = !state.paused; hooks.pause(state.paused); }
    if (code === 'KeyR') hooks.restart();
  }

  window.addEventListener('keydown', (event) => {
    if (event.repeat) return;
    if (['Space', 'ArrowUp', 'ArrowDown', 'ArrowLeft', 'ArrowRight'].includes(event.code)) event.preventDefault();
    keys.add(event.code);
    press(event.code);
  });
  window.addEventListener('keyup', (event) => {
    keys.delete(event.code);
    if (event.code === 'Space') { state.sprintHeld = false; hooks.sprint(false); }
  });
  canvas.addEventListener('pointerdown', (event) => {
    event.preventDefault();
    hooks.click(event.clientX, event.clientY);
  });
  return { keys, state };
}
