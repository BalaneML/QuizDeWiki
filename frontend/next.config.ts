import type { NextConfig } from "next";

const nextConfig: NextConfig = {
  // 画面を普通のファイルとして out/ に書き出し、backend から配る
  output: "export",
};

export default nextConfig;
