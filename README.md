# Engineering Self-Learning Roadmap

A self-contained, offline progress tracker for learning engineering from foundations to advanced space, robotics, and neuroscience - using free university lectures and high-signal YouTube channels. Built for an entrepreneur who wants real engineering intuition and judgment, not exam grades.

## How to use

1. Double-click `index.html` to open it in any browser. No install, no server, no internet required for the app itself (the lecture links do need internet).
2. Work top to bottom. Each phase has modules, and each module lists specific lecture series / videos to watch.
3. Check the box when you finish a resource. Your progress, notes, day-streak, and theme are saved automatically in this browser.
4. Open any module's notes to jot takeaways, questions, or startup ideas.

## Backup & moving devices

Progress lives in this browser's `localStorage`, so it is per-browser and per-machine.

- **Export backup** downloads a JSON file with all your progress and notes.
- **Import backup** restores from that file (on any browser/device).
- **Reset progress** wipes everything (export first if unsure).

## The plan at a glance

- **Phase 0 - How Engineers Actually Think:** systems thinking, first principles, the design/tradeoff process.
- **Phase 1 - Core Engineering Foundations:** mechanics & dynamics, electronics, signals & control.
- **Phase 2 - Specialization Tracks:** Space, Robotics, Neuroscience (do in any order / parallel).
- **Phase 3 - Frontier Industries:** semiconductors, AI/ML, energy & biotech - the "spot the startup" layer.
- **Phase 4 - Synthesis & Light Capstones:** tiny builder projects + a per-domain opportunity map.

Pacing notes assume ~2-3 focused hours/day; ignore the time estimates if they don't fit you.

## Customizing the curriculum

All content lives in `curriculum.js`. Add, remove, or reorder phases/modules/resources there. Keep each resource's `id` stable - changing an `id` resets that item's saved checkmark and is treated as a new resource.

## Files

- `index.html` - page shell
- `styles.css` - styling (light/dark)
- `curriculum.js` - the curriculum data (edit this to customize)
- `app.js` - rendering + localStorage logic
