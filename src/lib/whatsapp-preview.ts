/** Apply only an explicit approval for the selected cover, preserving a saved crop otherwise. */
export function approvedWhatsAppPortrait(approved: boolean, coverId: string, currentPhotoId: string | null) {
  if (!approved || !coverId || coverId === currentPhotoId) return {};
  return { ogPhotoId: coverId, cropX: 50, cropY: 50 };
}
