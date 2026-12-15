const soundIds = {
	drop: "rbxasset://sounds/action_jump_land.mp3",
	crown: "rbxasset://sounds/volume_slider.ogg",
	miss: "rbxasset://sounds/impact_water.mp3",
} as const;

const Debris = game.GetService("Debris");
const SoundService = game.GetService("SoundService");

export function playCue(cue: keyof typeof soundIds, volume: number, speed: number): void {
	const sound = new Instance("Sound");
	sound.Name = `Wobblecake${cue}`;
	sound.SoundId = soundIds[cue];
	sound.Volume = volume;
	sound.PlaybackSpeed = speed;
	sound.Parent = SoundService;
	sound.Play();
	Debris.AddItem(sound, 4);
}
