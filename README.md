# apartment-designer

Give it a floor plan and get back a furnished, decorated apartment in 3D: what fits, what blocks a door, what it costs, and where to
buy each piece. Save several apartments and compare them.

It's just starting. This repository holds the ground rules so far, and the first version is on its way as a pull request.

## What it will do

- **Rooms to scale** from a floor plan and one length you know.
- **Style, colors and budget** you can set, like Japandi, a palette and $3,000.
- **Fit checks:** doors that can't open, chairs that can't pull out, a sofa that won't go through the entry.
- **3D in real light,** with three.js on WebGPU, and quality levels so it runs on a phone too.
- **Real links to buy** a piece you click, filtered by shop.
- **Saved apartments,** side by side with the same furniture.

There will be two versions from the same code: a **demo page** with an example apartment, no sign-in and no AI, and a **Claude page**
with everything, where the AI runs on each visitor's own Claude plan.

The two never drift: a merge that changes what visitors see also updates the Claude page, at the same link and with the same sharing.

## Setup

```bash
git clone https://github.com/chasechipres/apartment-designer
cd apartment-designer
git config core.hooksPath .githooks   # refuses AI attribution in commits, and runs the quick checks before a push
```

## Changing it

Every change is a branch and a pull request, with this README updated in the same commit. [CONTRIBUTING.md](CONTRIBUTING.md) has the
steps and what each git hook refuses, and [CLAUDE.md](CLAUDE.md) has the rules Claude follows here. The coding style in
`.claude/ponytail.md` is a copy from [dev-setup](https://github.com/chasechipres/dev-setup), under its own MIT license.
