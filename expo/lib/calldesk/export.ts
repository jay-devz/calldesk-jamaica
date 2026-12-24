import { requireOptionalNativeModule } from "expo";
import { File, Paths } from "expo-file-system";
import type * as SharingModule from "expo-sharing";

const Sharing: typeof SharingModule | null = requireOptionalNativeModule("ExpoSharing") ? require("expo-sharing") : null;

/** Writes the CSV to a file and opens the share sheet, so it can go to Drive, email or WhatsApp. False when it could not. */
export async function exportCsv(filename: string, csv: string): Promise<boolean> {
  try {
    if (!Sharing || !(await Sharing.isAvailableAsync())) return false;
    const file = new File(Paths.cache, filename);
    if (file.exists) file.delete();
    file.create();
    file.write(csv);
    await Sharing.shareAsync(file.uri, { mimeType: "text/csv", dialogTitle: filename, UTI: "public.comma-separated-values-text" });
    return true;
  } catch (e) {
    console.warn("CSV export failed", e);
    return false;
  }
}
