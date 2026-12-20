# Character geometry

Source: MakeHuman Community, official repository (downloaded 2026-12-15).
https://github.com/makehumancommunity/makehuman/tree/master/makehuman/data

- `makehuman-base.obj`: `3dobjs/base.obj`, hm08 base mesh, CC0.
- `male-young.target`: `targets/macrodetails/caucasian-male-young.target`, CC0.
- `male-average.target`: `targets/macrodetails/universal-male-young-averagemuscle-averageweight.target`, CC0.
- `default.mhskel`, `default_weights.mhw`: `rigs/`, source license recorded in each file (CC0).

Official explanation of the core assets' CC0 status:
https://static.makehumancommunity.org/mpfb/faq/build_other_chargen.html

The original base mesh header credits Data Collection AB, Joel Palmius and Jonas Hauquier.

`tools/build-human-mesh.py` retains the body below the neck, excludes all helper surfaces,
adds clothing ease and folds, creates covered footwear and merges painted skinning
weights into a 13-bone game rig. The generated `royale-human.js` is self-contained
for local file:// use. The original source mesh is a modeling input, never a nude
in-game skin. All rendered characters wear opaque garments.
