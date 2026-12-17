type Cue = "action" | "success" | "miss";
type CueNote = { beat: number; note: number; gain: number };

const players = game.GetService("Players");
const soundService = game.GetService("SoundService");
const localPlayer = players.LocalPlayer;
const output = new Instance("AudioDeviceOutput");
output.Player = localPlayer;
output.Parent = soundService;
const voices: AudioPlayer[] = [];
const wires: Wire[] = [];
const voiceLimit = 8;
const rootOffset = 5;
const beatSeconds = 60 / 114 / 2;
const loopSteps = 16;
const melody: (number | undefined)[] = [0, undefined, 4, 7, 8, 7, 4, undefined, 0, 4, 7, 11, 12, undefined, 11, 7];
const bass: (number | undefined)[] = [-12, undefined, -12, undefined, -7, undefined, -7, undefined, -5, undefined, -5, undefined, -7, undefined, -7, undefined];
const harmony: (number | undefined)[] = [7, undefined, undefined, undefined, 8, undefined, undefined, undefined, 7, undefined, undefined, undefined, 12, undefined, undefined, undefined];
const cueNotes: Record<Cue, CueNote[]> = {
	action: [
		{ beat: 0, note: 0, gain: 0.68 },
		{ beat: 1, note: 7, gain: 0.48 },
	],
	success: [
		{ beat: 0, note: 0, gain: 0.68 },
		{ beat: 1, note: 4, gain: 0.78 },
		{ beat: 2, note: 7, gain: 0.9 },
		{ beat: 4, note: 12, gain: 0.88 },
	],
	miss: [
		{ beat: 0, note: 7, gain: 0.72 },
		{ beat: 1, note: 4, gain: 0.58 },
		{ beat: 3, note: -1, gain: 0.44 },
	],
};

let voiceIndex = 0;
let muted = localPlayer.GetAttribute("MusicMuted") === true;
let running = true;

for (let index = 0; index < voiceLimit; index += 1) {
	const voice = new Instance("AudioPlayer");
	voice.Name = `DressMusicVoice${index + 1}`;
	voice.Asset = "rbxasset://sounds/volume_slider.ogg";
	voice.AutoLoad = true;
	voice.Looping = false;
	voice.Volume = 0;
	voice.Parent = soundService;
	const wire = new Instance("Wire");
	wire.Name = `DressMusicWire${index + 1}`;
	wire.SourceInstance = voice;
	wire.TargetInstance = output;
	wire.Parent = soundService;
	voices.push(voice);
	wires.push(wire);
}

function playNote(note: number, gain: number, baseVolume: number): void {
	if (!running || muted) return;
	const voice = voices[voiceIndex];
	voiceIndex = (voiceIndex + 1) % voiceLimit;
	if (!voice || !voice.IsReady) return;
	if (voice.IsPlaying) voice.Stop();
	voice.TimePosition = 0;
	voice.PlaybackSpeed = math.pow(2, (rootOffset + note) / 12);
	voice.Volume = baseVolume * gain;
	voice.Play();
}

function playLoop(): void {
	let step = 0;
	task.spawn(() => {
		while (running) {
			const lead = melody[step];
			const low = bass[step];
			const chord = harmony[step];
			if (lead !== undefined) playNote(lead, step % 4 === 0 ? 0.9 : 0.68, 0.08);
			if (low !== undefined) playNote(low, 0.54, 0.065);
			if (chord !== undefined) playNote(chord, 0.42, 0.055);
			step = (step + 1) % loopSteps;
			task.wait(beatSeconds);
		}
	});
}

export function cue(name: Cue): void {
	for (const note of cueNotes[name]) {
		task.delay(note.beat * beatSeconds, () => playNote(note.note, note.gain, 0.15));
	}
}

const muteConnection = localPlayer.GetAttributeChangedSignal("MusicMuted").Connect(() => {
	muted = localPlayer.GetAttribute("MusicMuted") === true;
	if (muted) for (const voice of voices) voice.Stop();
});

script.Destroying.Connect(() => {
	running = false;
	muteConnection.Disconnect();
	for (const voice of voices) {
		voice.Stop();
		voice.Destroy();
	}
	for (const wire of wires) wire.Destroy();
	output.Destroy();
});

playLoop();
