'use strict';
const assert=require('node:assert/strict'),{Match}=require('../royale-core.js');
function speed(forward,side){const m=new Match({bots:0,seed:110});m.start();for(let i=0;i<120;i++)m.update(1/120,{yaw:0,forward,side});return Math.hypot(m.player.vx,m.player.vz)}
const full=speed(1,0),quarter=speed(.25,0),diagonal=speed(1,1);
assert.ok(full>3.9&&full<4.1);assert.ok(quarter>.95&&quarter<1.05);assert.ok(Math.abs(diagonal-full)<.01);assert.equal(speed(0,0),0);
console.log('OK: analog speed scales with stick strength; keyboard diagonal remains capped; zero input is stationary');
