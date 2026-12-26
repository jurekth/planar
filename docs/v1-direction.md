# Planar v1 direction

Working brief from the product interview. [Current behavior](../product.md) describes the app as shipped in this repository.

## What makes it useful

People can see how often they return to activities they care about, even when those activities happen only a few times a month. A blank day carries no judgment. Leave out reminders, missed-day warnings and mandatory goals. Defer progress analysis and correlations.

The everyday dashboard should look polished enough to post as an ordinary screenshot. Keep the workspace private. No dedicated sharing flow is needed for this use case.

## Everyday use

- On first use, pick activities from a short list or add a custom one. Only selected activities become columns. Preserve existing workspaces and their history.
- Open on today. Scroll down through earlier dates, one day per row and one activity per column. Start with desktop and keep core interactions usable by touch for the intended mobile audience.
- Keep a recap above the grid for the current calendar week, starting Monday. Use numbers, short labels and visual indicators. Reserve a short message for a major milestone. When the week is empty, keep the same space and show “No entries this week”.
- Offer predefined palettes for the grid. Keep the rest of the interface neutral when switching palettes.
- Record whether something happened, time spent, quantities with units including decimals, and ratings.
- Show a square for each day and activity. Let people choose the value that fills the shade for a measured activity. At a scale of 5 km, both 5 km and 10 km have full shade and retain distinct exact values.
- Hover or focus for exact values. Tap to inspect the value with an explicit Edit action.
- Log today by pressing its square in the activity's column. Do not add a separate row of buttons.
- For time and quantities, open a small input with common increments and a custom amount. For example, Reading offers +10, +20 and +30 minutes. Adding 20 minutes to 30 minutes gives 50. Keep corrections distinct from additions.

## Recommended dashboard defaults

Align weekly figures with the activity columns so the numbers and history can be read together. Keep the order stable as the week unfolds. No separate KPI setup.

Show one figure per column and leave the rest to the tooltip.

| Activity | Figure | Tooltip |
| --- | --- | --- |
| Running | 12 | 12 km · 2 days |
| Reading | 1.3h | 1h 20m · 3 days |
| Climbing | 1× | 1 day |
| Mood | 4.2 | 4.2 / 5 average · 5 ratings |

Count distinct dates with a positive amount or a Yes. Two runs on Thursday add distance but count as one active day. Average only recorded ratings. Keep unrecorded days neutral and distinguish explicit zero or No from missing data. Never combine unrelated units.

## Suggested build order

1. Make the first session useful. Pick activities, log one, add to its total, correct it and see the saved history on return.
2. Make reviewing a week useful. Add the recap and continuous scrolling into earlier weeks. Verify that occasional activities and quiet weeks read naturally.
3. Polish the everyday screenshot. Check grid palettes, long labels, sparse histories and narrow screens with real activity mixes.

## Status

Everything above is built except milestone messages. They need a definition of a major milestone first.
