// Screenshot scenes (?shot=title|grid|race|finish): the real rules fast-forwarded
// with the player on autopilot, so every frame is a genuine moment of a race.
import { SCREEN_TITLE, SCREEN_PLAY, SCREEN_FINISH } from './render.js';

const STEP = 1 / 60;
function run(world, seconds) {
  for (let t = 0; t < seconds; t += STEP) world.step(STEP, null);
}
export function stageShot(name, world) {
  world.reset();
  if (name === 'grid') { run(world, 1.2); return SCREEN_PLAY; }        // countdown on the grid
  if (name === 'race') { run(world, 34); return SCREEN_PLAY; }         // mid-race, items flying
  if (name === 'finish') {
    for (let t = 0; t < 400 && world.state.phase !== 'finished' && world.state.phase !== 'done'; t += STEP)
      world.step(STEP, null);
    run(world, 6);
    return SCREEN_FINISH;
  }
  run(world, 0.1);
  return SCREEN_TITLE;
}
