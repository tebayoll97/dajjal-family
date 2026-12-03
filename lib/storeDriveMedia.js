export function storeDriveImageUrl(product) {
  const fileId = String(product?.cover_google_drive_file_id || "").trim();
  if (!fileId || !/^[a-zA-Z0-9_-]{10,200}$/.test(fileId)) return null;
  return "/api/store/media/" + encodeURIComponent(fileId);
}

export function withStoreDriveImage(product) {
  if (!product) return product;
  return { ...product, cover_image_url: storeDriveImageUrl(product) };
}
