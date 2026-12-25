import React from 'react';
import { LAYER_LABELS, type Layer } from '@/lib/layers';

interface LayerSwitchProps {
  layers: Layer[];
  value: Layer;
  onChange: (layer: Layer) => void;
}

/** Sets how much of the lecture's apparatus is shown, for the whole page. */
export function LayerSwitch({ layers, value, onChange }: LayerSwitchProps) {
  return (
    <div
      role="radiogroup"
      aria-label="How much to show"
      className="flex w-full rounded-lg bg-muted/70 p-0.5 font-sans md:w-auto dark:bg-muted/60"
      data-testid="layer-switch"
    >
      {layers.map((layer) => (
        <label
          key={layer}
          className="relative flex h-9 flex-auto cursor-pointer select-none items-center justify-center rounded-md px-1.5 text-[0.8125rem] font-medium text-foreground/65 transition-colors hover:text-foreground has-[:checked]:bg-card has-[:checked]:text-primary has-[:checked]:shadow-sm has-[:focus-visible]:outline-2 has-[:focus-visible]:outline-offset-1 has-[:focus-visible]:outline-primary sm:px-3.5 md:h-8 dark:has-[:checked]:bg-foreground/15 dark:has-[:checked]:text-foreground"
        >
          <input
            type="radio"
            name="layer"
            value={layer}
            checked={layer === value}
            onChange={() => onChange(layer)}
            className="absolute inset-0 cursor-pointer opacity-0"
            data-testid={`layer-${layer}`}
          />
          {LAYER_LABELS[layer]}
        </label>
      ))}
    </div>
  );
}
