import type { Metadata } from "next";
import { AuthShell } from "@/components/auth/AuthShell";
import { ResetPasswordForm } from "@/components/auth/ResetPasswordForm";

export const metadata: Metadata = { title: "重置密码", robots: { index: false, follow: false } };

export default async function ResetPasswordPage({ searchParams }: { searchParams: Promise<{ token?: string }> }) {
  const { token = "" } = await searchParams;
  return (
    <AuthShell eyebrow="账号恢复" title={<>设置一个<br />新的登录密码。</>} subtitle="密码更新后，其他设备上的旧登录会话将失效。">
      <ResetPasswordForm token={token} />
    </AuthShell>
  );
}
