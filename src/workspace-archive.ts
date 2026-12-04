// SAFE-01: private local archive of the whole workspace (unencrypted) and a restore path that
// never touches the original. Limits are checked on the text before any attachment is decoded.
import {isWorkspaceSnapshot} from './workspace-integrity.ts';

export const ARCHIVE_FORMAT = 'atlas-local-archive-v1';
export const ARCHIVE_VERSION = 1;
export const ARCHIVE_LIMITS = {
  textChars: 90 * 1024 * 1024,
  attachments: 500,
  attachmentBytes: 60 * 1024 * 1024,
  attachmentTypes: ['application/pdf', 'text/plain'],
};
type Encoded = {$atlasBlob: true; mime: string; base64: string};
export type ArchiveSummary = {
  archiveVersion: number;
  exportedAt: string;
  encrypted: false;
  collections: Record<string, number>;
  attachments: {count: number; bytes: number};
};

const isEncoded = (v: unknown): v is Encoded =>
  !!v && typeof v === 'object' && (v as Encoded).$atlasBlob === true;
const plain = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === 'object' && Object.getPrototypeOf(v) === Object.prototype;

function summarize(
  workspace: Record<string, unknown>,
  attachments: {count: number; bytes: number},
): Omit<ArchiveSummary, 'archiveVersion' | 'exportedAt'> {
  const collections: Record<string, number> = {};
  for (const [k, v] of Object.entries(workspace)) if (Array.isArray(v)) collections[k] = v.length;
  const travel = workspace.travel;
  if (plain(travel))
    for (const [k, v] of Object.entries(travel))
      if (Array.isArray(v)) collections['travel.' + k] = v.length;
  return {encrypted: false, collections, attachments};
}

export async function encodeArchive(state: object, exportedAt: string): Promise<string> {
  let bytes = 0,
    count = 0;
  async function encode(value: unknown): Promise<unknown> {
    if (value instanceof Blob) {
      bytes += value.size;
      count++;
      if (bytes > ARCHIVE_LIMITS.attachmentBytes || count > ARCHIVE_LIMITS.attachments)
        throw Error('Attachments exceed export limit.');
      const raw = new Uint8Array(await value.arrayBuffer());
      let binary = '';
      for (let i = 0; i < raw.length; i += 16384)
        binary += String.fromCharCode(...raw.subarray(i, i + 16384));
      return {$atlasBlob: true, mime: value.type, base64: btoa(binary)};
    }
    if (Array.isArray(value)) return Promise.all(value.map(encode));
    if (value && typeof value === 'object')
      return Object.fromEntries(
        await Promise.all(Object.entries(value).map(async ([k, v]) => [k, await encode(v)])),
      );
    return value;
  }
  const workspace = (await encode(state)) as Record<string, unknown>;
  return JSON.stringify(
    {
      format: ARCHIVE_FORMAT,
      archiveVersion: ARCHIVE_VERSION,
      exportedAt,
      summary: summarize(workspace, {count, bytes}),
      workspace,
    },
    null,
    2,
  );
}

/** Validate format, version and limits and describe the archive, without decoding attachments. */
export function inspectArchive(text: string): {
  summary: ArchiveSummary;
  workspace: Record<string, unknown>;
} {
  if (typeof text !== 'string' || !text.length) throw Error('Choose a non-empty archive file.');
  if (text.length > ARCHIVE_LIMITS.textChars)
    throw Error('Archive is too large to restore in this browser.');
  let data: unknown;
  try {
    data = JSON.parse(text);
  } catch {
    throw Error('This file is not a readable Atlas archive.');
  }
  if (!plain(data) || data.format !== ARCHIVE_FORMAT)
    throw Error('This file is not an Atlas local archive.');
  const version = data.archiveVersion ?? 1;
  if (typeof version !== 'number' || !Number.isInteger(version) || version < 1)
    throw Error('Unknown archive version.');
  if (version > ARCHIVE_VERSION)
    throw Error('This archive was made by a newer version of Atlas. Nothing was restored.');
  if (
    !plain(data.workspace) ||
    typeof data.exportedAt !== 'string' ||
    !Number.isFinite(Date.parse(data.exportedAt))
  )
    throw Error('Archive content is incomplete.');
  let count = 0,
    bytes = 0;
  const walk = (v: unknown, depth: number): void => {
    if (depth > 40) throw Error('Archive structure is too deep.');
    if (isEncoded(v)) {
      count++;
      if (typeof v.base64 !== 'string' || !/^[A-Za-z0-9+/]*={0,2}$/.test(v.base64))
        throw Error('An attachment in the archive is corrupted.');
      if (!ARCHIVE_LIMITS.attachmentTypes.includes(v.mime))
        throw Error(`Attachment type ${String(v.mime)} is not allowed.`);
      bytes +=
        Math.floor((v.base64.length * 3) / 4) -
        (v.base64.endsWith('==') ? 2 : v.base64.endsWith('=') ? 1 : 0);
      if (count > ARCHIVE_LIMITS.attachments || bytes > ARCHIVE_LIMITS.attachmentBytes)
        throw Error('Archive attachments exceed the restore limit.');
      return;
    }
    if (Array.isArray(v)) v.forEach((x) => walk(x, depth + 1));
    else if (v && typeof v === 'object') Object.values(v).forEach((x) => walk(x, depth + 1));
  };
  walk(data.workspace, 0);
  return {
    summary: {
      archiveVersion: version,
      exportedAt: data.exportedAt,
      ...summarize(data.workspace, {count, bytes}),
    },
    workspace: data.workspace,
  };
}

/** Decode the archive into a workspace object. The caller stores it in a separate space. */
export function decodeArchive(text: string): {
  summary: ArchiveSummary;
  workspace: Record<string, unknown>;
} {
  const {summary, workspace} = inspectArchive(text);
  const decode = (v: unknown): unknown => {
    if (isEncoded(v)) {
      const bin = atob(v.base64),
        out = new Uint8Array(bin.length);
      for (let i = 0; i < bin.length; i++) out[i] = bin.charCodeAt(i);
      return new Blob([out], {type: v.mime});
    }
    if (Array.isArray(v)) return v.map(decode);
    if (v && typeof v === 'object')
      return Object.fromEntries(Object.entries(v).map(([k, x]) => [k, decode(x)]));
    return v;
  };
  const restored = decode(workspace) as Record<string, unknown>;
  if (!isWorkspaceSnapshot(restored))
    throw Error('Archive content does not pass workspace validation. Nothing was restored.');
  return {summary, workspace: restored};
}
