import { SoundIcon } from "@newfront/ui/components/icons";
import { Slider } from "@newfront/ui/components/slider";
import {
  soundGroups,
  sounds,
  type SoundMix,
} from "@newfront/data/timer-sounds";

/** What plays behind the timer. A volume appears once there is something to turn down. */
export function SoundMixer({ mix }: { mix: SoundMix }) {
  return soundGroups.map(({ id: group, label }) => {
    const members = sounds.filter((sound) => sound.group === group);
    const volume = mix.volume[group];
    const silent = !members.some(({ id }) => mix.chosen.includes(id));
    return (
      <section
        key={group}
        className="panel"
        data-series="habit"
        role="group"
        aria-label={label}
      >
        <header className="card-head">
          <h3 className="card-label">{label}</h3>
          <div className="sound-volume" data-silent={silent} inert={silent}>
            <SoundIcon size={14} />
            <Slider
              aria-label={`${label} volume`}
              value={volume.value}
              onValueChange={volume.set}
              max={100}
              step={5}
              text={(value) => `${value}%`}
            />
          </div>
        </header>
        <div className="sound-choices">
          {members.map(({ id, name, icon: Icon }) => (
            <button
              key={id}
              type="button"
              aria-pressed={mix.chosen.includes(id)}
              aria-busy={mix.loading === id}
              onClick={() => mix.toggle(id)}
            >
              <Icon size={20} />
              {name}
            </button>
          ))}
        </div>
      </section>
    );
  });
}
