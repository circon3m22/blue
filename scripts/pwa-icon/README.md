# AURA frog PWA icon

The PWA uses static PNGs. The shader runs only when baking the assets, with
no GPU or network cost when BLUE starts. `launcher/aura-icon.svg` contributes
only the frog's silhouette; its fill is discarded. The fragment shader traces
a curved glass lens using wavelength-dependent IOR on entry and exit,
Fresnel reflectance, one internal-reflection bounce and Beer–Lambert absorption.
The AURA palette comes from colored light sources, not painted overlays.

To rebuild, install Inkscape and the Python packages `moderngl`, `numpy`,
`scipy`, `pillow`, and run `python scripts/pwa-icon/render.py` with EGL available.
The larger regular icon and the more padded Android maskable icon use the
same shader. The black background is opaque in all exports.
