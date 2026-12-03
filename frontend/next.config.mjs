/** @type {import('next').NextConfig} */
const nextConfig = {
  eslint: { ignoreDuringBuilds: true },
  // sembunyikan tombol bulat "N" milik Next.js di pojok kiri bawah saat mode pengembangan
  devIndicators: false,
};
export default nextConfig;
