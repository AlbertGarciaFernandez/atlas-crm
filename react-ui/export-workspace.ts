import type {AppWorkspace} from './workspace.ts';
import {encodeArchive} from '../src/workspace-archive.ts';
/** A private, unencrypted local archive of every record and attachment. Restores only into a separate copy. */
export async function exportWorkspace(state: AppWorkspace) {
  return new Blob([await encodeArchive(state, new Date().toISOString())], {
    type: 'application/json',
  });
}
/** Build the archive and hand it to the browser as a download. Throws if the archive cannot be built. */
export async function downloadArchive(state: AppWorkspace) {
  const url = URL.createObjectURL(await exportWorkspace(state));
  const link = document.createElement('a');
  link.href = url;
  link.download = 'atlas-local-archive.json';
  document.body.appendChild(link);
  link.click();
  link.remove();
  setTimeout(() => URL.revokeObjectURL(url), 1000);
}
