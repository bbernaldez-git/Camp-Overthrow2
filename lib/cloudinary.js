import crypto from 'crypto';

export const cloudinaryConfigured = () =>
  !!(process.env.CLOUDINARY_CLOUD_NAME && process.env.CLOUDINARY_API_KEY && process.env.CLOUDINARY_API_SECRET);

export const isOurProofUrl = (u) =>
  typeof u === 'string' && u.startsWith(`https://res.cloudinary.com/${process.env.CLOUDINARY_CLOUD_NAME}/`) && u.length < 500;

// Signed server-side upload. Public id is random so links can't be guessed.
export async function uploadProof(file) {
  const cloud = process.env.CLOUDINARY_CLOUD_NAME;
  const params = {
    folder: 'camp-overthrow/payment-proofs',
    public_id: crypto.randomBytes(12).toString('hex'),
    timestamp: Math.floor(Date.now() / 1000),
  };
  const toSign = Object.keys(params).sort().map((k) => `${k}=${params[k]}`).join('&');
  const signature = crypto.createHash('sha1').update(toSign + process.env.CLOUDINARY_API_SECRET).digest('hex');
  const fd = new FormData();
  fd.append('file', file);
  fd.append('api_key', process.env.CLOUDINARY_API_KEY);
  fd.append('signature', signature);
  Object.entries(params).forEach(([k, v]) => fd.append(k, String(v)));
  const r = await fetch(`https://api.cloudinary.com/v1_1/${cloud}/image/upload`, { method: 'POST', body: fd });
  const j = await r.json();
  if (!r.ok) throw new Error(j.error?.message || 'Cloudinary upload failed');
  return j.secure_url;
}
