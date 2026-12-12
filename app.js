/* Progressive enhancement: static links survive disabled or failed JS. */
import {worlds} from './src/core/catalog.js';
import {initWorldTree} from './src/components/world-tree.js';
initWorldTree(document, worlds);
