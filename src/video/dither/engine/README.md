# dither engine (vendored)

Copied from [dithercn](https://github.com/opencoredev/dithercn)'s `dither-core`
(`lib/dither/`) by Leo ([@leodev](https://x.com/leodev)), MIT licensed. See
`THIRD_PARTY_NOTICES.md` in the repo root for the full license text.

Changes: `renderer.ts` keeps only the GLSL program and renderer from
`shader.tsx`. Time comes from the video frame (`../FrameDither.tsx`) instead of
`requestAnimationFrame`, so every render is identical.
