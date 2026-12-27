import { Platform } from 'react-native';
import * as DocumentPicker from 'expo-document-picker';
import { File, Paths } from 'expo-file-system';
import * as Sharing from 'expo-sharing';

// Lets the person choose a CSV file, and returns its text, or null if they cancel.
export const pickCsv = async () => {
  const result = await DocumentPicker.getDocumentAsync({
    // Phones label CSV files in several ways, so accept any and check the name.
    type: '*/*',
    copyToCacheDirectory: true,
  });
  if (result.canceled) return null;
  const [asset] = result.assets;
  if (!/\.(csv|tsv|txt)$/i.test(asset.name)) {
    throw new Error('Choose a CSV file. In Excel or Google Sheets, save or download it as CSV.');
  }
  return Platform.OS === 'web' ? asset.file.text() : new File(asset.uri).text();
};

// Downloads the file in a browser, or opens the share sheet on a phone.
export const shareCsv = async (name, text) => {
  const fileName = `${name.replace(/[^\p{L}\p{N}]+/gu, '-').replace(/^-|-$/g, '') || 'report'}.csv`;
  if (Platform.OS === 'web') {
    const url = URL.createObjectURL(new Blob([text], { type: 'text/csv;charset=utf-8' }));
    const link = document.createElement('a');
    link.href = url;
    link.download = fileName;
    link.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
    return;
  }
  const file = new File(Paths.cache, fileName);
  file.create({ overwrite: true });
  file.write(text);
  await Sharing.shareAsync(file.uri, {
    mimeType: 'text/csv',
    UTI: 'public.comma-separated-values-text',
  });
};
