// Wo liegt was? Im Repo: eiga/windows, eiga/mcp, docs/karada. In der Werkstatt: pro, mcp, app.
import path from 'path'; import fs from 'fs'; import { fileURLToPath } from 'url';
export const PRO = path.dirname(fileURLToPath(import.meta.url)), MCP = path.join(PRO, '..', 'mcp'), APP = [path.join(PRO, '..', 'app'), path.join(PRO, '..', '..', 'docs', 'karada')].find((p) => fs.existsSync(path.join(p, 'index.html')));
export const ELECTRON = '45.8.2', SUMME = '995589212d0daceb6e37e828dcc565765c343aba9bf2b7acbc4f912c8b1be3b3'; // electron-v45.8.2-win32-x64.zip, aus der offiziellen SHASUMS256.txt
