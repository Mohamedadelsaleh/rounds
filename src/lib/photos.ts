import * as ImageManipulator from 'expo-image-manipulator';
import * as ImagePicker from 'expo-image-picker';

import { API_BASE_URL } from './config';
import { useSession } from './session';
import { useApi } from './use-api';

/** Long edge of the stored photo. A 4 MB phone photo becomes roughly 200 KB at this width. */
const MAX_WIDTH = 1600;
const QUALITY = 0.8;

export type LocalPhoto = { uri: string; width: number; height: number };

export type PhotoOutcome =
  | { ok: true; photo: LocalPhoto }
  | { ok: false; reason: 'cancelled' | 'denied' | 'failed'; message?: string };

/**
 * Camera capture. The permission is asked here, on the tap, with a plain reason - never at launch,
 * where a prompt with no context is the thing people refuse.
 */
export async function captureWithCamera(): Promise<PhotoOutcome> {
  try {
    const permission = await ImagePicker.requestCameraPermissionsAsync();
    if (!permission.granted) {
      return { ok: false, reason: 'denied', message: 'Camera access is off for Rounds. Turn it on in Settings to take the photo.' };
    }
    const result = await ImagePicker.launchCameraAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
      exif: false,
    });
    if (result.canceled || !result.assets?.length) return { ok: false, reason: 'cancelled' };
    const asset = result.assets[0];
    return { ok: true, photo: { uri: asset.uri, width: asset.width, height: asset.height } };
  } catch (error) {
    return { ok: false, reason: 'failed', message: error instanceof Error ? error.message : 'The camera did not open.' };
  }
}

/** Library pick, same crop and the same permission-on-tap rule. */
export async function pickFromLibrary(): Promise<PhotoOutcome> {
  try {
    const permission = await ImagePicker.requestMediaLibraryPermissionsAsync();
    if (!permission.granted) {
      return { ok: false, reason: 'denied', message: 'Photo access is off for Rounds. Turn it on in Settings to choose a photo.' };
    }
    const result = await ImagePicker.launchImageLibraryAsync({
      mediaTypes: ['images'],
      allowsEditing: true,
      aspect: [4, 3],
      quality: 1,
      exif: false,
    });
    if (result.canceled || !result.assets?.length) return { ok: false, reason: 'cancelled' };
    const asset = result.assets[0];
    return { ok: true, photo: { uri: asset.uri, width: asset.width, height: asset.height } };
  } catch (error) {
    return { ok: false, reason: 'failed', message: error instanceof Error ? error.message : 'The photo library did not open.' };
  }
}

/**
 * Shrinks the photo before it leaves the phone. This is what keeps a week of inspections inside
 * the free database instead of filling it with camera-sized files.
 */
export async function compressPhoto(photo: LocalPhoto): Promise<{ base64: string; width: number; height: number }> {
  const width = Math.min(photo.width || MAX_WIDTH, MAX_WIDTH);
  const result = await ImageManipulator.manipulateAsync(photo.uri, [{ resize: { width } }], {
    compress: QUALITY,
    format: ImageManipulator.SaveFormat.JPEG,
    base64: true,
  });
  if (!result.base64) throw new Error('The photo could not be prepared.');
  return { base64: result.base64, width: result.width, height: result.height };
}

export type UploadedPhoto = { url: string; byteSize: number };

export function useUploadPhoto() {
  const api = useApi();
  return {
    upload: async (photo: LocalPhoto): Promise<UploadedPhoto> => {
      const prepared = await compressPhoto(photo);
      const result = await api<{ id: string; url: string; byteSize: number }>('/api/photos/upload', {
        method: 'POST',
        body: { data: prepared.base64, contentType: 'image/jpeg', width: prepared.width, height: prepared.height },
      });
      return { url: result.url, byteSize: result.byteSize };
    },
  };
}

/**
 * A stored photo as an <Image> source.
 *
 * GET /api/photos/:id answers with the bytes and needs the bearer token, so the source carries
 * the headers. This is the one place that builds it, so every screen shows the same photo the
 * same way.
 */
export function usePhotoSource(url: string | null | undefined) {
  const accessToken = useSession((state) => state.accessToken);
  if (!url || !accessToken) return null;
  return { uri: `${API_BASE_URL}${url}`, headers: { Authorization: `Bearer ${accessToken}` } };
}
