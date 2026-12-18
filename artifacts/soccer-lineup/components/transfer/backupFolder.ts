export type BackupFolderStorage =
  typeof import('expo-file-system/legacy').StorageAccessFramework;

export type BackupFolderSaveResult =
  | { kind: 'canceled' }
  | { kind: 'saved'; fileName: string }
  | { kind: 'error' };

export async function saveBackupTextToFolder({
  storage,
  contents,
  stamp,
  onSaved,
}: {
  storage: BackupFolderStorage;
  contents: string;
  stamp: string;
  onSaved: () => Promise<void>;
}): Promise<BackupFolderSaveResult> {
  let createdFileUri: string | null = null;
  try {
    const permission = await storage.requestDirectoryPermissionsAsync();
    if (!permission.granted) return { kind: 'canceled' };
    const fileName = `pitch-control-backup-${stamp}`;
    createdFileUri = await storage.createFileAsync(permission.directoryUri, fileName, 'application/json');
    await storage.writeAsStringAsync(createdFileUri, contents, { encoding: 'utf8' });
    await onSaved();
    return { kind: 'saved', fileName };
  } catch {
    if (createdFileUri) {
      await storage.deleteAsync(createdFileUri, { idempotent: true }).catch(() => undefined);
    }
    return { kind: 'error' };
  }
}
