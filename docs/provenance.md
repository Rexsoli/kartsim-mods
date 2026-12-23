# What is in a mod, and what is not / mod 里有什么、没有什么

## claude-lady (rider)
Ours, shipped: `claude/rider.bin` (mesh, skin weights, 42 extra hair/tail bones), 7 face pictures, a strand picture, the code that draws and moves it.
Not shipped, read from the player's own game at run time: the rider skeleton and driving/finish motions (of the game's rider "elizabeth"), the kart models.

**`rider.bin` and the game's skeleton.** It stores no bind matrices and no joint positions of the game's bones. It contains:
- per vertex the *index* (0-23) of the game's bone that moves it, plus weights;
- for our 42 extra bones: a name, the index of the game bone (or another extra bone) they hang from, and a rest position in model space (our own placement, in the same coordinate frame as the game's rider).
The game's own bone transforms are read from its model when the page runs, so nothing of the game's skeleton data is copied. The indices do assume the game's 24-bone layout, so the mod only fits that rider skeleton.

## claude-paint (kart paint)
Only code and one vector path (a logo outline). The kart's own picture (512x512, or 256x128) is taken from the game while it loads and recoloured in memory; no game picture and no finished texture is stored. Needs the player's own game files (`needsGameFiles: true`).
