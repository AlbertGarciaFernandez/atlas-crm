import type {AppWorkspace} from './workspace.ts';
import {encodeArchive} from '../src/workspace-archive.ts';
/** A private, unencrypted local archive of every record and attachment. Restores only into a separate copy. */
export async function exportWorkspace(state: AppWorkspace) {
  return new Blob([await encodeArchive(state, new Date().toISOString())], {
    type: 'application/json',
  });
}
