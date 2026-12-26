import type { Metadata } from "next";
import "./globals.css";

export const metadata: Metadata = {
  title: "从夯到拉 · 电影与游戏年度排行工作台",
  description:
    "电影与游戏双模式“从夯到拉”个人主观排行与年度总结开源工具，支持拖拽排序、自定义档位、模板包分享与高清长图导出。",
};

export default function RootLayout({
  children,
}: Readonly<{
  children: React.ReactNode;
}>) {
  return (
    <html lang="zh-CN" className="dark">
      <body className="min-h-screen bg-canvas font-sans text-foreground antialiased">
        {children}
      </body>
    </html>
  );
}
