const upshift = [5.8, 10.3, 15.1];
const downshift = [4.1, 8.2, 12.9];
const rpmPerSpeed = [685, 402, 266, 195];

export function engineState(previousGear, speed, throttle) {
  const magnitude = Math.abs(speed);
  let gear = speed < 0 ? 0 : previousGear;
  while (gear > 0 && magnitude < downshift[gear - 1]) gear--;
  while (speed > 0 && gear < upshift.length && magnitude >= upshift[gear]) gear++;
  const rpm = Math.min(5700, 860 + magnitude * rpmPerSpeed[gear] + throttle * (370 + 890 * Math.exp(-magnitude / 1.8)));
  return { gear, rpm };
}

export function createEngine(context, noise, output) {
  const exhaust = context.createOscillator();
  // The crank frequency is the first harmonic; the second is the strongest firing order.
  const real = new Float32Array([0, .34, .82, -.21, .37, -.08, .19, -.04, .10, 0, .06]);
  const imaginary = new Float32Array([0, -.10, 0, .19, .12, .09, .11, -.02, .05, .02, .03]);
  exhaust.setPeriodicWave(context.createPeriodicWave(real, imaginary));
  exhaust.frequency.value = 860 / 60;

  const flutter = context.createOscillator(), wobble = context.createGain();
  flutter.frequency.value = 5.7;
  wobble.gain.value = .29;
  flutter.connect(wobble).connect(exhaust.frequency);

  const muffler = context.createBiquadFilter(), body = context.createBiquadFilter();
  const exhaustLevel = context.createGain();
  muffler.type = 'lowpass'; muffler.frequency.value = 370; muffler.Q.value = .57;
  body.type = 'peaking'; body.frequency.value = 117; body.Q.value = .84; body.gain.value = 3.8;
  exhaustLevel.gain.value = .22;
  exhaust.connect(muffler).connect(body).connect(exhaustLevel);

  const intake = context.createBufferSource(), intakeFilter = context.createBiquadFilter(), intakeLevel = context.createGain();
  intake.buffer = noise; intake.loop = true;
  intakeFilter.type = 'bandpass'; intakeFilter.frequency.value = 300; intakeFilter.Q.value = .73;
  intakeLevel.gain.value = 0;
  intake.connect(intakeFilter).connect(intakeLevel);

  const compressor = context.createDynamicsCompressor(), engineLevel = context.createGain();
  compressor.threshold.value = -16; compressor.knee.value = 15; compressor.ratio.value = 3;
  compressor.attack.value = .012; compressor.release.value = .13;
  engineLevel.gain.value = 0;
  exhaustLevel.connect(compressor);
  intakeLevel.connect(compressor);
  compressor.connect(engineLevel).connect(output);
  exhaust.start(); flutter.start(); intake.start();

  let gear = 0, shiftUntil = 0;
  return function update(speed, throttle, running) {
    const time = context.currentTime;
    if (!running) {
      gear = 0;
      shiftUntil = 0;
      engineLevel.gain.setTargetAtTime(0, time, .048);
      return;
    }
    const next = engineState(gear, speed, throttle);
    if (next.gear !== gear && speed > 1) shiftUntil = time + .115;
    gear = next.gear;
    const rev = next.rpm / 5700;
    const load = time < shiftUntil ? throttle * .14 : throttle;
    exhaust.frequency.setTargetAtTime(next.rpm / 60, time, .075);
    wobble.gain.setTargetAtTime(.32 - .24 * rev, time, .12);
    muffler.frequency.setTargetAtTime(245 + rev * 520 + load * 740, time, .085);
    exhaustLevel.gain.setTargetAtTime(.20 + load * .17 + rev * .05, time, .085);
    intakeFilter.frequency.setTargetAtTime(260 + rev * 810, time, .105);
    intakeLevel.gain.setTargetAtTime(.008 + load * (.060 + rev * .035), time, .105);
    engineLevel.gain.setTargetAtTime(.22, time, .068);
  };
}
