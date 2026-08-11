/* Copies the Industry design system out of Django's static tree so the Next
   build can import it directly.

   The canonical files live in `static/industry/` and are served to the staff
   templates from there. Copying rather than symlinking keeps this working on
   Windows and inside the Docker build, where the two apps are separate
   layers. Never edit the copies -- they are overwritten on every dev start
   and every build. */

import { copyFileSync, mkdirSync } from 'node:fs';
import { dirname, join } from 'node:path';
import { fileURLToPath } from 'node:url';

const here = dirname(fileURLToPath(import.meta.url));
const source = join(here, '..', '..', 'static', 'industry');
const target = join(here, '..', 'app', 'vendor');

mkdirSync(target, { recursive: true });
for (const file of ['styles.css', 'east-shewa.css']) {
  copyFileSync(join(source, file), join(target, file));
  console.log(`design system: ${file}`);
}
