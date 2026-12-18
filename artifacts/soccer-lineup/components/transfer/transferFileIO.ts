import * as DocumentPicker from 'expo-document-picker';
import * as FileSystem from 'expo-file-system/legacy';
import * as Sharing from 'expo-sharing';
import { Alert, Platform } from 'react-native';

export type TransferNotice = { kind: 'success' | 'error'; text: string };

export const MAX_JSON_IMPORT_BYTES = 25 * 1024 * 1024;
export const MAX_CSV_IMPORT_BYTES = 5 * 1024 * 1024;

export async function pickTextFile(types: string[], maxBytes = MAX_JSON_IMPORT_BYTES) {
  const result = await DocumentPicker.getDocumentAsync({
    type: types,
    copyToCacheDirectory: true,
    multiple: false,
  });
  if (result.canceled) return null;
  const asset = result.assets[0];
  let fileSize = asset.size ?? asset.file?.size ?? null;
  if (fileSize === null && Platform.OS !== 'web') {
    const info = await FileSystem.getInfoAsync(asset.uri);
    fileSize = info.exists && 'size' in info ? info.size ?? null : null;
  }
  if (fileSize === null || !Number.isFinite(fileSize)) {
    throw new Error('The file size could not be verified, so it was not imported.');
  }
  if (fileSize > maxBytes) {
    throw new Error(`This file is too large (maximum ${Math.floor(maxBytes / (1024 * 1024))} MB).`);
  }
  const text = Platform.OS === 'web' && asset.file
    ? await asset.file.text()
    : await FileSystem.readAsStringAsync(asset.uri, { encoding: 'utf8' });
  if (text.length > maxBytes) {
    throw new Error(`This file is too large (maximum ${Math.floor(maxBytes / (1024 * 1024))} MB).`);
  }
  return { text, name: asset.name };
}

export async function saveTextFile(filename: string, contents: string, mimeType: string, uti: string) {
  if (Platform.OS === 'web') {
    const blob = new Blob([contents], { type: `${mimeType};charset=utf-8` });
    const url = URL.createObjectURL(blob);
    const link = document.createElement('a');
    link.href = url;
    link.download = filename;
    document.body.appendChild(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const directory = FileSystem.cacheDirectory;
  if (!directory) throw new Error('This device does not have a writable file location.');
  const uri = `${directory}${filename}`;
  await FileSystem.writeAsStringAsync(uri, contents, { encoding: 'utf8' });
  if (!(await Sharing.isAvailableAsync())) {
    throw new Error('File sharing is unavailable on this device.');
  }
  await Sharing.shareAsync(uri, { mimeType, UTI: uti, dialogTitle: `Export ${filename}` });
}

export function confirmAction(
  title: string,
  message: string,
  destructive = false,
  confirmLabel?: string,
): Promise<boolean> {
  if (Platform.OS === 'web') {
    return Promise.resolve(typeof window !== 'undefined' && window.confirm(`${title}\n\n${message}`));
  }
  return new Promise((resolve) => {
    Alert.alert(title, message, [
      { text: 'Cancel', style: 'cancel', onPress: () => resolve(false) },
      { text: confirmLabel ?? (destructive ? 'Replace data' : 'Continue'), style: destructive ? 'destructive' : 'default', onPress: () => resolve(true) },
    ], { cancelable: true, onDismiss: () => resolve(false) });
  });
}
