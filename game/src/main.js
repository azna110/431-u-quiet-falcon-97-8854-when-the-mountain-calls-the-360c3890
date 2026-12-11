// main.js — boots When the Mountain Calls: reads the seed from the URL,
// builds the run, and draws it. `?shot=start|play|return|end` plays the
// game into a pictured moment (see shots.js); without it, the player gets
// the title screen and the mountain waits for ENTER.

import { Game } from './game.js';
import { Renderer } from './render.js';
import { attachInput } from './input.js';
import { applyShot } from './shots.js';

const params = new URLSearchParams(window.location.search);
const seed = Number(params.get('seed') ?? '42') || 42;
const shot = params.get('shot');

const canvas = document.getElementById('game');
const game = new Game(seed);
const renderer = new Renderer(canvas);

if (shot) applyShot(game, shot);

const render = () => renderer.draw(game);
attachInput(game, render);
render();

// The run's state, for the screenshot driver and for debugging in the
// console: window.__game is the live run, nothing more.
window.__game = game;
