import { readFile, writeFile } from 'node:fs/promises';
import { build } from 'esbuild';

const [vendor, game] = await Promise.all([
  build({
    stdin: {
      resolveDir: process.cwd(),
      contents: `
        export * from 'three';
        export { Reflector } from 'three/addons/objects/Reflector.js';
        export { RoundedBoxGeometry } from 'three/addons/geometries/RoundedBoxGeometry.js';
        export { mergeGeometries } from 'three/addons/utils/BufferGeometryUtils.js';
      `,
    },
    bundle: true, minify: true, format: 'iife', globalName: 'GalataThree',
    write: false, legalComments: 'inline',
  }),
  build({
    entryPoints: ['game.js'], bundle: true, format: 'cjs',
    external: ['three', 'three/*'], write: false,
  }),
]);
const [html, css, license] = await Promise.all(
  ['index.html', 'style.css', 'node_modules/three/LICENSE'].map(path => readFile(path, 'utf8')),
);
const script = code => code.replace(/<\/script/gi, '<\\/script');
const libraries = `
    "three": GalataThree,
    "three/addons/objects/Reflector.js": GalataThree,
    "three/addons/geometries/RoundedBoxGeometry.js": GalataThree,
    "three/addons/utils/BufferGeometryUtils.js": GalataThree,`;
const gameCode = `
(() => {
  const libraries = {${libraries}
  };
  function require(id) {
    if (!Object.hasOwn(libraries, id)) throw new Error('Unsupported library: ' + id);
    return libraries[id];
  }
${script(game.outputFiles[0].text)}
})();
`;
await writeFile('../Galata-Gece-Turu.html', html
  .replace('<!-- STYLE -->', () => `<style>${css}</style>`)
  .replace('<!-- SCRIPT -->', () => `<!-- Embedded Three.js library: leave this block alone. -->
  <script id="three-library">${script(vendor.outputFiles[0].text)}</script>
  <!-- GAME CODE: edit this readable block, markup, or CSS directly. No build needed. -->
  <script id="game-code">${gameCode}</script>`)
  .replace('<!-- LICENSE -->', () => `<!--\n${license}\n-->`));
